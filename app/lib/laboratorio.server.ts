// Laboratório (fase 2, parte 1): testa faixas fixas numa pool com os dados reais dos últimos 30 dias.
//
// Para cada largura (±2, ±5, ±10, ±20%, e a faixa exata da sua posição, se a pool for sua), a faixa é
// "montada" há 7, 14, 21 e 30 dias, em volta do preço daquele dia, e fica parada até hoje.
// (O backtest do Revert só simula "as últimas N horas até agora": não dá para isolar uma semana do
// passado. Semanas separadas exigem simulador próprio, que é a parte 2 do Laboratório.)
// Selo "validada" (critério em docs/plano.md): ganhou de só guardar as moedas no mês E em pelo menos
// 3 dos 4 pontos de partida, E o resultado do mês não passou do seu limite de perda por pool.
// Só leitura: usa o backtest do Revert (simulate_position_range), nada é assinado.
import { lerAjustes } from "./config.server";
import { espacoDeTick, estadoDaPool, simular, simularTicks, ticksDaFaixa, type PoolRef } from "./oportunidades.server";
import type { Rede } from "./redes";
import { ESTAVEIS, historicoBruto, n, velas } from "./revert/dados.server";

export const LARGURAS_LAB = [2, 5, 10, 20] as const;
/** Pontos de partida do teste, em dias atrás (todos vão até hoje). */
const PARTIDAS = [7, 14, 21, 30];
/** Taxas acima disso (por ano, sobre o valor posto) não são levadas a sério: em pool com pouco dinheiro
 *  o backtest do Revert conta as taxas como se os US$ 1.000 não dividissem a pool com ninguém novo. */
const TAXA_ANO_MAX = 5; // 500% ao ano

type Sim = NonNullable<Awaited<ReturnType<typeof simular>>>;

function resumo(s: Sim) {
  return { resultado: s.resultado, taxas: s.taxas, moedas: s.moedas, contraGuardar: s.contraGuardar, mercado: s.mercado, naFaixa: s.naFaixa, horas: s.horas };
}

/** Testa uma faixa montada em cada ponto de partida (7, 14, 21, 30 dias atrás) até hoje. `fixos`: ticks exatos (faixa da sua posição) em vez de ±%. */
async function testar(q: PoolRef, ticks: number[], espaco: number, largura: number | null, fixos?: { baixo: number; alto: number }) {
  const total = ticks.length;
  const faixa = (centro: number) => (fixos ? fixos : ticksDaFaixa(centro, espaco, largura ?? 10));
  // horas de cada partida; a de 30 dias usa toda a história que o Revert deu
  const partidas = PARTIDAS.map((d) => ({ dias: d, horas: d === 30 ? total : Math.min(total, d * 24) })).filter((p, i, a) => p.horas >= 24 && a.findIndex((x) => x.horas === p.horas) === i);
  const sims = await Promise.all(
    partidas.map(({ horas }) => {
      const f = faixa(ticks[total - horas]);
      return simularTicks(q, f.baixo, f.alto, horas, largura ?? 0);
    }),
  );
  const janelas = sims.map((s, i) => (s ? { dias: partidas[i].dias, ...resumo(s) } : null)).filter((x): x is NonNullable<typeof x> => !!x);
  const mes = janelas[janelas.length - 1];
  if (!mes) return null;
  return { largura, fixa: !!fixos, mes, janelas };
}

export type ResultadoLab = NonNullable<Awaited<ReturnType<typeof laboratorio>>>;

export async function laboratorio(q: PoolRef, sua?: { baixo: number; alto: number }) {
  // `sua`: ticks exatos da faixa da sua posição (a faixa em preço a tela já conhece pela própria posição)
  const h = await historicoBruto(q.rede, q.protocolo, q.endereco, 720);
  const v = (h.dados.periods ?? []).filter((k) => typeof k.tick === "number");
  if (v.length < 24 * 7) return null; // menos de uma semana de história
  const [espaco, estado] = await Promise.all([espacoDeTick(q), estadoDaPool(q).catch(() => null)]);
  const ticks = v.map((k) => k.tick as number);

  // moedas: pela ordem oficial da pool (token0 = endereço menor); a que varia vai na frente
  const toks = estado?.tokens ?? [];
  const s0 = toks[0]?.symbol ?? "?", s1 = toks[1]?.symbol ?? "?";
  const est = (s: string) => ESTAVEIS.has(s.toUpperCase());
  const baseEh0 = !(est(s0) && !est(s1));
  const par: [string, string] = baseEh0 ? [s0, s1] : [s1, s0];

  // preço de agora (moeda da frente na de trás) pelo preço em dólar de cada uma; as velas seguem essa orientação
  const ult = v[v.length - 1];
  const pb = n(baseEh0 ? ult.token0_price_usd : ult.token1_price_usd), pc = n(baseEh0 ? ult.token1_price_usd : ult.token0_price_usd);
  const agoraUsd = pc > 0 ? pb / pc : 0;
  const grafico = (await velas({ rede: q.rede as Rede, protocolo: q.protocolo, pool: q.endereco, agora: agoraUsd, temHistorico: true }, 720)) ?? [];
  const agora = grafico[grafico.length - 1]?.c ?? agoraUsd;

  const testes = await Promise.all([
    ...LARGURAS_LAB.map((l) => testar(q, ticks, espaco, l)),
    ...(sua ? [testar(q, ticks, espaco, null, sua)] : []),
  ]);
  const aj = lerAjustes();
  const linhas = testes
    .filter((t): t is NonNullable<typeof t> => !!t)
    .map((t) => {
      const bateu = t.janelas.filter((s) => s.contraGuardar > 0).length;
      const perdaMes = (t.mes.resultado / 1000) * 100;
      const exagero = t.janelas.some((j) => (j.taxas / 1000) * (8760 / j.horas) > TAXA_ANO_MAX);
      const validada = !exagero && t.mes.contraGuardar > 0 && t.janelas.length >= 3 && bateu >= 3 && perdaMes > -aj.perdaPosicaoPct;
      const motivo = validada
        ? "Ganhou de só guardar no mês e na maioria dos pontos de partida, sem passar do seu limite de perda."
        : exagero
          ? `As taxas do teste passaram de ${TAXA_ANO_MAX * 100}% ao ano: isso costuma ser pool com pouco dinheiro, onde a conta exagera. Não dá para confiar nesse resultado.`
          : t.janelas.length < 3
            ? `Pool nova: só dá para testar ${t.janelas.length === 1 ? "1 ponto de partida" : `${t.janelas.length} pontos de partida`} (${t.janelas.map((j) => j.dias).join(" e ")} dias). Precisa de pelo menos 3.`
            : t.mes.taxas < 0.01 && Math.abs(t.mes.contraGuardar) < 0.01
              ? "O preço ficou fora dessa faixa o tempo todo: não ganhou nenhuma taxa."
              : t.mes.contraGuardar <= 0
          ? "No mês, perdeu para só guardar as moedas."
          : bateu < 3
            ? `Ganhou de só guardar em só ${bateu} dos ${t.janelas.length} pontos de partida (montada há ${t.janelas.map((j) => j.dias).join(", ")} dias).`
            : `No mês, o resultado (${perdaMes.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%) passou do seu limite de perda por pool (−${aj.perdaPosicaoPct}%).`;
      return { ...t, bateu, validada, motivo };
    });

  // faixa em preço de hoje, para mostrar no gráfico: ±l% em volta do preço atual
  const faixaHoje = (l: number) => ({ min: agora / (1 + l / 100), max: agora * (1 + l / 100) });
  return {
    pool: q,
    par,
    agora,
    velas: grafico.map(({ t, o, c, h, l }) => ({ t, o, c, h, l })),
    linhas,
    faixas: Object.fromEntries(LARGURAS_LAB.map((l) => [String(l), faixaHoje(l)])) as Record<string, { min: number; max: number }>,
    perdaLimite: aj.perdaPosicaoPct,
    limitePorPool: Math.round((aj.capitalMax * aj.porPoolPct) / 100),
    dias: Math.round(v.length / 24),
  };
}

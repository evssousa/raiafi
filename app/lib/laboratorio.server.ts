// Laboratório: calculadora de taxas. Para os dias escolhidos, mostra quanto cada pool disponível teria
// pago em taxas se a posição tivesse sido montada há N dias, numa faixa em volta do preço daquele dia,
// e ficado parada até hoje. É o backtest do Revert (simulate_position_range), que só simula
// "as últimas N horas até agora"; resultado para cada US$ 1.000, a tela multiplica pelo valor digitado.
// Só leitura: nada aqui assina ou move dinheiro.
import { lerAjustes } from "./config.server";
import { espacoDeTick, LN_TICK, PISO_IDADE, PISO_LIQ, poolsUniswap, simular } from "./oportunidades.server";
import { type Faixa } from "./laboratorio";
import type { Rede } from "./redes";
import { historicoBruto, type PoolNota } from "./revert/dados.server";

const FIXA: Record<Exclude<Faixa, "auto">, number> = { estreita: 5, media: 10, larga: 20 };
const LARGURAS = [0.5, 1, 2, 3, 5, 8, 10, 15, 20, 30, 50];

/** Quantas pools entram na conta (as de nota mais alta): cada uma custa 2 consultas ao Revert. */
const MAX_POOLS = 12;
/** Taxas acima disso (por ano, sobre o valor posto) não são levadas a sério: em pool com pouco dinheiro
 *  o backtest conta as taxas como se os US$ 1.000 não dividissem a pool com ninguém novo. */
const TAXA_ANO_MAX = 5; // 500% ao ano

const RISCO = { Conservadora: "Baixo", Moderada: "Médio", Arrojada: "Alto" } as const;

async function calcular(q: PoolNota, dias: number, faixa: Faixa) {
  const h = await historicoBruto(q.rede, q.protocolo, q.endereco, 720);
  const v = (h.dados.periods ?? []).filter((k) => typeof k.tick === "number");
  if (v.length < 24) return null;
  const horas = Math.min(dias * 24, v.length);
  let largura: number;
  if (faixa === "auto") {
    // cobre o movimento normal do preço no prazo escolhido (pelo menos uma semana)
    const r = v.slice(1).map((k, i) => ((k.tick as number) - (v[i].tick as number)) * LN_TICK);
    const m = r.reduce((a, b) => a + b, 0) / Math.max(1, r.length);
    const osciDia = Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, r.length)) * Math.sqrt(24) * 100;
    largura = LARGURAS.find((l) => l >= Math.max(0.5, osciDia * Math.sqrt(Math.max(7, dias)))) ?? 50;
  } else largura = FIXA[faixa];
  const espaco = await espacoDeTick(q);
  const s = await simular(q, v[v.length - horas].tick as number, espaco, largura, horas);
  if (!s) return null;
  const diasReais = horas / 24;
  return {
    pool: { rede: q.rede, protocolo: q.protocolo, endereco: q.endereco, par: q.par, dex: q.dex, fee: q.fee, tvl: q.tvl },
    risco: RISCO[q.risco as keyof typeof RISCO] ?? "Alto",
    largura,
    dias: diasReais,
    taxas: s.taxas,
    moedas: s.moedas,
    resultado: s.resultado,
    naFaixa: s.naFaixa,
    exagero: (s.taxas / 1000) * (365 / diasReais) > TAXA_ANO_MAX,
  };
}

/** Moedas que aparecem nas pools disponíveis (para escolher o par), as da sua lista primeiro. */
export async function moedasDisponiveis(redes: Rede[]) {
  const aj = lerAjustes();
  const { todas } = await poolsUniswap(redes, new Set(aj.moedas), aj.liqMinima, aj.idadeMinimaDias);
  const sim = new Set<string>();
  for (const q of todas) if (q.tvl >= Math.max(PISO_LIQ, aj.liqMinima) && q.idade >= Math.max(PISO_IDADE, aj.idadeMinimaDias)) for (const t of [q.token0, q.token1]) sim.add(t.toUpperCase());
  const lista = new Set(aj.moedas.map((m) => m.toUpperCase()));
  return [...sim].sort((a, b) => Number(lista.has(b)) - Number(lista.has(a)) || a.localeCompare(b));
}

export type LinhaCalc = NonNullable<Awaited<ReturnType<typeof calcular>>>;

/** As pools disponíveis (Uniswap, redes de Ajustes, pisos de segurança) e as taxas de cada uma em `dias`.
 *  Com `par` (moeda 1 e/ou moeda 2), só as pools com essas moedas, em qualquer ordem, de qualquer lista. */
export async function calculadora(redes: Rede[], todasMoedas: boolean, dias: number, faixa: Faixa, par: string[] = []) {
  const aj = lerAjustes();
  const { todas, falhas: falhasRedes } = await poolsUniswap(redes, new Set(aj.moedas), aj.liqMinima, aj.idadeMinimaDias);
  const candidatas = todas
    .filter((q) => q.tvl >= Math.max(PISO_LIQ, aj.liqMinima) && q.idade >= Math.max(PISO_IDADE, aj.idadeMinimaDias))
    .filter((q) => {
      if (!par.length) return todasMoedas || q.aceitas;
      const tem = [q.token0.toUpperCase(), q.token1.toUpperCase()];
      return par.every((m) => tem.includes(m)) && (par.length < 2 || par[0] !== par[1]);
    })
    .sort((a, b) => b.nota - a.nota)
    .slice(0, MAX_POOLS);
  // o cliente do Revert já limita as chamadas juntas e tenta de novo quando ele está lotado
  const r = await Promise.allSettled(candidatas.map((q) => calcular(q, dias, faixa)));
  const lista: LinhaCalc[] = [];
  const falhas: string[] = [];
  r.forEach((x, i) => {
    if (x.status === "fulfilled" && x.value) lista.push(x.value);
    else {
      falhas.push(candidatas[i].par.join("/"));
      if (x.status === "rejected") console.error("RaiaFi: calculadora falhou", candidatas[i].endereco, x.reason);
    }
  });
  // mais taxas primeiro; conta exagerada vai para o fim
  lista.sort((a, b) => Number(a.exagero) - Number(b.exagero) || b.taxas - a.taxas);
  return { lista, falhas, falhasRedes, limite: Math.round((aj.capitalMax * aj.porPoolPct) / 100) };
}

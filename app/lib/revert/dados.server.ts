// Funções de alto nível sobre o Revert: buscam, guardam no cache local e devolvem números prontos para a tela.
import { registrarLeitura } from "../avisos.server";
import { lerAjustes } from "../config.server";
import { banco, comCache } from "../db.server";
import { registrarFotos } from "../ganhos.server";
import { DEX_COM_HISTORICO, DEXS, fee, type Rede } from "../redes";
import { chamar } from "./cliente.server";
import type { FluxoCaixa, HistoricoPool, Paginado, PoolDescoberta, PosicaoDetalhe, PosicaoLista, Token } from "./tipos";

export const n = (v: unknown): number => {
  const x = typeof v === "number" ? v : Number(v);
  return Number.isFinite(x) ? x : 0;
};

export const ESTAVEIS = new Set(["USDC", "USDT", "USDG", "DAI", "USD1", "FDUSD", "USDE", "USDC.E", "USDT0", "PYUSD", "LUSD", "BUSD", "USDS"]);
const estavel = (s: string) => ESTAVEIS.has(s.toUpperCase());

/* ---------------- posições ---------------- */

export async function posicoesDaCarteira(endereco: string, redes: Rede[]) {
  const porRede = await Promise.all(
    redes.map((rede) =>
      comCache(`pos:${endereco}:${rede}`, 120, async () => {
        const todas: PosicaoLista[] = [];
        let cursor: string | undefined;
        for (let pagina = 0; pagina < 5; pagina++) {
          const r = await chamar<Paginado<PosicaoLista>>("get_positions", { account: endereco, network: rede, limit: 100, ...(cursor ? { cursor } : {}) });
          todas.push(...(r.data ?? []));
          cursor = r.pagination?.next_cursor;
          if (!r.pagination?.has_next || !cursor) break;
        }
        return todas;
      }).then((r) => ({ rede, ...r })),
    ),
  );
  return porRede;
}

export function detalheDaPosicao(rede: string, protocolo: string, id: string) {
  return comCache(`det:${rede}:${protocolo}:${id}`, 120, () => chamar<{ success: boolean; data: PosicaoDetalhe }>("get_position_details", { network: rede, protocol: protocolo, position_id: id }).then((r) => r.data));
}

/** Uma posição já com os números que as telas mostram (preço orientado com o dólar como moeda de cotação). */
export type Posicao = ReturnType<typeof montarPosicao>;

export function montarPosicao(d: PosicaoDetalhe) {
  const t0 = d.tokens[d.token0.toLowerCase()] ?? ({ symbol: "?", decimals: 18 } as Token);
  const t1 = d.tokens[d.token1.toLowerCase()] ?? ({ symbol: "?", decimals: 18 } as Token);
  const p0 = n(t0.price), p1 = n(t1.price);
  // pool_price = token1 por token0. Se o token0 for o dólar, invertemos para mostrar "dólares por token".
  const inverter = estavel(t0.symbol) && !estavel(t1.symbol);
  const ori = (v: number) => (inverter ? (v ? 1 / v : 0) : v);
  let min = ori(n(d.price_lower)), max = ori(n(d.price_upper));
  if (min > max) [min, max] = [max, min];
  const agora = ori(n(d.pool_price));
  const base = inverter ? t1 : t0, cotacao = inverter ? t0 : t1;

  const usd0 = (q: unknown) => n(q) * p0, usd1 = (q: unknown) => n(q) * p1;
  const taxasTotais = usd0(d.total_fees0) + usd1(d.total_fees1);
  const aguardando = usd0(d.uncollected_fees0) + usd1(d.uncollected_fees1);
  const coletadas = usd0(d.collected_fees0) + usd1(d.collected_fees1);
  const valor0 = usd0(d.current_amount0), valor1 = usd1(d.current_amount1);
  const valor = n(d.underlying_value) || valor0 + valor1;
  const gas = -d.cash_flows.filter((c) => c.type === "gas-costs").reduce((a, c) => a + n(c.amount_usd), 0);
  const depositos = n(d.deposits_value), retiradas = n(d.withdrawals_value);
  // Resultado em dólar: o Revert compara com os dólares depositados no preço da hora (performance.usd).
  // Atenção: deposits_value vem no preço de HOJE, então não serve para isso (conferido em 2026-12-12).
  const usdPerf = d.performance?.usd;
  const resultado = usdPerf?.pnl !== undefined ? n(usdPerf.pnl) : valor + aguardando + retiradas + coletadas - depositos - gas;
  const resultadoPct = usdPerf?.roi !== undefined ? n(usdPerf.roi) : depositos > 0 ? (resultado / depositos) * 100 : 0;
  const investido = resultadoPct ? resultado / (resultadoPct / 100) : depositos;
  // Contra só guardar: o que a posição vale (com taxas) menos o que valeriam hoje as moedas depositadas, se só guardadas.
  // (O "hodl.pnl" do Revert compara com o valor em dólar do depósito, que é outra conta; por isso calculamos aqui.)
  const guardadas = (n(d.total_deposits0) - n(d.total_withdrawn0)) * p0 + (n(d.total_deposits1) - n(d.total_withdrawn1)) * p1;
  const contraGuardar = d.total_deposits0 !== undefined ? valor + aguardando + coletadas - guardadas : n(d.performance?.hodl?.pnl);
  const hodl = d.performance?.hodl;
  const ate = (v: number) => (max > min ? Math.min(1, Math.max(0, (v - min) / (max - min))) : 0.5);
  const largura = agora > 0 ? ((max - min) / 2 / agora) * 100 : 0;
  const distBorda = agora > 0 ? Math.min(Math.abs(agora - min), Math.abs(max - agora)) / agora * 100 : 0;
  const status: "in" | "borda" | "out" | "fechada" = d.exited || valor < 0.01 ? "fechada" : !d.in_range ? "out" : distBorda < 1.5 ? "borda" : "in";
  return {
    chave: `${d.network}:${d.protocol}:${d.nft_id}`,
    oculta: false,
    id: String(d.nft_id),
    dono: d.owner,
    rede: d.network as Rede,
    protocolo: d.protocol,
    dex: DEXS[d.protocol] ?? d.protocol,
    pool: d.pool,
    fee: fee(d.fee_tier),
    feeTier: Number(d.fee_tier),
    /** ticks da faixa (para testar a faixa exata no Laboratório) */
    ticks: { baixo: Number(d.tick_lower), alto: Number(d.tick_upper) },
    par: [base.symbol, cotacao.symbol] as [string, string],
    tokens: { t0: { simbolo: t0.symbol, qtd: n(d.current_amount0), usd: valor0 }, t1: { simbolo: t1.symbol, qtd: n(d.current_amount1), usd: valor1 } },
    min, max, agora, posicaoNaFaixa: ate(agora), largura, distBorda, status,
    valor, depositos, retiradas, gas, taxasTotais, aguardando, coletadas, resultado,
    resultadoPct,
    investido,
    contraGuardar,
    guardadas,
    contraGuardarRevert: hodl?.pnl !== undefined ? n(hodl.pnl) : null,
    naFaixaRevert: d.in_range,
    feeApr: n(hodl?.fee_apr) * 100,
    idadeDias: n(d.age_days),
    montadaEm: d.first_mint_ts,
    autoCompound: d.autocompounding,
    temHistorico: DEX_COM_HISTORICO.has(d.protocol),
    inverter,
    /** preço em dólar de token0 e token1 agora (vem também nas posições encerradas) */
    precos: { p0, p1 },
    fluxos: d.cash_flows,
  };
}

/**
 * Posições que o RaiaFi já mediu (têm foto) e sumiram da lista do Revert: foram encerradas.
 * O `get_positions` só lista as abertas; sem isto, ao fechar uma pool as taxas que ela gerou no dia
 * sumiam da conta (conferido em 2026-12-12 ao fechar e reabrir duas pools).
 * Só entram as que ainda pertencem a esta carteira.
 */
async function encerradas(endereco: string, redes: Rede[], abertas: Set<string>) {
  const chaves = (banco().prepare("SELECT DISTINCT chave FROM fotos").all() as { chave: string }[])
    .map((r) => r.chave)
    .filter((c) => !abertas.has(c) && (redes as string[]).includes(c.split(":")[0]));
  const lidas = await Promise.allSettled(
    chaves.map((c) => {
      const [rede, protocolo, id] = c.split(":");
      return comCache(`det:f:${c}`, 6 * 3600, () => chamar<{ success: boolean; data: PosicaoDetalhe }>("get_position_details", { network: rede, protocol: protocolo, position_id: id }).then((r) => r.data));
    }),
  );
  const eu = endereco.toLowerCase();
  return lidas
    .filter((l): l is PromiseFulfilledResult<{ dados: PosicaoDetalhe; em: number; velho: boolean }> => l.status === "fulfilled")
    .map((l) => l.value.dados)
    .filter((d) => [d.owner, d.real_owner, d.og_owner].some((o) => typeof o === "string" && o.toLowerCase() === eu));
}

/** Busca o detalhe de cada posição (a lista não traz preço nem taxas por moeda). */
export async function posicoesMontadas(endereco: string, redes: Rede[], ocultas: Set<string> = new Set()) {
  const listas = await posicoesDaCarteira(endereco, redes);
  const itens = listas.flatMap((l) => l.dados.map((p) => ({ p, rede: l.rede })));
  const det = await Promise.allSettled(itens.map(({ p }) => detalheDaPosicao(p.network, p.protocol, String(p.nft_id))));
  const posicoes: Posicao[] = [];
  const falhas: string[] = [];
  det.forEach((r, i) => {
    if (r.status === "fulfilled") {
      const p = montarPosicao(r.value.dados);
      // encerrada fica oculta sozinha (volta se for reaberta); ganhos por dia não olham isso, contam tudo
      p.oculta = ocultas.has(p.chave) || p.status === "fechada";
      posicoes.push(p);
    }
    else falhas.push(`#${itens[i].p.nft_id} (${itens[i].rede})`);
  });
  try {
    for (const d of await encerradas(endereco, redes, new Set(posicoes.map((p) => p.chave)))) {
      const p = montarPosicao(d);
      p.oculta = true; // encerrada: fora das telas de pools, mas dentro dos ganhos por dia
      posicoes.push(p);
    }
  } catch (e) {
    console.error("RaiaFi: não deu para buscar as posições encerradas", e);
  }
  const velho = listas.some((l) => l.velho);
  const em = Math.min(...listas.map((l) => l.em));
  // avisos e amostras de tempo na faixa só com leitura de verdade (não com a cópia velha do cache)
  if (!velho) {
    try {
      registrarLeitura(posicoes, lerAjustes().perdaPosicaoPct);
      registrarFotos(posicoes);
    } catch (e) {
      console.error("RaiaFi: não deu para registrar avisos", e);
    }
  }
  return { posicoes, falhas, velho, em };
}

/* ---------------- conferência dos números ---------------- */

/** ok: fecha · no: não fecha · info: não fecha por um motivo conhecido (explicado em `motivo`). */
export type Checagem = { nome: string; ok: boolean; estado?: "ok" | "no" | "info"; motivo?: string; explica: string; a: number | null; b: number | null; rotuloA: string; rotuloB: string };

/**
 * Confere se os números de uma posição fecham entre si e com o Revert.
 * Tolerância: o maior entre US$ 1 e 1% do valor (preços mudam entre uma leitura e outra).
 */
export function conferir(p: Posicao): Checagem[] {
  const tol = (x: number) => Math.max(1, Math.abs(x) * 0.01);
  const perto = (a: number, b: number) => Math.abs(a - b) <= tol(Math.max(Math.abs(a), Math.abs(b)));
  const tem = p.valor + p.aguardando;
  const out: Checagem[] = [
    {
      nome: "Moedas somam o valor da pool",
      explica: "A quantidade de cada moeda vezes o preço dela tem que dar o valor que está na pool.",
      a: p.tokens.t0.usd + p.tokens.t1.usd, b: p.valor, rotuloA: "soma das moedas", rotuloB: "valor na pool",
      ok: perto(p.tokens.t0.usd + p.tokens.t1.usd, p.valor),
    },
    {
      nome: "Investido + resultado = o que você tem",
      explica: "O dinheiro que entrou mais o ganho (ou menos a perda) tem que dar o valor na pool mais as taxas, contando o que já saiu.",
      a: p.investido + p.resultado, b: tem + p.coletadas + p.retiradas, rotuloA: "investido + resultado", rotuloB: "na pool + taxas + o que saiu",
      ok: perto(p.investido + p.resultado, tem + p.coletadas + p.retiradas),
    },
    {
      nome: "Taxas: total = a coletar + coletadas",
      explica: "O total de taxas geradas é a soma do que ainda está para coletar com o que já foi coletado.",
      a: p.taxasTotais, b: p.aguardando + p.coletadas, rotuloA: "total", rotuloB: "a coletar + coletadas",
      ok: perto(p.taxasTotais, p.aguardando + p.coletadas),
    },
    {
      nome: "Situação da faixa bate com o preço",
      explica: "Se o Revert diz que está dentro da faixa, o preço de agora tem que estar entre o mínimo e o máximo.",
      a: null, b: null, rotuloA: "", rotuloB: "",
      ok: p.status === "fechada" || p.naFaixaRevert === (p.agora >= p.min * 0.999 && p.agora <= p.max * 1.001),
    },
  ];
  if (p.contraGuardarRevert !== null)
    out.push({
      nome: "Ganho da pool: RaiaFi = Revert",
      explica: "O RaiaFi refaz a conta de \"e se eu só tivesse guardado as moedas\" e compara com a do Revert.",
      a: p.contraGuardar, b: p.contraGuardarRevert, rotuloA: "conta do RaiaFi", rotuloB: "conta do Revert",
      ok: perto(p.contraGuardar, p.contraGuardarRevert),
    });
  // Taxas coletadas e retiradas: o Revert soma pelo preço do dia em que saíram; aqui só temos o preço de hoje.
  // Se a conta 2 não fechar e houver coleta ou retirada, a diferença é esperada (principalmente se uma moeda caiu muito).
  for (const c of out) c.estado = c.ok ? "ok" : "no";
  const c2 = out[1];
  if (!c2.ok && (p.coletadas > 0 || p.retiradas > 0)) {
    c2.ok = true;
    c2.estado = "info";
    c2.motivo = "Diferença esperada: o Revert conta as taxas já coletadas e as retiradas pelo preço do dia em que saíram, e aqui elas aparecem pelo preço de hoje. Acontece quando uma das moedas mudou muito de preço depois da coleta.";
  }
  return out;
}

/** Eventos de uma posição em linguagem simples, agrupando o gás da mesma transação. */
export function eventos(p: Posicao) {
  const gasPorTx = new Map<string, number>();
  for (const c of p.fluxos) if (c.type === "gas-costs" && c.tx_hash) gasPorTx.set(c.tx_hash, (gasPorTx.get(c.tx_hash) ?? 0) - n(c.amount_usd));
  const nomes: Record<string, string> = {
    deposits: "Aporte",
    withdrawals: "Retirada",
    collects: "Coleta de taxas",
    "fee-collects": "Coleta de taxas",
    "fees-collected": "Coleta de taxas",
    "claimed-fees": "Coleta de taxas",
    compounds: "Reinvestimento",
    "auto-compounds": "Reinvestimento automático",
  };
  const [s0, s1] = p.inverter ? [p.tokens.t1.simbolo, p.tokens.t0.simbolo] : [p.tokens.t0.simbolo, p.tokens.t1.simbolo];
  const q = (c: FluxoCaixa, k: "amount0" | "amount1") => Math.abs(n(c[k]));
  return p.fluxos
    .filter((c) => !c.type.endsWith("-state") && c.type !== "gas-costs" && c.type !== "ownership")
    .sort((a, b) => b.timestamp - a.timestamp)
    .map((c, i, arr) => ({
      tipo: c.type === "deposits" && i === arr.length - 1 ? "Montagem inicial" : (nomes[c.type] ?? c.type),
      quando: c.timestamp,
      tx: c.tx_hash,
      gas: c.tx_hash ? (gasPorTx.get(c.tx_hash) ?? 0) : 0,
      texto: `${fmtQ(q(c, p.inverter ? "amount1" : "amount0"))} ${s0} + ${fmtQ(q(c, p.inverter ? "amount0" : "amount1"))} ${s1}`,
    }));
}
const fmtQ = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: v >= 100 ? 2 : 6 });

/* ---------------- histórico de preço ---------------- */

/** Velas de hora em hora como o Revert entrega (com tick e preço em dólar de cada moeda). Guardadas 30 min. */
export function historicoBruto(rede: string, protocolo: string, pool: string, horas = 720) {
  return comCache(`hist:${rede}:${pool}:${horas}`, 1800, () =>
    chamar<HistoricoPool>("get_pool_history", { network: rede, protocol: protocolo, pool_address: pool, hours: horas }),
  );
}

export async function velas(p: Pick<Posicao, "rede" | "protocolo" | "pool" | "agora" | "temHistorico">, horas = 720) {
  if (!p.temHistorico) return null;
  const r = await historicoBruto(p.rede, p.protocolo, p.pool, horas);
  const v = r.dados.periods ?? [];
  if (!v.length) return null;
  // O Revert escolhe a orientação do gráfico; usamos a que fica mais perto do preço mostrado na tela.
  const ultimo = n(v[v.length - 1].close);
  const inverter = p.agora > 0 && ultimo > 0 && Math.abs(Math.log(ultimo / p.agora)) > Math.abs(Math.log(1 / ultimo / p.agora));
  const f = (x: string) => (inverter ? 1 / n(x) : n(x));
  return v.map((k) => {
    const o = f(k.open), c = f(k.close), a = f(k.high), b = f(k.low);
    return { t: k.timestamp, o, c, h: Math.max(a, b), l: Math.min(a, b), vol: n(k.volume_usd) };
  });
}

/* ---------------- descobrir ---------------- */

export type PoolNota = ReturnType<typeof avaliar>;

/** Só as DEXs que o RaiaFi acompanha em Descobrir (decisão do dono em 2026-12-12: só Uniswap). */
export const DEXS_DESCOBRIR = ["uniswapv3", "uniswapv4"] as const;

/** Pools de uma rede e uma DEX, pelos números dos últimos 7 dias (uma semana é menos sujeita a um dia de sorte). */
export async function descobrir(rede: Rede, dex: string, minTvl: number, idadeMin: number) {
  return comCache(`disc:${rede}:${dex}:${minTvl}:${idadeMin}:w`, 600, () =>
    chamar<Paginado<PoolDescoberta>>("discover_pools", { network: rede, exchange: dex, min_tvl: Math.round(minTvl), min_age: Math.round(idadeMin), sort: "fees-tvl", period: "week", limit: 100 }).then((r) => r.data ?? []),
  );
}

/**
 * Descarta o que não é pool de verdade: taxa dinâmica ou fora do padrão (v4), liquidez absurda
 * (token falso que se diz valer bilhões), par com a mesma moeda dos dois lados.
 */
export function poolSa(q: PoolDescoberta) {
  const tier = Number(q.fee_tier), tvl = n(q.tvl_usd);
  return tier > 0 && tier <= 10000 && tvl > 0 && tvl < 2e9 && q.token0_symbol.toUpperCase() !== q.token1_symbol.toUpperCase() && n(q.fee_apr) < 20000;
}

/** Nota de 0 a 100 (ver docs/fase-1.md). */
export function avaliar(q: PoolDescoberta, moedas: Set<string>) {
  // números da semana: giro e taxas viram média por dia
  const tvl = n(q.tvl_usd), giro = (n(q.fees_to_tvl) * 100) / 7, apr = n(q.fee_apr), idade = n(q.age_days);
  const s0 = q.token0_symbol.toUpperCase(), s1 = q.token1_symbol.toUpperCase();
  const ptGiro = Math.min(35, (giro / 0.5) * 35);
  const ptApr = apr <= 60 ? (apr / 60) * 25 : apr <= 150 ? 25 : Math.max(0, 25 - (apr - 150) / 10);
  const ptProf = Math.max(0, Math.min(20, ((Math.log10(Math.max(tvl, 1)) - 5) / (Math.log10(2e7) - 5)) * 20));
  const aceitas = (moedas.has(s0) ? 1 : 0) + (moedas.has(s1) ? 1 : 0);
  const doisDolares = estavel(s0) && estavel(s1);
  const ptSeg = Math.min(20, aceitas * 6 + (idade >= 180 ? 5 : idade >= 60 ? 3 : 1) + (doisDolares ? 3 : 0));
  const nota = Math.round(ptGiro + ptApr + ptProf + ptSeg);
  const risco = doisDolares ? "Conservadora" : estavel(s0) || estavel(s1) ? (aceitas === 2 ? "Moderada" : "Arrojada") : "Arrojada";
  const [base, cot] = estavel(s0) && !estavel(s1) ? [q.token1_symbol, q.token0_symbol] : [q.token0_symbol, q.token1_symbol];
  return {
    endereco: q.address,
    token0: q.token0_symbol,
    token1: q.token1_symbol,
    feeTier: Number(q.fee_tier),
    rede: q.network as Rede,
    protocolo: q.exchange,
    dex: DEXS[q.exchange] ?? q.exchange,
    fee: fee(q.fee_tier),
    par: [base, cot] as [string, string],
    tvl, volume7: n(q.volume_usd), taxas7: n(q.fees_usd), mudancaTaxas: q.fees_change !== undefined ? n(q.fees_change) : null, apr, aprAtivo: n(q.active_liquidity_fee_apr), giro, idade,
    aceitas: aceitas === 2,
    risco,
    nota,
    partes: { giro: Math.round(ptGiro), apr: Math.round(ptApr), prof: Math.round(ptProf), seg: Math.round(ptSeg) },
    temHistorico: DEX_COM_HISTORICO.has(q.exchange),
  };
}

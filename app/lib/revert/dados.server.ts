// Funções de alto nível sobre o Revert: buscam, guardam no cache local e devolvem números prontos para a tela.
import { comCache } from "../db.server";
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
    id: String(d.nft_id),
    rede: d.network as Rede,
    protocolo: d.protocol,
    dex: DEXS[d.protocol] ?? d.protocol,
    pool: d.pool,
    fee: fee(d.fee_tier),
    par: [base.symbol, cotacao.symbol] as [string, string],
    tokens: { t0: { simbolo: t0.symbol, qtd: n(d.current_amount0), usd: valor0 }, t1: { simbolo: t1.symbol, qtd: n(d.current_amount1), usd: valor1 } },
    min, max, agora, posicaoNaFaixa: ate(agora), largura, distBorda, status,
    valor, depositos, retiradas, gas, taxasTotais, aguardando, coletadas, resultado,
    resultadoPct,
    investido,
    contraGuardar,
    guardadas,
    feeApr: n(hodl?.fee_apr) * 100,
    idadeDias: n(d.age_days),
    montadaEm: d.first_mint_ts,
    autoCompound: d.autocompounding,
    temHistorico: DEX_COM_HISTORICO.has(d.protocol),
    inverter,
    fluxos: d.cash_flows,
  };
}

/** Busca o detalhe de cada posição (a lista não traz preço nem taxas por moeda). */
export async function posicoesMontadas(endereco: string, redes: Rede[]) {
  const listas = await posicoesDaCarteira(endereco, redes);
  const itens = listas.flatMap((l) => l.dados.map((p) => ({ p, rede: l.rede })));
  const det = await Promise.allSettled(itens.map(({ p }) => detalheDaPosicao(p.network, p.protocol, String(p.nft_id))));
  const posicoes: Posicao[] = [];
  const falhas: string[] = [];
  det.forEach((r, i) => {
    if (r.status === "fulfilled") posicoes.push(montarPosicao(r.value.dados));
    else falhas.push(`#${itens[i].p.nft_id} (${itens[i].rede})`);
  });
  const velho = listas.some((l) => l.velho);
  const em = Math.min(...listas.map((l) => l.em));
  return { posicoes, falhas, velho, em };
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
    compounds: "Reinvestimento",
    "auto-compounds": "Reinvestimento automático",
  };
  const [s0, s1] = p.inverter ? [p.tokens.t1.simbolo, p.tokens.t0.simbolo] : [p.tokens.t0.simbolo, p.tokens.t1.simbolo];
  const q = (c: FluxoCaixa, k: "amount0" | "amount1") => Math.abs(n(c[k]));
  return p.fluxos
    .filter((c) => !c.type.endsWith("-state") && c.type !== "gas-costs")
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

export async function velas(p: Pick<Posicao, "rede" | "protocolo" | "pool" | "agora" | "temHistorico">, horas = 720) {
  if (!p.temHistorico) return null;
  const r = await comCache(`hist:${p.rede}:${p.pool}:${horas}`, 1800, () =>
    chamar<HistoricoPool>("get_pool_history", { network: p.rede, protocol: p.protocolo, pool_address: p.pool, hours: horas }),
  );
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

export async function descobrir(rede: Rede, minTvl: number, idadeMin: number) {
  return comCache(`disc:${rede}:${minTvl}:${idadeMin}`, 600, () =>
    chamar<Paginado<PoolDescoberta>>("discover_pools", { network: rede, min_tvl: Math.round(minTvl), min_age: Math.round(idadeMin), sort: "fees-tvl", period: "day", limit: 100 }).then((r) => r.data ?? []),
  );
}

/** Nota de 0 a 100 (ver docs/fase-1.md). */
export function avaliar(q: PoolDescoberta, moedas: Set<string>) {
  const tvl = n(q.tvl_usd), giro = n(q.fees_to_tvl) * 100, apr = n(q.fee_apr), idade = n(q.age_days);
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
    rede: q.network as Rede,
    protocolo: q.exchange,
    dex: DEXS[q.exchange] ?? q.exchange,
    fee: fee(q.fee_tier),
    par: [base, cot] as [string, string],
    tvl, volume: n(q.volume_usd), taxas24: n(q.fees_usd), apr, aprAtivo: n(q.active_liquidity_fee_apr), giro, idade,
    aceitas: aceitas === 2,
    risco,
    nota,
    partes: { giro: Math.round(ptGiro), apr: Math.round(ptApr), prof: Math.round(ptProf), seg: Math.round(ptSeg) },
    temHistorico: DEX_COM_HISTORICO.has(q.exchange),
  };
}

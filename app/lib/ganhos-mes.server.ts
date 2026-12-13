// Ganhos por dia com os dias anteriores à primeira medição estimados.
//
// O Revert só informa o acumulado desde a montagem. Para os dias antes de o RaiaFi começar a medir:
// - valor da posição em cada fim de dia: matemática da liquidez concentrada (faixa + quantidade de hoje)
//   aplicada ao preço da pool naquela hora (velas de 1 h do Revert). Vale enquanto a liquidez não mudou
//   desde a montagem (um aporte só, sem retirada) e a moeda de cotação é dólar (ou tem preço estável);
// - taxas: o total já gerado é repartido pelas horas, na proporção do volume da pool nas horas em que o
//   preço estava dentro da faixa;
// - gás: exato, pelas transações.
// Sem velas (PancakeSwap) ou com aportes/retiradas no meio: o acumulado entra todo no dia da primeira
// medição, marcado como "dias juntos".
import { fusoAtual } from "./config.server";
import { inicioDoMesEm } from "./fuso";
import { diaSeguinte, ganhosPorDia, inicioDoDia, primeirasFotos, poolsParaGanhos, type FotoEstimada } from "./ganhos.server";
import { n, velas, type Posicao } from "./revert/dados.server";

const DIA = 24 * 3600 * 1000;
const HORA = 3600 * 1000;

type Vela = { t: number; c: number; vol: number };

function estimar(p: Posicao, ancora: { em: number; taxas: number; resultado: number; gas: number; valor?: number }, vs: Vela[] | null): FotoEstimada[] {
  const m = p.montadaEm * 1000;
  const zero: FotoEstimada = { em: m - 1, taxas: 0, resultado: 0, gas: 0, estimada: true };
  if (ancora.em <= m) return [];
  // só importa o que mudou entre a montagem e a âncora (retirada depois, como ao encerrar, não atrapalha)
  const mudouLiquidez = p.fluxos.some((c) => (c.type === "deposits" || c.type === "withdrawals") && c.timestamp * 1000 > m + 5 * 60 * 1000 && c.timestamp * 1000 <= ancora.em);
  if (mudouLiquidez || !vs?.length || vs[0].t * 1000 > m + HORA || !(p.min > 0) || !(p.max > p.min)) return [zero];

  // base = moeda da frente (ex.: BTW), cotação = a de trás (ex.: USDT); preço P = cotação por base
  const [B, Q] = p.inverter ? [p.tokens.t1, p.tokens.t0] : [p.tokens.t0, p.tokens.t1];
  const usdCot = (p.inverter ? p.precos.p0 : p.precos.p1) || (Q.qtd > 0 ? Q.usd / Q.qtd : 1);
  const a = Math.sqrt(p.min), b = Math.sqrt(p.max);
  const clamp = (x: number) => Math.min(p.max, Math.max(p.min, x));
  const sAgora = Math.sqrt(clamp(p.agora));
  const precoEm = (t: number) => {
    let c = vs[0].c;
    for (const v of vs) if (v.t * 1000 <= t) c = v.c;
    return c;
  };
  const unidade = (P: number) => {
    const s = Math.sqrt(clamp(P));
    return ((1 / s - 1 / b) * P + (s - a)) * usdCot;
  };
  // liquidez: pelo valor medido na âncora (serve até para pool já encerrada); sem foto, pelas quantidades de agora
  const L =
    ancora.valor && ancora.valor > 0 ? ancora.valor / unidade(precoEm(ancora.em))
    : p.status === "fechada" ? NaN
    : p.agora <= p.min ? B.qtd / (1 / a - 1 / b)
    : p.agora >= p.max ? Q.qtd / (b - a)
    : Q.qtd > 0 ? Q.qtd / (sAgora - a)
    : B.qtd / (1 / sAgora - 1 / b);
  if (!Number.isFinite(L) || L <= 0) return [zero];
  const valor = (P: number) => L * unidade(P);

  // taxas: pesos por hora = volume × (preço na faixa)
  const horas = vs.filter((v) => v.t * 1000 >= m - HORA && v.t * 1000 < ancora.em);
  const peso = horas.map((v) => (v.c >= p.min && v.c <= p.max ? v.vol : 0));
  const total = peso.reduce((x, y) => x + y, 0);
  const taxasAte = (t: number) => {
    if (total <= 0) return ancora.taxas * Math.min(1, Math.max(0, (t - m) / (ancora.em - m)));
    let s = 0;
    horas.forEach((v, i) => {
      if ((v.t * 1000 + HORA) <= t) s += peso[i];
      else if (v.t * 1000 < t) s += peso[i] * ((t - v.t * 1000) / HORA);
    });
    return (ancora.taxas * s) / total;
  };
  // gás exato: o que foi pago depois de t sai da conta
  const gastos = p.fluxos.filter((c) => c.type === "gas-costs").map((c) => ({ em: c.timestamp * 1000, v: -n(c.amount_usd) }));
  const gasAte = (t: number) => Math.max(0, ancora.gas - gastos.filter((g) => g.em > t && g.em <= ancora.em).reduce((x, g) => x + g.v, 0));

  const vAncora = valor(precoEm(ancora.em));
  const fotos: FotoEstimada[] = [zero];
  for (let meiaNoite = diaSeguinte(inicioDoDia(m)); meiaNoite < ancora.em; meiaNoite = diaSeguinte(meiaNoite)) {
    const t = meiaNoite - 1;
    const taxas = taxasAte(t), gas = gasAte(t);
    const resultado = ancora.resultado + (valor(precoEm(t)) - vAncora) + (taxas - ancora.taxas) - (gas - ancora.gas);
    fotos.push({ em: t, taxas, resultado, gas, estimada: true });
  }
  return fotos;
}

/** Ganhos por dia desde `desde`, com os dias antes da primeira medição estimados. */
export async function ganhosComEstimativa(posicoes: Posicao[], desde: number) {
  // pelo histórico: todas as posições, visíveis, ocultas e encerradas (ocultar é só para as telas de pools)
  const vis = posicoes;
  const primeiras = primeirasFotos(vis.map((p) => p.chave));
  const agora = Date.now();
  const est = new Map<string, FotoEstimada[]>();
  await Promise.all(
    vis.map(async (p) => {
      if (!p.montadaEm) return;
      const f = primeiras.get(p.chave);
      const ancora = f ?? { em: agora, taxas: p.taxasTotais, resultado: p.resultado, gas: p.gas };
      // posição mais antiga que o histórico de 30 dias do Revert: não dá para reconstruir
      if (agora - p.montadaEm * 1000 > 29 * DIA) return;
      let vs: Vela[] | null = null;
      try {
        vs = await velas(p, 720);
      } catch {
        vs = null;
      }
      est.set(p.chave, estimar(p, ancora, vs));
    }),
  );
  const dias = ganhosPorDia(poolsParaGanhos(vis), desde, est);
  // taxas sacadas em cada dia (coletas da carteira), valendo pelo preço de hoje das moedas
  for (const p of vis) {
    for (const c of p.fluxos) {
      if (!COLETAS.has(c.type)) continue;
      const em = c.timestamp * 1000;
      const d = dias.find((x) => em >= x.inicio && em < diaSeguinte(x.inicio));
      if (!d) continue;
      const v = Math.abs(n(c.amount0)) * p.precos.p0 + Math.abs(n(c.amount1)) * p.precos.p1;
      d.sacado += v;
      const g = d.pools.find((x) => x.chave === p.chave);
      if (g) g.sacado += v;
    }
  }
  return dias;
}

const COLETAS = new Set(["claimed-fees", "collects", "fee-collects", "fees-collected"]);

/** Taxas geradas que ainda estão nas pools, esperando o saque (agora). */
export const aSacarAgora = (posicoes: Posicao[]) => posicoes.filter((p) => p.status !== "fechada").reduce((a, p) => a + p.aguardando, 0);

/** Meia-noite do dia 1 deste mês, no fuso de Ajustes. */
export const inicioDoMes = (t = Date.now()) => inicioDoMesEm(t, fusoAtual());

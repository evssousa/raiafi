// "Boas oportunidades agora": olha as melhores pools da semana a fundo e diz, em palavras simples,
// se valem a pena, qual o risco e quanto daria para perder. Só leitura: nada aqui assina ou move dinheiro.
//
// Para cada candidata:
//   1. velas de hora em hora dos últimos 30 dias (preço, volume, liquidez, preço em dólar de cada moeda);
//   2. quanto o preço costuma andar (oscilação) e o pior tombo do mês;
//   3. em quantos dias a pool pagou taxa de verdade;
//   4. teste no passado (simulate_position_range do Revert): US$ 1.000 montados há 30 dias numa faixa
//      em volta do preço daquele dia, sem mexer depois. Duas larguras; fica a que terminou com mais dólar.
//      E o mesmo para os últimos 7 dias, para ver se continua rendendo agora.
// Regras do veredito em docs/fase-1.md ("Boas oportunidades").
import { lerAjustes } from "./config.server";
import { comCache } from "./db.server";
import type { Rede } from "./redes";
import { avaliar, descobrir, DEXS_DESCOBRIR, ESTAVEIS, historicoBruto, n, poolSa, velas, type PoolNota } from "./revert/dados.server";
import { chamar } from "./revert/cliente.server";

const estavel = (s: string) => ESTAVEIS.has(s.toUpperCase());
export const LN_TICK = Math.log(1.0001);
const TESTE_USD = 1000;

type Simulacao = {
  available?: boolean;
  range?: { tick_lower: number; tick_upper: number };
  final_state?: { position_value_usd: string; hodl_value_usd: string; total_value_with_fees_usd: string };
  performance?: { fees_usd: string; time_in_range_pct: string; impermanent_loss_usd: string; net_pnl_vs_hodl_usd: string };
};
type EstadoPool = { tick_spacing: number; current_tick: number; current_price?: string; tokens?: { address: string; symbol: string }[] };

/** O mínimo para simular uma pool: rede, protocolo e endereço (ou id da pool, no v4). */
export type PoolRef = { rede: string; protocolo: string; endereco: string; feeTier?: number };

/** Estado da pool no Revert (tick atual, espaço entre ticks, moedas). Guardado 1 dia. */
export async function estadoDaPool(q: PoolRef) {
  const r = await comCache(`disc:estado:${q.rede}:${q.endereco}`, 86400, () =>
    chamar<EstadoPool>("get_pool_state", { network: q.rede, protocol: q.protocolo, pool_address: q.endereco }),
  );
  return r.dados;
}

/** Espaço entre ticks dos níveis de taxa padrão da Uniswap v3; v4 e casos fora do padrão perguntam ao Revert. */
const ESPACO_V3: Record<number, number> = { 100: 1, 500: 10, 3000: 60, 10000: 200 };

export async function espacoDeTick(q: PoolRef) {
  if (q.protocolo === "uniswapv3" && q.feeTier && ESPACO_V3[q.feeTier]) return ESPACO_V3[q.feeTier];
  return n((await estadoDaPool(q)).tick_spacing) || 60;
}

/** Larguras de faixa que o RaiaFi sugere (± em volta do preço). */
const LARGURAS = [0.5, 1, 2, 3, 5, 8, 10, 15, 20, 30, 50];
const largura = (alvo: number) => LARGURAS.find((l) => l >= alvo) ?? 50;

/** Ticks de uma faixa ±larguraPct em volta de um tick, presos ao espaço da pool. */
export function ticksDaFaixa(tickCentro: number, espaco: number, larguraPct: number) {
  const d = Math.round(Math.log(1 + larguraPct / 100) / LN_TICK);
  const baixo = Math.floor((tickCentro - d) / espaco) * espaco;
  return { baixo, alto: Math.max(baixo + espaco, Math.ceil((tickCentro + d) / espaco) * espaco) };
}

export async function simular(q: PoolRef, tickCentro: number, espaco: number, larguraPct: number, horas: number) {
  const { baixo, alto } = ticksDaFaixa(tickCentro, espaco, larguraPct);
  return simularTicks(q, baixo, alto, horas, larguraPct);
}

/** Backtest do Revert de uma faixa exata (ticks), nas últimas `horas`. Resultado para cada US$ 1.000. */
export async function simularTicks(q: PoolRef, baixo: number, alto: number, horas: number, larguraPct = 0) {
  const r = await comCache(`disc:sim:${q.rede}:${q.endereco}:${baixo}:${alto}:${horas}`, 3600, () =>
    chamar<Simulacao>("simulate_position_range", { network: q.rede, protocol: q.protocolo, pool_address: q.endereco, tick_lower: baixo, tick_upper: alto, investment_usd: TESTE_USD, hours: horas }),
  );
  const s = r.dados;
  if (s.available === false || !s.final_state || !s.performance) return null;
  const total = n(s.final_state.total_value_with_fees_usd);
  const naPool = n(s.final_state.position_value_usd);
  const guardar = n(s.final_state.hodl_value_usd);
  return {
    largura: larguraPct,
    horas,
    resultado: total - TESTE_USD, // o que sobrou em dólar no fim, contra os US$ 1.000 do começo
    taxas: n(s.performance.fees_usd),
    moedas: naPool - TESTE_USD, // subida e descida das moedas (já com a perda por estar na pool)
    naFaixa: n(s.performance.time_in_range_pct),
    contraGuardar: total - guardar, // a pool contra só guardar as mesmas moedas: mede a pool, não o mercado
    mercado: guardar - TESTE_USD, // quanto as moedas subiram ou caíram, mesmo fora da pool
  };
}

/** Valor de uma posição de faixa ±l% montada com V dólares, depois que o preço anda `mov` (−0,3 = cai 30%). */
export function valorDepois(V: number, lPct: number, mov: number) {
  const P0 = 1, k = 1 + lPct / 100;
  const pa = P0 / k, pb = P0 * k;
  const x = (P: number, L: number) => L * (1 / Math.sqrt(Math.min(Math.max(P, pa), pb)) - 1 / Math.sqrt(pb));
  const y = (P: number, L: number) => L * (Math.sqrt(Math.min(Math.max(P, pa), pb)) - Math.sqrt(pa));
  const L = V / (x(P0, 1) * P0 + y(P0, 1));
  const P1 = P0 * (1 + mov);
  return x(P1, L) * P1 + y(P1, L);
}

export type Motivo = { tom: "up" | "warn" | "down"; texto: string };
export type Veredito = "Boa oportunidade" | "Cuidado" | "Evite";
export type Oportunidade = Awaited<ReturnType<typeof analisar>>;

function pior(serie: number[]) {
  // maior queda de um topo até um fundo depois dele, em %
  let topo = 0, q = 0;
  for (const v of serie) {
    if (v > topo) topo = v;
    else if (topo > 0) q = Math.max(q, (topo - v) / topo);
  }
  return q * 100;
}

const usd = (v: number, casas = 0) => `US$ ${Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas })}`;
const pct = (v: number, casas = 0) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: casas })}%`;
/** Dinheiro dentro dos textos vai como marcador (valor para cada US$ 1.000): a tela converte para o valor que a pessoa digitou. */
const S = (v: number) => `⟦s${v.toFixed(4)}⟧`; // com sinal: +US$ 12
const U = (v: number) => `⟦u${v.toFixed(4)}⟧`; // sem sinal: US$ 1.012
const sinal = (v: number, casas = 0) => (Math.abs(v) < 0.5 * 10 ** -casas ? usd(0, casas) : `${v >= 0 ? "+" : "−"}${usd(v, casas)}`);

export const PRAZOS = [7, 14, 30] as const;
export type Prazo = (typeof PRAZOS)[number];

export async function analisar(q: PoolNota, prazo: Prazo = 30) {
  const h = await historicoBruto(q.rede, q.protocolo, q.endereco, 720);
  const v = (h.dados.periods ?? []).filter((k) => typeof k.tick === "number");
  if (v.length < 24 * 10) return null; // menos de 10 dias de história: não dá para julgar
  const espaco = await espacoDeTick(q);

  // moeda que varia (base) e moeda de cotação, pela ordem oficial da pool (token0 tem o endereço menor)
  const s0 = q.token0, s1 = q.token1;
  const baseEh0 = !(estavel(s0) && !estavel(s1));
  const base = baseEh0 ? s0 : s1, cot = baseEh0 ? s1 : s0;
  const precoBase = v.map((k) => n(baseEh0 ? k.token0_price_usd : k.token1_price_usd));
  const precoCot = v.map((k) => n(baseEh0 ? k.token1_price_usd : k.token0_price_usd));

  // oscilação: desvio das variações de hora em hora do preço da pool, levado para 1 dia
  const r = v.slice(1).map((k, i) => ((k.tick as number) - (v[i].tick as number)) * LN_TICK);
  const media = r.reduce((a, b) => a + b, 0) / r.length;
  const osciDia = Math.sqrt(r.reduce((a, b) => a + (b - media) ** 2, 0) / r.length) * Math.sqrt(24) * 100;
  const osciMes = osciDia * Math.sqrt(30);

  const mudou = (s: number[]) => (s[0] > 0 && s[s.length - 1] > 0 ? (s[s.length - 1] / s[0] - 1) * 100 : 0);
  const mudouBase = mudou(precoBase), mudouCot = mudou(precoCot);
  const tomboBase = pior(precoBase), tomboCot = estavel(cot) ? 0 : pior(precoCot);
  const tombo = Math.max(tomboBase, tomboCot);
  const quemCaiu = tomboCot > tomboBase ? cot : base;

  // taxas por dia (volume do dia × nível de taxa), 30 blocos de 24 h a partir do fim
  const taxaNivel = q.feeTier / 1e6;
  const dias: number[] = [];
  for (let fim = v.length; fim - 24 >= 0; fim -= 24) dias.unshift(v.slice(fim - 24, fim).reduce((a, k) => a + n(k.volume_usd), 0) * taxaNivel);
  const mediaDia = dias.reduce((a, b) => a + b, 0) / Math.max(1, dias.length);
  const diasBons = dias.filter((d) => d >= mediaDia * 0.25).length;
  const ult7 = dias.slice(-7).reduce((a, b) => a + b, 0) / Math.max(1, Math.min(7, dias.length));
  const antes = dias.slice(0, -7);
  const antesMedia = antes.length ? antes.reduce((a, b) => a + b, 0) / antes.length : ult7;
  const tendencia = antesMedia > 0 ? (ult7 / antesMedia - 1) * 100 : 0;

  const liq0 = n(v[0].reserves_usd), liq1 = n(v[v.length - 1].reserves_usd);
  const mudouLiq = liq0 > 0 && liq1 > 0 ? (liq1 / liq0 - 1) * 100 : 0;

  // teste no passado: faixa que cobre uma semana normal de movimento, e uma com o dobro da folga
  const l1 = largura(Math.max(0.5, osciDia * Math.sqrt(7)));
  const l2 = largura(l1 * 2);
  const ini30 = v[0].tick as number;
  const ini7 = v[Math.max(0, v.length - 168)].tick as number;
  const [a, b] = await Promise.all([simular(q, ini30, espaco, l1, v.length), l2 !== l1 ? simular(q, ini30, espaco, l2, v.length) : Promise.resolve(null)]);
  const opcoes = [a, b].filter((s): s is NonNullable<typeof s> => !!s);
  if (!opcoes.length) return null;
  // fica a que terminou com mais dólar; empate técnico (menos de US$ 5) vai para a mais larga, que é mais tranquila
  const mes = opcoes.reduce((m, s) => (s.resultado > m.resultado + 5 || (Math.abs(s.resultado - m.resultado) <= 5 && s.largura > m.largura) ? s : m));
  const semana = await simular(q, ini7, espaco, mes.largura, Math.min(168, v.length));
  // o prazo escolhido no simulador da tela (o veredito continua olhando o mês e a semana)
  const periodo = prazo === 30 ? mes : prazo === 7 ? semana : await simular(q, v[Math.max(0, v.length - prazo * 24)].tick as number, espaco, mes.largura, Math.min(prazo * 24, v.length));

  /* ---------- risco ---------- */
  const doisDolares = estavel(s0) && estavel(s1), umDolar = estavel(s0) || estavel(s1);
  let pontos = doisDolares ? 0 : umDolar ? 1 : 2;
  pontos += osciMes < 5 ? 0 : osciMes < 20 ? 1 : 2;
  if (tombo >= 30) pontos++;
  if (q.tvl < 250_000) pontos++;
  if (q.idade < 90) pontos++;
  if (q.protocolo === "uniswapv4") pontos++;
  const risco: "Baixo" | "Médio" | "Alto" = pontos <= 1 ? "Baixo" : pontos <= 3 ? "Médio" : "Alto";

  /* ---------- veredito ---------- */
  const r30 = (mes.resultado / TESTE_USD) * 100;
  const r7 = semana ? (semana.resultado / TESTE_USD) * 100 : null;
  // Duas perguntas separadas: a pool paga mais do que só guardar as moedas? e o dólar no fim fechou no azul?
  const contra30 = (mes.contraGuardar / TESTE_USD) * 100;
  const rendeAno = (mes.taxas / TESTE_USD) * 100 * (365 / (mes.horas / 24));
  const aindaCaindo = r30 < -5 && (r7 === null || r7 < 0);
  const evite = contra30 < -3 || aindaCaindo || tombo >= 50 || mudouLiq <= -60 || diasBons < dias.length * 0.65;
  const boa = !evite && r30 > 0 && contra30 > 0 && rendeAno >= 5 && (r7 === null || r7 >= 0) && mes.naFaixa >= 60 && diasBons >= dias.length - 3 && tombo < 30 && q.protocolo !== "uniswapv4";
  const veredito: Veredito = evite ? "Evite" : boa ? "Boa oportunidade" : "Cuidado";

  /* ---------- motivos, em palavras simples ---------- */
  const motivos: Motivo[] = [];
  motivos.push(
    diasBons >= dias.length - 1
      ? { tom: "up", texto: `Pagou taxa praticamente todo dia: ${diasBons} de ${dias.length} dias com movimento bom.` }
      : diasBons >= dias.length * 0.65
        ? { tom: "warn", texto: `Teve dias fracos: só ${diasBons} de ${dias.length} dias com movimento bom.` }
        : { tom: "down", texto: `Movimento irregular: só ${diasBons} de ${dias.length} dias pagaram taxa de verdade.` },
  );
  motivos.push({
    tom: mes.resultado > 0 ? "up" : mes.resultado > -50 ? "warn" : "down",
    texto: `Teste no último mês: ${U(TESTE_USD)} numa faixa de ±${pct(mes.largura, 1)} terminariam com ${U(TESTE_USD + mes.resultado)} (${S(mes.taxas)} de taxas, ${S(mes.moedas)} pela variação das moedas). Ficou na faixa ${pct(mes.naFaixa)} do tempo.`,
  });
  if (!doisDolares)
    motivos.push(
      mes.contraGuardar >= 0
        ? { tom: "up", texto: `Ganho da pool no mês: ${S(mes.contraGuardar)}. As taxas cobriram a perda com a mudança de preço.` }
        : { tom: contra30 < -3 ? "down" : "warn", texto: `Ganho da pool no mês: ${S(mes.contraGuardar)}. As taxas não cobriram a perda com a mudança de preço.` },
    );
  if (!doisDolares && mes.mercado < -50 && mes.contraGuardar >= 0)
    motivos.push(
      mes.resultado >= 0
        ? { tom: "warn", texto: `As moedas caíram no mês (${S(mes.mercado)} mesmo fora da pool), e as taxas compensaram. Se a queda for maior, não compensam.` }
        : { tom: "warn", texto: `O prejuízo do teste veio da queda das moedas (${S(mes.mercado)} mesmo fora da pool), não da pool. Se a queda continuar, as taxas não cobrem.` },
    );
  if (rendeAno < 5) motivos.push({ tom: "warn", texto: `Rende pouco: as taxas do teste dão cerca de ${pct(rendeAno, 1)} ao ano.` });
  if (semana)
    motivos.push({
      tom: semana.resultado >= 0 ? "up" : "warn",
      texto: `Na última semana, a mesma faixa daria ${S(semana.resultado)} em ${U(TESTE_USD)}${semana.naFaixa < 60 ? `, mas ficou só ${pct(semana.naFaixa)} do tempo na faixa` : ""}.`,
    });
  if (doisDolares) motivos.push({ tom: "up", texto: "As duas moedas são dólar: o preço quase não muda, a perda por variação é mínima." });
  else if (Math.abs(mudouBase) >= 3)
    motivos.push({
      tom: mudouBase >= 0 ? "up" : mudouBase > -20 ? "warn" : "down",
      texto: `${base} ${mudouBase >= 0 ? "subiu" : "caiu"} ${pct(Math.abs(mudouBase))} em 30 dias${tomboBase >= 15 ? ` (o pior tombo no caminho foi de ${pct(tomboBase)})` : ""}.`,
    });
  if (!umDolar) motivos.push({ tom: "warn", texto: `Nenhuma das duas moedas é dólar: ${base} e ${cot} podem cair juntas.${!estavel(cot) && Math.abs(mudouCot) >= 3 ? ` ${cot} ${mudouCot >= 0 ? "subiu" : "caiu"} ${pct(Math.abs(mudouCot))} no mês.` : ""}` });
  if (Math.abs(tendencia) >= 25)
    motivos.push(tendencia > 0 ? { tom: "up", texto: `As taxas desta semana estão ${pct(tendencia)} acima da média das semanas anteriores.` } : { tom: "warn", texto: `As taxas desta semana estão ${pct(-tendencia)} abaixo da média das semanas anteriores.` });
  if (mudouLiq <= -40) motivos.push({ tom: "down", texto: `A liquidez da pool caiu ${pct(-mudouLiq)} no mês: tem gente saindo.` });
  const aj = lerAjustes();
  if (q.tvl < 250_000) motivos.push({ tom: "warn", texto: "Pool pequena: compras e vendas grandes mexem mais no preço." });
  else if (q.tvl < aj.liqMinima) motivos.push({ tom: "warn", texto: `Liquidez abaixo do mínimo que você pôs em Ajustes (${usd(aj.liqMinima)}).` });
  if (q.idade < 90) motivos.push({ tom: "warn", texto: `Pool nova (${Math.round(q.idade)} dias): pouco histórico para confiar.` });
  if (q.protocolo === "uniswapv4") motivos.push({ tom: "warn", texto: "Uniswap v4: a pool pode ter código extra (hook) que o RaiaFi ainda não confere." });

  /* ---------- quanto colocar e o que pode dar errado ---------- */
  const limite = (aj.capitalMax * aj.porPoolPct) / 100;
  const sugerido = risco === "Alto" ? limite / 2 : limite;
  const queda = Math.min(90, Math.max(tombo, osciMes, doisDolares ? 1 : 10));
  // a perda é proporcional ao valor: guardamos a fração e a tela multiplica pelo valor digitado
  const perdeFracao = 1 - valorDepois(1, mes.largura, -queda / 100);

  // o motivo que mais pesou no veredito, para a lista curta de Descobrir
  // (a causa de verdade do veredito; a frase longa do teste fica só na página da pool)
  const curtos = motivos.filter((m) => !m.texto.startsWith("Teste no último mês"));
  const principal: Motivo | undefined =
    veredito === "Evite"
      ? aindaCaindo
        ? { tom: "down", texto: `O preço ainda está caindo: o teste do mês fechou em ${pct(r30, 1)} e a última semana também no vermelho.` }
        : contra30 < -3
          ? { tom: "down", texto: `As taxas não cobriram a perda com a mudança de preço: Ganho da pool de ${S(mes.contraGuardar)} no mês.` }
          : tombo >= 50
            ? { tom: "down", texto: `${quemCaiu} chegou a cair ${pct(tombo)} no último mês.` }
            : mudouLiq <= -60
              ? { tom: "down", texto: `A liquidez da pool caiu ${pct(-mudouLiq)} no mês: tem gente saindo.` }
              : { tom: "down", texto: `Movimento irregular: só ${diasBons} de ${dias.length} dias pagaram taxa de verdade.` }
      : veredito === "Cuidado"
        ? curtos.find((m) => m.tom === "down") ?? curtos.find((m) => m.tom === "warn")
        : { tom: "up", texto: `Pagou taxa quase todo dia e o teste do mês fechou em ${S(mes.resultado)}, ${pct(mes.naFaixa)} do tempo na faixa.` };
  return {
    q,
    base, cot,
    principal,
    veredito, risco,
    larguraPct: mes.largura,
    mes: { ...mes, pct: r30 },
    semana: semana ? { ...semana, pct: r7 as number } : null,
    osciDia, tombo, quemCaiu, diasBons, diasTotal: dias.length, tendencia, mudouLiq,
    motivos,
    sugerido, limite,
    piorCaso: { queda, moeda: doisDolares ? "o par" : quemCaiu, perdeFracao },
    periodo: periodo ? { ...periodo, dias: Math.round(periodo.horas / 24) } : null,
  };
}

/** Pisos de segurança das candidatas, valham os Ajustes que valerem: abaixo disso nem entra na análise. */
export const PISO_LIQ = 100_000, PISO_IDADE = 30;

/** Todas as pools Uniswap das redes pedidas, já com nota. A busca usa o piso mais baixo entre Ajustes e o de segurança. */
export async function poolsUniswap(redes: Rede[], moedas: Set<string>, liqMinima: number, idadeMinima: number) {
  const liq = Math.min(liqMinima, PISO_LIQ), idade = Math.min(idadeMinima, PISO_IDADE);
  const pares = redes.flatMap((rede) => DEXS_DESCOBRIR.map((dex) => ({ rede, dex })));
  const lidas = await Promise.allSettled(pares.map(({ rede, dex }) => descobrir(rede, dex, liq, idade)));
  const falhas = [...new Set(pares.filter((_, i) => lidas[i].status === "rejected").map((p) => p.rede))];
  const todas = lidas.flatMap((l) => (l.status === "fulfilled" ? l.value.dados : [])).filter(poolSa).map((q) => avaliar(q, moedas));
  return { todas, falhas };
}

/** Escolhe até 7 candidatas (as de maior nota, no máximo 3 por rede, e a melhor "dólar com dólar") e analisa cada uma. */
export async function oportunidades(pools: PoolNota[], prazo: Prazo = 30) {
  const ordem = [...pools].sort((a, b) => b.nota - a.nota);
  const escolhidas: PoolNota[] = [];
  const porRede = new Map<Rede, number>();
  for (const q of ordem) {
    if (escolhidas.length >= 6) break;
    if ((porRede.get(q.rede) ?? 0) >= 3) continue;
    escolhidas.push(q);
    porRede.set(q.rede, (porRede.get(q.rede) ?? 0) + 1);
  }
  const dolar = ordem.find((q) => q.risco === "Conservadora");
  if (dolar && !escolhidas.includes(dolar)) escolhidas.push(dolar);

  // de 3 em 3 para não sobrecarregar o Revert
  const prontas: NonNullable<Oportunidade>[] = [];
  const falhas: string[] = [];
  for (let i = 0; i < escolhidas.length; i += 3) {
    const lote = escolhidas.slice(i, i + 3);
    const r = await Promise.allSettled(lote.map((q) => analisar(q, prazo)));
    r.forEach((x, j) => {
      if (x.status === "fulfilled" && x.value) prontas.push(x.value);
      else {
        falhas.push(lote[j].par.join("/"));
        if (x.status === "rejected") console.error("RaiaFi: análise de oportunidade falhou", lote[j].endereco, x.reason);
      }
    });
  }
  const peso: Record<Veredito, number> = { "Boa oportunidade": 0, Cuidado: 1, Evite: 2 };
  const pesoRisco = { Baixo: 0, Médio: 1, Alto: 2 };
  prontas.sort((a, b) => peso[a.veredito] - peso[b.veredito] || pesoRisco[a.risco] - pesoRisco[b.risco] || b.mes.resultado - a.mes.resultado);
  return { lista: prontas, falhas, analisadas: escolhidas.length };
}

/** Uma pool de Descobrir pelo endereço (das redes e DEXs que o RaiaFi acompanha), já com nota. */
export async function poolDeDescobrir(rede: Rede, protocolo: string, endereco: string) {
  const aj = lerAjustes();
  const { todas } = await poolsUniswap([rede], new Set(aj.moedas), aj.liqMinima, aj.idadeMinimaDias);
  return todas.find((q) => q.protocolo === protocolo && q.endereco.toLowerCase() === endereco.toLowerCase()) ?? null;
}

/** Velas de 1 h do último mês, com o preço da moeda que varia na moeda de cotação (como no par mostrado). */
export async function graficoDaPool(q: PoolNota) {
  const h = await historicoBruto(q.rede, q.protocolo, q.endereco, 720);
  const v = h.dados.periods ?? [];
  if (!v.length) return null;
  const baseEh0 = !(estavel(q.token0) && !estavel(q.token1));
  const ult = v[v.length - 1];
  const pb = n(baseEh0 ? ult.token0_price_usd : ult.token1_price_usd), pc = n(baseEh0 ? ult.token1_price_usd : ult.token0_price_usd);
  const agoraUsd = pc > 0 ? pb / pc : 0;
  const g = (await velas({ rede: q.rede, protocolo: q.protocolo, pool: q.endereco, agora: agoraUsd, temHistorico: true }, 720)) ?? [];
  if (!g.length) return null;
  return { velas: g.map(({ t, o, c, h, l }) => ({ t, o, c, h, l })), agora: g[g.length - 1].c };
}

// Ganho de cada dia: o Revert só dá números acumulados (desde a montagem), então o RaiaFi tira uma foto
// a cada leitura e o ganho do dia é a diferença entre a última foto do dia e a última do dia anterior.
// Taxas do dia = diferença das taxas geradas. Moedas = o resto do resultado (subida e descida dos preços).
import { fusoAtual } from "./config.server";
import { banco } from "./db.server";
import { chaveDiaEm, inicioDoDiaEm, proximoDia } from "./fuso";
import type { Posicao } from "./revert/dados.server";

const DEZ_MIN = 10 * 60 * 1000;
const DIA = 24 * 3600 * 1000;

export type Foto = { chave: string; em: number; valor: number; taxas: number; resultado: number; gas: number; investido: number };

export function registrarFotos(posicoes: Posicao[]) {
  const d = banco();
  const agora = Date.now();
  const ultima = d.prepare("SELECT MAX(em) AS em FROM fotos WHERE chave = ?");
  const inserir = d.prepare("INSERT OR IGNORE INTO fotos (chave, em, valor, taxas, resultado, gas, investido) VALUES (?, ?, ?, ?, ?, ?, ?)");
  for (const p of posicoes) {
    const u = (ultima.get(p.chave) as { em: number | null }).em;
    // encerrada não muda mais: uma foto por dia basta para fechar a conta do dia em que saiu
    const intervalo = p.status === "fechada" ? DIA : DEZ_MIN;
    if (u && agora - u < intervalo) continue;
    inserir.run(p.chave, agora, p.valor, p.taxasTotais, p.resultado, p.gas, p.investido);
  }
}

/** Início do dia: meia-noite no fuso de Ajustes (padrão Brasília), não no fuso do computador. */
export const inicioDoDia = (t: number) => inicioDoDiaEm(t, fusoAtual());
export const diaSeguinte = (inicio: number) => proximoDia(inicio, fusoAtual());
const chaveDia = (t: number) => chaveDiaEm(t, fusoAtual());

export type GanhoPool = { chave: string; par: string; url: string; taxas: number; moedas: number; gas: number; total: number; sacado: number; nova: boolean; estimado: boolean; encerrada: boolean };
export type GanhoDia = {
  dia: string; // AAAA-MM-DD
  inicio: number;
  taxas: number;
  moedas: number;
  gas: number;
  total: number;
  /** taxas sacadas (coletadas) neste dia, pelo preço de hoje; podem ser de taxas geradas em dias anteriores */
  sacado: number;
  /** a medição começou no meio do dia (hora da primeira foto) */
  desde: number | null;
  /** o dia soma mais de um dia (o RaiaFi ficou fechado) */
  diasJuntos: number;
  /** parte do dia veio de estimativa (antes de o RaiaFi começar a medir) */
  estimado: boolean;
  pools: GanhoPool[];
};

export type PoolInfo = { chave: string; par: string; url: string; montadaEm: number; encerrada: boolean };
/** Foto calculada (não medida): usada para os dias antes de o RaiaFi começar a medir. */
export type FotoEstimada = Pick<Foto, "em" | "taxas" | "resultado" | "gas"> & { estimada: boolean };

/** Primeira foto medida de cada pool (o que vem antes disso precisa ser estimado). */
export function primeirasFotos(chaves: string[]): Map<string, Foto> {
  const st = banco().prepare("SELECT * FROM fotos WHERE chave = ? ORDER BY em LIMIT 1");
  const m = new Map<string, Foto>();
  for (const c of chaves) {
    const f = st.get(c) as Foto | undefined;
    if (f) m.set(c, f);
  }
  return m;
}

/**
 * Ganhos dia a dia, de `desde` (meia-noite) até hoje, das pools informadas (todas as do histórico).
 * `estimadas`: fotos calculadas para antes da primeira foto medida de cada pool.
 */
export function ganhosPorDia(pools: PoolInfo[], desde: number, estimadas: Map<string, FotoEstimada[]> = new Map()): GanhoDia[] {
  if (!pools.length) return [];
  const d = banco();
  const hoje = inicioDoDia(Date.now());
  const janela = inicioDoDia(desde);
  const porChave = new Map<string, FotoEstimada[]>();
  const antes = d.prepare("SELECT * FROM fotos WHERE chave = ? AND em < ? ORDER BY em DESC LIMIT 1");
  const dentro = d.prepare("SELECT * FROM fotos WHERE chave = ? AND em >= ? ORDER BY em");
  for (const p of pools) {
    const reais = [...[antes.get(p.chave, janela) as Foto | undefined].filter((x): x is Foto => !!x), ...(dentro.all(p.chave, janela) as Foto[])].map((f) => ({ ...f, estimada: false }));
    const primeiraReal = reais[0]?.em ?? Infinity;
    const est = (estimadas.get(p.chave) ?? []).filter((f) => f.em < primeiraReal);
    porChave.set(p.chave, [...est, ...reais].sort((a, b) => a.em - b.em));
  }
  const saida: GanhoDia[] = [];
  for (let inicio = janela; inicio <= hoje; inicio = diaSeguinte(inicio)) {
    const fim = diaSeguinte(inicio);
    const dia: GanhoDia = { dia: chaveDia(inicio), inicio, taxas: 0, moedas: 0, gas: 0, total: 0, sacado: 0, desde: null, diasJuntos: 1, estimado: false, pools: [] };
    for (const p of pools) {
      const fs = porChave.get(p.chave) ?? [];
      const doDia = fs.filter((f) => f.em >= inicio && f.em < fim);
      if (!doDia.length) continue;
      const ult = doDia[doDia.length - 1];
      const anterior = [...fs].reverse().find((f) => f.em < inicio);
      let base: Pick<Foto, "taxas" | "resultado" | "gas"> = { taxas: 0, resultado: 0, gas: 0 };
      let nova = false;
      let estimado = ult.estimada;
      if (anterior) {
        const juntos = Math.round((inicioDoDia(ult.em) - inicioDoDia(anterior.em)) / DIA);
        dia.diasJuntos = Math.max(dia.diasJuntos, juntos);
        base = anterior;
        // a foto "zero" da montagem é exata; as outras estimadas não
        if (anterior.estimada && (anterior.taxas !== 0 || anterior.resultado !== 0 || anterior.gas !== 0)) estimado = true;
        if (anterior.estimada && anterior.taxas === 0 && anterior.resultado === 0 && anterior.gas === 0) nova = true;
      } else if (p.montadaEm * 1000 >= inicio) {
        nova = true; // montada neste dia: conta tudo desde a montagem
      } else {
        base = doDia[0]; // o RaiaFi começou a medir no meio do dia
        dia.desde = dia.desde === null ? doDia[0].em : Math.min(dia.desde, doDia[0].em);
      }
      const taxas = ult.taxas - base.taxas, gas = ult.gas - base.gas, total = ult.resultado - base.resultado;
      const g: GanhoPool = { chave: p.chave, par: p.par, url: p.url, taxas, gas, total, moedas: total - taxas + gas, sacado: 0, nova, estimado, encerrada: p.encerrada };
      dia.pools.push(g);
      dia.taxas += g.taxas;
      dia.gas += g.gas;
      dia.total += g.total;
      dia.moedas += g.moedas;
      dia.estimado ||= estimado;
    }
    if (dia.pools.length) {
      dia.pools.sort((a, b) => b.total - a.total);
      saida.push(dia);
    }
  }
  return saida.reverse();
}

/** Monta a lista de pools para `ganhosPorDia` a partir das posições: todas, ocultas e encerradas também. */
export function poolsParaGanhos(posicoes: Posicao[]): PoolInfo[] {
  return posicoes.map((p) => ({ chave: p.chave, par: p.par.join("/"), url: `/pools/${p.rede}/${p.protocolo}/${p.id}`, montadaEm: p.montadaEm, encerrada: p.status === "fechada" }));
}

// Ganho de cada dia: o Revert só dá números acumulados (desde a montagem), então o RaiaFi tira uma foto
// a cada leitura e o ganho do dia é a diferença entre a última foto do dia e a última do dia anterior.
// Taxas do dia = diferença das taxas geradas. Moedas = o resto do resultado (subida e descida dos preços).
import { banco } from "./db.server";
import type { Posicao } from "./revert/dados.server";

const DEZ_MIN = 10 * 60 * 1000;
const DIA = 24 * 3600 * 1000;

type Foto = { chave: string; em: number; valor: number; taxas: number; resultado: number; gas: number; investido: number };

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

/** Início do dia (meia-noite no fuso deste computador). */
export const inicioDoDia = (t: number) => {
  const x = new Date(t);
  return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
};
const chaveDia = (t: number) => {
  const x = new Date(t);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};

export type GanhoPool = { chave: string; par: string; url: string; taxas: number; moedas: number; gas: number; total: number; nova: boolean };
export type GanhoDia = {
  dia: string; // AAAA-MM-DD
  inicio: number;
  taxas: number;
  moedas: number;
  gas: number;
  total: number;
  /** a medição começou no meio do dia (hora da primeira foto) */
  desde: number | null;
  /** o dia soma mais de um dia (o RaiaFi ficou fechado) */
  diasJuntos: number;
  pools: GanhoPool[];
};

type PoolInfo = { chave: string; par: string; url: string; montadaEm: number };

/** Ganhos dia a dia das pools informadas (as ocultas ficam de fora antes de chamar). */
export function ganhosPorDia(pools: PoolInfo[], dias = 30): GanhoDia[] {
  if (!pools.length) return [];
  const d = banco();
  const hoje = inicioDoDia(Date.now());
  const janela = hoje - (dias - 1) * DIA;
  const porChave = new Map<string, Foto[]>();
  const antes = d.prepare("SELECT * FROM fotos WHERE chave = ? AND em < ? ORDER BY em DESC LIMIT 1");
  const dentro = d.prepare("SELECT * FROM fotos WHERE chave = ? AND em >= ? ORDER BY em");
  for (const p of pools) {
    const base = antes.get(p.chave, janela) as Foto | undefined;
    porChave.set(p.chave, [...(base ? [base] : []), ...(dentro.all(p.chave, janela) as Foto[])]);
  }
  const saida: GanhoDia[] = [];
  for (let ini = janela; ini <= hoje; ini += DIA) {
    // horário de verão não existe mais no Brasil, mas recalculamos o início para não acumular erro
    const inicio = inicioDoDia(ini + 3600 * 1000);
    const fim = inicio + DIA;
    const dia: GanhoDia = { dia: chaveDia(inicio), inicio, taxas: 0, moedas: 0, gas: 0, total: 0, desde: null, diasJuntos: 1, pools: [] };
    for (const p of pools) {
      const fs = porChave.get(p.chave) ?? [];
      const doDia = fs.filter((f) => f.em >= inicio && f.em < fim);
      if (!doDia.length) continue;
      const ult = doDia[doDia.length - 1];
      const anterior = [...fs].reverse().find((f) => f.em < inicio);
      let base: Pick<Foto, "taxas" | "resultado" | "gas"> = { taxas: 0, resultado: 0, gas: 0 };
      let nova = false;
      if (anterior) {
        const juntos = Math.round((inicioDoDia(ult.em) - inicioDoDia(anterior.em)) / DIA);
        dia.diasJuntos = Math.max(dia.diasJuntos, juntos);
        base = anterior;
      } else if (p.montadaEm * 1000 >= inicio) {
        nova = true; // montada neste dia: conta tudo desde a montagem
      } else {
        base = doDia[0]; // o RaiaFi começou a medir no meio do dia
        dia.desde = dia.desde === null ? doDia[0].em : Math.min(dia.desde, doDia[0].em);
      }
      const taxas = ult.taxas - base.taxas, gas = ult.gas - base.gas, total = ult.resultado - base.resultado;
      const g: GanhoPool = { chave: p.chave, par: p.par, url: p.url, taxas, gas, total, moedas: total - taxas + gas, nova };
      dia.pools.push(g);
      dia.taxas += g.taxas;
      dia.gas += g.gas;
      dia.total += g.total;
      dia.moedas += g.moedas;
    }
    if (dia.pools.length) {
      dia.pools.sort((a, b) => b.total - a.total);
      saida.push(dia);
    }
  }
  return saida.reverse();
}

/** Monta a lista de pools para `ganhosPorDia` a partir das posições (sem as ocultas). */
export function poolsParaGanhos(posicoes: Posicao[]): PoolInfo[] {
  return posicoes.filter((p) => !p.oculta).map((p) => ({ chave: p.chave, par: p.par.join("/"), url: `/pools/${p.rede}/${p.protocolo}/${p.id}`, montadaEm: p.montadaEm }));
}

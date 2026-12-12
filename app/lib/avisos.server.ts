// Avisos dentro da plataforma (sem Telegram): nascem quando uma situação muda entre uma leitura e outra.
// Também guarda amostras de "dentro/fora da faixa" para o tempo na faixa das pools sem histórico no Revert.
import { banco } from "./db.server";
import { fm, preco } from "./formato";
import type { Posicao } from "./revert/dados.server";

export type Aviso = { id: number; chave: string; tipo: "no" | "warn" | "ok" | "info"; titulo: string; texto: string; url: string; em: number; lido: number };

const SEIS_HORAS = 6 * 3600 * 1000;
const DEZ_MIN = 10 * 60 * 1000;

function trocarEstado(chave: string, valor: string): string | undefined {
  const d = banco();
  const antes = (d.prepare("SELECT valor FROM estados WHERE chave = ?").get(chave) as { valor: string } | undefined)?.valor;
  if (antes !== valor) d.prepare("INSERT INTO estados (chave, valor, em) VALUES (?, ?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor, em = excluded.em").run(chave, valor, Date.now());
  return antes;
}

function avisar(a: Omit<Aviso, "id" | "em" | "lido">) {
  const d = banco();
  // o mesmo aviso para a mesma pool em menos de 6 h é ruído (preço indo e voltando na borda)
  const recente = d.prepare("SELECT 1 FROM avisos WHERE chave = ? AND titulo = ? AND em > ?").get(a.chave, a.titulo, Date.now() - SEIS_HORAS);
  if (recente) return;
  d.prepare("INSERT INTO avisos (chave, tipo, titulo, texto, url, em) VALUES (?, ?, ?, ?, ?, ?)").run(a.chave, a.tipo, a.titulo, a.texto, a.url, Date.now());
}

const urlDe = (p: Pick<Posicao, "rede" | "protocolo" | "id">) => `/pools/${p.rede}/${p.protocolo}/${p.id}`;

/** Chamado a cada leitura nova do Revert (não em leitura velha do cache). */
export function registrarLeitura(posicoes: Posicao[], perdaPosicaoPct: number) {
  const d = banco();
  const agora = Date.now();
  for (const p of posicoes) {
    // amostra para o tempo na faixa (no máximo uma a cada 10 min por pool)
    if (p.status !== "fechada") {
      const ult = d.prepare("SELECT MAX(em) AS em FROM amostras WHERE chave = ?").get(p.chave) as { em: number | null };
      if (!ult.em || agora - ult.em >= DEZ_MIN) d.prepare("INSERT OR IGNORE INTO amostras (chave, em, dentro) VALUES (?, ?, ?)").run(p.chave, agora, p.status === "out" ? 0 : 1);
    }
    const par = p.par.join("/");
    const faixa = `${preco(p.min)} a ${preco(p.max)}`;
    const antes = trocarEstado(`faixa:${p.chave}`, p.status);
    if (!p.oculta && antes !== p.status) {
      if (p.status === "out")
        avisar({ chave: p.chave, tipo: "warn", titulo: `${par} saiu da faixa`, texto: `Preço ${preco(p.agora)}, faixa de ${faixa}. A pool parou de render taxas até o preço voltar ou a faixa ser remontada.`, url: urlDe(p) });
      else if (p.status === "borda")
        avisar({ chave: p.chave, tipo: antes === "out" ? "ok" : "warn", titulo: antes === "out" ? `${par} voltou para a faixa` : `${par} está perto da borda`, texto: `Preço ${preco(p.agora)}, a ${fm(p.distBorda, 2)}% da borda (faixa de ${faixa}).`, url: urlDe(p) });
      else if (p.status === "in" && antes === "out")
        avisar({ chave: p.chave, tipo: "ok", titulo: `${par} voltou para a faixa`, texto: `Preço ${preco(p.agora)}, dentro da faixa de ${faixa}. Voltou a render taxas.`, url: urlDe(p) });
      else if (p.status === "fechada" && antes !== undefined)
        avisar({ chave: p.chave, tipo: "info", titulo: `${par} foi encerrada`, texto: "A posição ficou sem liquidez na pool.", url: urlDe(p) });
    }
    const passou = p.status !== "fechada" && p.resultadoPct <= -perdaPosicaoPct;
    const antesPerda = trocarEstado(`perda:${p.chave}`, passou ? "sim" : "nao");
    if (!p.oculta && passou && antesPerda !== "sim")
      avisar({ chave: p.chave, tipo: "no", titulo: `${par} passou do limite de perda`, texto: `Resultado de ${fm(p.resultadoPct, 2)}%, e o limite por posição é −${fm(perdaPosicaoPct, 0)}% (em Ajustes).`, url: urlDe(p) });
  }
}

/** Limite de perda do total (soma das pools visíveis). */
export function vigiarPerdaTotal(perdaPct: number, limite: number) {
  const passou = perdaPct >= limite;
  const antes = trocarEstado("perda-total", passou ? "sim" : "nao");
  if (passou && antes !== "sim")
    avisar({ chave: "perda-total", tipo: "no", titulo: "O total passou do limite de perda", texto: `A perda do total está em ${fm(perdaPct, 2)}%, e o limite é ${fm(limite, 0)}% (em Ajustes).`, url: "/" });
}

export function listarAvisos(limite = 200): Aviso[] {
  return banco().prepare("SELECT * FROM avisos ORDER BY em DESC LIMIT ?").all(limite) as Aviso[];
}

export function naoLidos(): number {
  return (banco().prepare("SELECT COUNT(*) AS n FROM avisos WHERE lido = 0").get() as { n: number }).n;
}

export function marcarLidos(id?: number) {
  if (id) banco().prepare("UPDATE avisos SET lido = 1 WHERE id = ?").run(id);
  else banco().prepare("UPDATE avisos SET lido = 1 WHERE lido = 0").run();
}

export function apagarAvisosLidos() {
  banco().prepare("DELETE FROM avisos WHERE lido = 1").run();
}

/* ---------------- tempo na faixa ---------------- */

export type TempoFaixa = { pct: number; desde: number; fonte: "velas" | "leituras"; n: number };

/**
 * Parte do tempo com o preço dentro da faixa.
 * Com velas de 1 h do Revert (Uniswap): desde a montagem ou dos últimos 30 dias.
 * Sem velas (PancakeSwap, Robinhood): pelas leituras que o próprio RaiaFi guardou.
 */
export function tempoNaFaixa(
  p: Pick<Posicao, "chave" | "min" | "max" | "montadaEm" | "status">,
  velas: { t: number; c: number; h: number; l: number }[] | null,
): TempoFaixa | null {
  if (p.status === "fechada") return null;
  if (velas?.length) {
    const desde = velas.filter((v) => v.t >= (p.montadaEm || 0));
    if (desde.length >= 6) {
      const dentro = desde.filter((v) => v.c >= p.min && v.c <= p.max).length;
      return { pct: (dentro / desde.length) * 100, desde: desde[0].t * 1000, fonte: "velas", n: desde.length };
    }
  }
  const linhas = banco().prepare("SELECT em, dentro FROM amostras WHERE chave = ? ORDER BY em").all(p.chave) as { em: number; dentro: number }[];
  if (linhas.length < 2) return null;
  return { pct: (linhas.filter((l) => l.dentro).length / linhas.length) * 100, desde: linhas[0].em, fonte: "leituras", n: linhas.length };
}

/* ---------------- sugestão de ocultar ---------------- */

export function naoSugerir(): Set<string> {
  return new Set((banco().prepare("SELECT chave FROM nao_sugerir").all() as { chave: string }[]).map((l) => l.chave));
}

export function marcarNaoSugerir(chaves: string[]) {
  const st = banco().prepare("INSERT OR IGNORE INTO nao_sugerir (chave, em) VALUES (?, ?)");
  for (const c of chaves) st.run(c, Date.now());
}

export function voltarASugerir() {
  banco().prepare("DELETE FROM nao_sugerir").run();
}

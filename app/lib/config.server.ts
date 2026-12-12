// Ajustes do dono e carteiras observadas (só endereço público; nunca chave).
import { banco } from "./db.server";
import { REDES, type Rede } from "./redes";

export type Ajustes = {
  redes: Rede[];
  moedas: string[];
  capitalMax: number;
  porPoolPct: number;
  perdaPosicaoPct: number;
  perdaTotalPct: number;
  slippagePct: number;
  keeperPct: number;
  liqMinima: number;
  idadeMinimaDias: number;
};

export const AJUSTES_PADRAO: Ajustes = {
  redes: ["bnb", "polygon", "robinhood"],
  moedas: ["ETH", "WETH", "BNB", "WBNB", "POL", "WPOL", "USDC", "USDT", "USDG", "BTCB", "WBTC"],
  capitalMax: 15000,
  porPoolPct: 70,
  perdaPosicaoPct: 15,
  perdaTotalPct: 10,
  slippagePct: 0.5,
  keeperPct: 1,
  liqMinima: 500000,
  idadeMinimaDias: 30,
};

export function lerAjustes(): Ajustes {
  const linha = banco().prepare("SELECT valor FROM ajustes WHERE chave = 'ajustes'").get() as { valor: string } | undefined;
  if (!linha) return AJUSTES_PADRAO;
  try {
    return { ...AJUSTES_PADRAO, ...(JSON.parse(linha.valor) as Partial<Ajustes>) };
  } catch {
    return AJUSTES_PADRAO;
  }
}

export function salvarAjustes(a: Ajustes) {
  banco().prepare("INSERT INTO ajustes (chave, valor) VALUES ('ajustes', ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor").run(JSON.stringify(a));
}

/** Converte o formulário de Ajustes, recusando valores fora de faixa. */
export function ajustesDoFormulario(f: FormData): { ok: true; ajustes: Ajustes } | { ok: false; erro: string } {
  const num = (k: string, min: number, max: number): number | string => {
    const bruto = String(f.get(k) ?? "").trim().replace(/\./g, "").replace(",", ".");
    const n = Number(bruto);
    if (!Number.isFinite(n) || n < min || n > max) return `${k}`;
    return n;
  };
  const campos = {
    capitalMax: num("capitalMax", 0, 10_000_000),
    porPoolPct: num("porPoolPct", 1, 100),
    perdaPosicaoPct: num("perdaPosicaoPct", 1, 100),
    perdaTotalPct: num("perdaTotalPct", 1, 100),
    slippagePct: num("slippagePct", 0.01, 5),
    keeperPct: num("keeperPct", 0, 5),
    liqMinima: num("liqMinima", 0, 1_000_000_000),
    idadeMinimaDias: num("idadeMinimaDias", 0, 3650),
  };
  const ruim = Object.entries(campos).find(([, v]) => typeof v === "string");
  if (ruim) return { ok: false, erro: `Valor fora da faixa aceita em "${NOMES_CAMPO[ruim[0]] ?? ruim[0]}".` };
  const redes = f.getAll("redes").map(String).filter((r): r is Rede => r in REDES);
  if (!redes.length) return { ok: false, erro: "Ligue pelo menos uma rede." };
  const moedas = String(f.get("moedas") ?? "")
    .split(/[\s,;]+/)
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^[A-Z0-9.]{1,12}$/.test(s));
  if (!moedas.length) return { ok: false, erro: "A lista de moedas aceitas está vazia." };
  return { ok: true, ajustes: { ...(campos as unknown as Omit<Ajustes, "redes" | "moedas">), redes, moedas: [...new Set(moedas)] } };
}

const NOMES_CAMPO: Record<string, string> = {
  capitalMax: "Capital máximo no RaiaFi",
  porPoolPct: "Capital máximo por pool",
  perdaPosicaoPct: "Perda máxima por posição",
  perdaTotalPct: "Perda máxima total",
  slippagePct: "Slippage máximo",
  keeperPct: "Recompensa máxima do keeper",
  liqMinima: "Liquidez mínima da pool",
  idadeMinimaDias: "Idade mínima da pool",
};

export type Carteira = { endereco: string; apelido: string };

export const ENDERECO = /^0x[0-9a-fA-F]{40}$/;

export function listarCarteiras(): Carteira[] {
  return banco().prepare("SELECT endereco, apelido FROM carteiras ORDER BY criada_em").all() as Carteira[];
}

export function adicionarCarteira(endereco: string, apelido: string) {
  banco()
    .prepare("INSERT INTO carteiras (endereco, apelido, criada_em) VALUES (?, ?, ?) ON CONFLICT(endereco) DO UPDATE SET apelido = excluded.apelido")
    .run(endereco.toLowerCase(), apelido.slice(0, 40), Date.now());
}

export function removerCarteira(endereco: string) {
  banco().prepare("DELETE FROM carteiras WHERE endereco = ?").run(endereco.toLowerCase());
}

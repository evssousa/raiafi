// Números no padrão brasileiro, sempre com centavos em dólar (o dono quer ver o valor exato).
const nf = (d: number) => new Intl.NumberFormat("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
const cache = new Map<number, Intl.NumberFormat>();
export function fm(v: number, d = 2) {
  let f = cache.get(d);
  if (!f) cache.set(d, (f = nf(d)));
  return f.format(v);
}

export const usd = (v: number, d = 2) => `${v < 0 ? "−" : ""}US$ ${fm(Math.abs(v), d)}`;
export const sinal = (v: number, d = 2) => `${v > 0 ? "+" : v < 0 ? "−" : ""}US$ ${fm(Math.abs(v), d)}`;
export const pct = (v: number, d = 2) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${fm(Math.abs(v), d)}%`;
export const classe = (v: number) => (v > 0 ? "up" : v < 0 ? "down" : "");

/** Valores grandes curtos: US$ 1,23 mi / US$ 456,7 mil. */
export function grande(v: number) {
  if (v >= 1e9) return `US$ ${fm(v / 1e9, 2)} bi`;
  if (v >= 1e6) return `US$ ${fm(v / 1e6, 2)} mi`;
  if (v >= 1e3) return `US$ ${fm(v / 1e3, 1)} mil`;
  return `US$ ${fm(v, 0)}`;
}

/** Preço com casas suficientes para não virar zero. */
export function preco(v: number) {
  if (!Number.isFinite(v)) return "—";
  const a = Math.abs(v);
  const d = a >= 1000 ? 2 : a >= 1 ? 4 : a >= 0.01 ? 6 : 8;
  return fm(v, d);
}

export function data(ts: number, comHora = true) {
  const d = new Date(ts * 1000);
  const dia = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
  return comHora ? `${dia} ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : dia;
}

export function duracao(dias: number) {
  const d = Math.floor(dias);
  const h = Math.floor((dias - d) * 24);
  return d > 0 ? `${d} d ${h} h` : `${h} h`;
}

export const curto = (end: string) => `${end.slice(0, 6)}…${end.slice(-4)}`;

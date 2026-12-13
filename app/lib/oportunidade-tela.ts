// Formatação usada nas telas de Descobrir (lista de oportunidades e página de cada pool).
export const usd = (v: number, casas = 0) => `US$ ${Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas })}`;
export const sinal = (v: number) => (Math.abs(v) < 0.5 ? usd(0) : `${v >= 0 ? "+" : "−"}${usd(v)}`);
export const TOM_VEREDITO = { "Boa oportunidade": "up", Cuidado: "warn", Evite: "down" } as const;
export const TOM_RISCO = { Baixo: "up", Médio: "warn", Alto: "down" } as const;
export const ICONE = { up: "✓", warn: "!", down: "✕" } as const;

/** Troca os marcadores de dinheiro do servidor (valor para cada US$ 1.000) pelo valor em dólar escolhido. */
export const emDinheiro = (texto: string, k: number) =>
  texto.replace(/⟦([su])(-?[\d.]+)⟧/g, (_, tipo: string, v: string) => (tipo === "s" ? sinal(Number(v) * k) : usd(Number(v) * k)));

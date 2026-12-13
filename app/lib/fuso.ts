// Onde começa e termina o dia, a semana e o mês, no fuso escolhido em Ajustes (padrão: Brasília).
// Não depende do fuso do computador: o mesmo RaiaFi dá o mesmo "hoje" em qualquer máquina.
// Arquivo sem ".server" porque a tela também formata horas no mesmo fuso.

export const FUSO_PADRAO = "America/Sao_Paulo";

/** Fusos oferecidos em Ajustes (nome que a pessoa vê → nome oficial). */
export const FUSOS: [string, string][] = [
  ["America/Sao_Paulo", "Brasília (São Paulo, Rio, Minas, Sul, Nordeste)"],
  ["America/Manaus", "Amazonas, Rondônia, Roraima, Mato Grosso (−1 h de Brasília)"],
  ["America/Rio_Branco", "Acre (−2 h de Brasília)"],
  ["America/Noronha", "Fernando de Noronha (+1 h de Brasília)"],
  ["Europe/Lisbon", "Portugal (Lisboa)"],
  ["UTC", "UTC (horário universal)"],
];

export const fusoValido = (f: string) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: f });
    return true;
  } catch {
    return false;
  }
};

const formatadores = new Map<string, Intl.DateTimeFormat>();
function partes(t: number, fuso: string) {
  let f = formatadores.get(fuso);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", weekday: "short" });
    formatadores.set(fuso, f);
  }
  const p: Record<string, string> = {};
  for (const x of f.formatToParts(t)) p[x.type] = x.value;
  return { a: Number(p.year), m: Number(p.month), d: Number(p.day), h: Number(p.hour), mi: Number(p.minute), s: Number(p.second), sem: p.weekday };
}

/** Quantos ms o fuso está à frente do UTC naquele instante. */
function deslocamento(t: number, fuso: string) {
  const p = partes(t, fuso);
  return Date.UTC(p.a, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(t / 1000) * 1000;
}

/** Instante da meia-noite de uma data do calendário (ano, mês 1–12, dia) no fuso. */
export function meiaNoite(a: number, m: number, d: number, fuso: string) {
  const utc = Date.UTC(a, m - 1, d);
  const tentativa = utc - deslocamento(utc, fuso);
  return utc - deslocamento(tentativa, fuso);
}

export function inicioDoDiaEm(t: number, fuso: string) {
  const p = partes(t, fuso);
  return meiaNoite(p.a, p.m, p.d, fuso);
}

/** Dia seguinte (sempre meia-noite certa, mesmo em dia de horário de verão). */
export function proximoDia(inicio: number, fuso: string) {
  const p = partes(inicio + 36 * 3600 * 1000, fuso);
  return meiaNoite(p.a, p.m, p.d, fuso);
}

export function chaveDiaEm(t: number, fuso: string) {
  const p = partes(t, fuso);
  return `${p.a}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
}

export function inicioDoMesEm(t: number, fuso: string) {
  const p = partes(t, fuso);
  return meiaNoite(p.a, p.m, 1, fuso);
}

const DIAS_SEMANA = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** Semana começa na segunda-feira. */
export function inicioDaSemanaEm(t: number, fuso: string) {
  const p = partes(t, fuso);
  const volta = Math.max(0, DIAS_SEMANA.indexOf(p.sem));
  const base = Date.UTC(p.a, p.m - 1, p.d) - volta * 86400000;
  const x = new Date(base);
  return meiaNoite(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate(), fuso);
}

/** Hora "14:05" no fuso. */
export const horaEm = (t: number, fuso: string) => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: fuso });

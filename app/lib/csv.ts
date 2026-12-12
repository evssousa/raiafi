// CSV no jeito do Excel brasileiro: ponto e vírgula entre colunas, vírgula nos decimais, UTF-8 com BOM.

/** Número com vírgula decimal, sem separador de milhar (para a planilha somar). */
export const num = (v: number, d = 2) => (Number.isFinite(v) ? v.toFixed(d).replace(".", ",") : "");

/**
 * Texto seguro: entre aspas e sem virar fórmula.
 * Nome de token vem da rede (qualquer um cria um token chamado "=HYPERLINK(...)"), então
 * texto que começa com = + - @ ou tab ganha um apóstrofo na frente.
 */
export function txt(v: string) {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function montarCsv(cabecalho: string[], linhas: string[][]) {
  return "﻿" + [cabecalho.map(txt).join(";"), ...linhas.map((l) => l.join(";"))].join("\r\n") + "\r\n";
}

// Cabeçalhos de segurança de toda página do RaiaFi.
const producao = process.env.NODE_ENV === "production";

/**
 * Política de conteúdo: a página só roda os próprios scripts (com a chave da vez), só fala com o
 * próprio servidor e não pode ser aberta dentro de outro site. No `npm run dev` a política fica
 * desligada, porque o Vite precisa de scripts sem chave para recarregar a tela.
 */
export function aplicarCabecalhos(h: Headers, nonce: string) {
  if (producao)
    h.set(
      "Content-Security-Policy",
      [
        "default-src 'self'",
        `script-src 'self' 'nonce-${nonce}'`,
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data:",
        "font-src 'self' data:",
        "connect-src 'self'",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
        "frame-ancestors 'none'",
      ].join("; "),
    );
  h.set("X-Frame-Options", "DENY");
  h.set("X-Content-Type-Options", "nosniff");
  h.set("Referrer-Policy", "no-referrer");
  h.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()");
  h.set("Cross-Origin-Opener-Policy", "same-origin");
}

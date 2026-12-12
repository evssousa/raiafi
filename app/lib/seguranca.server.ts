// O RaiaFi roda só em 127.0.0.1. Duas travas contra páginas de fora abertas no mesmo navegador:
// 1) Host: recusa nomes que não sejam o próprio computador (protege contra "DNS rebinding").
// 2) Origin: formulários (POST) só valem se vierem do próprio RaiaFi (protege contra CSRF).
const HOSTS = /^(127\.0\.0\.1|localhost)(:\d+)?$/;

export function conferirHost(request: Request) {
  const host = request.headers.get("host") ?? "";
  if (!HOSTS.test(host)) throw new Response("Host não permitido", { status: 403 });
}

export function conferirOrigem(request: Request) {
  conferirHost(request);
  const origem = request.headers.get("origin");
  const host = request.headers.get("host");
  // navegadores sempre mandam Origin em POST; sem ele, só aceitamos se vier do mesmo host via Referer
  const ref = origem ?? (request.headers.get("referer") ? new URL(request.headers.get("referer")!).origin : null);
  if (!ref || new URL(ref).host !== host) throw new Response("Formulário de outra origem recusado", { status: 403 });
}

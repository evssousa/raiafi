import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration, useRouteLoaderData } from "react-router";
import { useContext } from "react";
import type { Route } from "./+types/root";
import { NonceContext } from "./lib/nonce";
import { Shell } from "./components/Shell";
import { naoLidos } from "./lib/avisos.server";
import { listarCarteiras } from "./lib/config.server";
import { conferirHost } from "./lib/seguranca.server";
// fontes servidas pelo próprio RaiaFi: a página não carrega nada de fora
import "@fontsource/geist-sans/400.css";
import "@fontsource/geist-sans/500.css";
import "@fontsource/geist-sans/600.css";
import "@fontsource/geist-sans/700.css";
import "@fontsource/geist-mono/400.css";
import "@fontsource/geist-mono/500.css";
import "@fontsource/geist-mono/600.css";
import "./app.css";

export const links: Route.LinksFunction = () => [
  { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
];

export function loader({ request }: Route.LoaderArgs) {
  conferirHost(request);
  const c = listarCarteiras();
  return { carteira: c[0]?.endereco ?? null, avisos: naoLidos() };
}

export function Layout({ children }: { children: React.ReactNode }) {
  const d = useRouteLoaderData<typeof loader>("root");
  const nonce = useContext(NonceContext);
  return (
    <html lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="#090C0F" />
        <meta name="robots" content="noindex" />
        <Meta />
        <Links />
      </head>
      <body>
        <Shell carteira={d?.carteira ?? null} avisos={d?.avisos ?? 0}>{children}</Shell>
        <ScrollRestoration nonce={nonce || undefined} />
        <Scripts nonce={nonce || undefined} />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const titulo = isRouteErrorResponse(error) ? (error.status === 404 ? "Página não encontrada" : `Erro ${error.status}`) : "Algo deu errado";
  const detalhe = isRouteErrorResponse(error) ? error.statusText || String(error.data ?? "") : error instanceof Error ? error.message : "";
  return (
    <>
      <div className="top"><div><h1>{titulo}</h1></div></div>
      <div className="note w">
        <b>O que aconteceu:</b> {detalhe || "erro sem detalhe"}. Se for o Revert fora do ar, tente de novo em alguns minutos: os dados guardados voltam a aparecer.
      </div>
    </>
  );
}

import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration, useRouteLoaderData } from "react-router";
import type { Route } from "./+types/root";
import { Shell } from "./components/Shell";
import { naoLidos } from "./lib/avisos.server";
import { listarCarteiras } from "./lib/config.server";
import { conferirHost } from "./lib/seguranca.server";
import "./app.css";

export const links: Route.LinksFunction = () => [
  { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
  { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500;600&display=swap" },
];

export function loader({ request }: Route.LoaderArgs) {
  conferirHost(request);
  const c = listarCarteiras();
  return { carteira: c[0]?.endereco ?? null, avisos: naoLidos() };
}

export function Layout({ children }: { children: React.ReactNode }) {
  const d = useRouteLoaderData<typeof loader>("root");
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
        <ScrollRestoration />
        <Scripts />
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

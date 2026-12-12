// Ações pequenas de tela: ocultar/mostrar pool, modo do cartão, guia visto. Voltam para a página de origem.
import { redirect } from "react-router";
import type { Route } from "./+types/acao";
import { definirOculta, salvarPrefs } from "~/lib/config.server";
import { conferirOrigem } from "~/lib/seguranca.server";

export async function action({ request }: Route.ActionArgs) {
  conferirOrigem(request);
  const f = await request.formData();
  const o = String(f.get("o") ?? "");
  if (o === "ocultar" || o === "mostrar") definirOculta(String(f.get("chave") ?? ""), o === "ocultar");
  else if (o === "cartao") salvarPrefs({ cartao: f.get("modo") === "compacto" ? "compacto" : "completo" });
  else if (o === "guia") salvarPrefs({ guiaVisto: f.get("visto") !== "nao" });
  const de = String(f.get("de") ?? "/");
  return redirect(de.startsWith("/") && !de.startsWith("//") ? de : "/");
}

export const loader = () => redirect("/");

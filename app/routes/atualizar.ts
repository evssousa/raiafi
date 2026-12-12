// Botão "Atualizar": descarta o cache do Revert e volta para a página de onde veio.
import { redirect } from "react-router";
import type { Route } from "./+types/atualizar";
import { limparCache } from "~/lib/db.server";
import { conferirOrigem } from "~/lib/seguranca.server";

export async function action({ request }: Route.ActionArgs) {
  conferirOrigem(request);
  const f = await request.formData();
  const de = String(f.get("de") ?? "/");
  limparCache(String(f.get("prefixo") ?? ""));
  // só caminhos internos, nunca um endereço externo
  return redirect(de.startsWith("/") && !de.startsWith("//") ? de : "/");
}

export const loader = () => redirect("/");

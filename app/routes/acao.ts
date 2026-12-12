// Ações pequenas de tela: ocultar/mostrar pools, sugestões, avisos, modo do cartão, guia visto. Voltam para a página de origem.
import { redirect } from "react-router";
import type { Route } from "./+types/acao";
import { marcarLidos, marcarNaoSugerir, apagarAvisosLidos } from "~/lib/avisos.server";
import { CHAVE_POSICAO, definirOculta, salvarPrefs } from "~/lib/config.server";
import { conferirOrigem } from "~/lib/seguranca.server";

export async function action({ request }: Route.ActionArgs) {
  conferirOrigem(request);
  const f = await request.formData();
  const o = String(f.get("o") ?? "");
  const chaves = String(f.get("chaves") ?? f.get("chave") ?? "").split(",").filter((c) => CHAVE_POSICAO.test(c)).slice(0, 200);
  if (o === "ocultar") chaves.forEach((c) => definirOculta(c, true));
  else if (o === "mostrar") {
    chaves.forEach((c) => definirOculta(c, false));
    // quem trouxe a pool de volta quer vê-la: não sugerir ocultar de novo
    marcarNaoSugerir(chaves);
  } else if (o === "nao-sugerir") marcarNaoSugerir(chaves);
  else if (o === "aviso-lido") {
    const id = Number(f.get("id"));
    if (Number.isInteger(id) && id > 0) marcarLidos(id);
  }
  else if (o === "avisos-lidos") marcarLidos();
  else if (o === "avisos-limpar") apagarAvisosLidos();
  else if (o === "cartao") salvarPrefs({ cartao: f.get("modo") === "compacto" ? "compacto" : "completo" });
  else if (o === "guia") salvarPrefs({ guiaVisto: f.get("visto") !== "nao" });
  const de = String(f.get("de") ?? "/");
  return redirect(de.startsWith("/") && !de.startsWith("//") ? de : "/");
}

export const loader = () => redirect("/");

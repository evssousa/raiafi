// Calcula as taxas do Laboratório. Rota à parte porque leva várias consultas ao Revert:
// a página abre na hora e o resultado chega quando fica pronto.
import type { Route } from "./+types/laboratorio-teste";
import { lerAjustes } from "~/lib/config.server";
import { DIAS_MAX, ehFaixa, type Faixa } from "~/lib/laboratorio";
import { calculadora, type LinhaCalc } from "~/lib/laboratorio.server";
import { ehRede, type Rede } from "~/lib/redes";
import { conferirHost } from "~/lib/seguranca.server";

export async function loader({ request }: Route.LoaderArgs) {
  // rota de recurso: o loader do root não roda aqui, então a trava de Host vem aqui também
  conferirHost(request);
  const sp = new URL(request.url).searchParams;
  const r = sp.get("rede") ?? "";
  const redes: Rede[] = ehRede(r) ? [r] : lerAjustes().redes;
  const d = Number(sp.get("dias"));
  const dias = Number.isInteger(d) && d >= 1 && d <= DIAS_MAX ? d : 7;
  const f = sp.get("faixa") ?? "";
  const faixa: Faixa = ehFaixa(f) ? f : "auto";
  // par de moedas: só letras e números, como os símbolos das moedas
  const par = ["m1", "m2"].map((c) => (sp.get(c) ?? "").toUpperCase()).filter((m) => /^[A-Z0-9.₮-]{1,20}$/.test(m));
  try {
    return { erro: null as string | null, dias, faixa, ...(await calculadora(redes, sp.get("moedas") === "todas", dias, faixa, par)) };
  } catch (e) {
    console.error("RaiaFi: Laboratório falhou", e);
    return { erro: "O Revert não respondeu. Tente de novo daqui a pouco.", dias, faixa, lista: [] as LinhaCalc[], falhas: [] as string[], falhasRedes: [] as string[], limite: 0 };
  }
}

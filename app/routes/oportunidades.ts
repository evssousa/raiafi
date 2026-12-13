// Análise das "boas oportunidades" de Descobrir. Fica numa rota à parte porque demora (dezenas de consultas
// ao Revert na primeira vez): a página abre na hora e esta parte chega quando fica pronta.
import type { Route } from "./+types/oportunidades";
import { lerAjustes } from "~/lib/config.server";
import { oportunidades, PISO_IDADE, PISO_LIQ, poolsUniswap, PRAZOS, type Prazo } from "~/lib/oportunidades.server";
import { ehRede, type Rede } from "~/lib/redes";
import { conferirHost } from "~/lib/seguranca.server";

export async function loader({ request }: Route.LoaderArgs) {
  // rota de recurso: o loader do root não roda aqui, então a trava de Host vem aqui também
  conferirHost(request);
  const u = new URL(request.url);
  const aj = lerAjustes();
  const r = u.searchParams.get("rede") ?? "";
  const redes: Rede[] = ehRede(r) ? [r] : aj.redes;
  const todasMoedas = u.searchParams.get("moedas") === "todas";
  const { todas, falhas } = await poolsUniswap(redes, new Set(aj.moedas), aj.liqMinima, aj.idadeMinimaDias);
  const candidatas = todas.filter((q) => q.tvl >= PISO_LIQ && q.idade >= PISO_IDADE && (todasMoedas || q.aceitas));
  const dias = Number(u.searchParams.get("dias"));
  const prazo: Prazo = (PRAZOS as readonly number[]).includes(dias) ? (dias as Prazo) : 30;
  const o = await oportunidades(candidatas, prazo);
  return { ...o, prazo, falhasRedes: falhas, candidatas: candidatas.length };
}

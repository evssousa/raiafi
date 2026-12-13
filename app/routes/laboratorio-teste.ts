// Roda o teste do Laboratório numa pool. Rota à parte porque leva várias consultas ao Revert:
// a página abre na hora e o resultado chega quando fica pronto.
import type { Route } from "./+types/laboratorio-teste";
import { laboratorio } from "~/lib/laboratorio.server";
import { ehRede } from "~/lib/redes";
import { DEXS_DESCOBRIR } from "~/lib/revert/dados.server";
import { conferirHost } from "~/lib/seguranca.server";

const TICK_MAX = 887272;
const inteiro = (x: string | null) => (x !== null && /^-?\d{1,7}$/.test(x) ? Number(x) : null);

export async function loader({ request }: Route.LoaderArgs) {
  // rota de recurso: o loader do root não roda aqui, então a trava de Host vem aqui também
  conferirHost(request);
  const sp = new URL(request.url).searchParams;
  const rede = sp.get("rede") ?? "", dex = sp.get("dex") ?? "", pool = (sp.get("pool") ?? "").toLowerCase();
  // só o que o RaiaFi conhece: rede da lista, Uniswap v3/v4, endereço (v3) ou id de pool (v4) em hexadecimal
  if (!ehRede(rede) || !(DEXS_DESCOBRIR as readonly string[]).includes(dex) || !/^0x([0-9a-f]{40}|[0-9a-f]{64})$/.test(pool)) {
    return { erro: "Pool inválida: confira a rede, a DEX e o endereço." as string, resultado: null };
  }
  const tl = inteiro(sp.get("tl")), tu = inteiro(sp.get("tu"));
  const sua = tl !== null && tu !== null && tl < tu && Math.abs(tl) <= TICK_MAX && Math.abs(tu) <= TICK_MAX ? { baixo: tl, alto: tu } : undefined;
  const fee = inteiro(sp.get("fee"));
  try {
    const resultado = await laboratorio({ rede, protocolo: dex, endereco: pool, feeTier: fee ?? undefined }, sua);
    if (!resultado) return { erro: "Essa pool tem menos de uma semana de histórico no Revert: ainda não dá para testar.", resultado: null };
    return { erro: null, resultado };
  } catch (e) {
    console.error("RaiaFi: Laboratório falhou", e);
    return { erro: "O Revert não respondeu ou não tem dados dessa pool. Tente de novo daqui a pouco.", resultado: null };
  }
}

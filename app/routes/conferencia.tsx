import { Link } from "react-router";
import type { Route } from "./+types/conferencia";
import { Atualizar } from "~/components/Atualizar";
import { ListaConferencia } from "~/components/Conferencia";
import { RedeP, Tks } from "~/components/Tokens";
import { lerAjustes, listarCarteiras, listarOcultas } from "~/lib/config.server";
import { conferir, posicoesMontadas } from "~/lib/revert/dados.server";

export const meta = () => [{ title: "Conferência dos números · RaiaFi" }];

export async function loader() {
  const aj = lerAjustes();
  const ocultas = listarOcultas();
  const lidas = await Promise.all(listarCarteiras().map((c) => posicoesMontadas(c.endereco, aj.redes, ocultas)));
  const itens = lidas
    .flatMap((l) => l.posicoes)
    .filter((p) => p.status !== "fechada")
    .map((p) => ({ chave: p.chave, url: `/pools/${p.rede}/${p.protocolo}/${p.id}`, par: p.par, rede: p.rede, dex: p.dex, oculta: p.oculta, c: conferir(p) }))
    .sort((a, b) => a.c.filter((x) => x.ok).length / a.c.length - b.c.filter((x) => x.ok).length / b.c.length);
  return { itens };
}

export default function Conferencia({ loaderData: { itens } }: Route.ComponentProps) {
  const total = itens.reduce((a, i) => a + i.c.length, 0);
  const ok = itens.reduce((a, i) => a + i.c.filter((x) => x.ok).length, 0);
  return (
    <>
      <div className="top">
        <div>
          <h1>Conferência dos números</h1>
          <div className="lb">{ok} de {total} contas batem · tolerância de US$ 1 ou 1%, o que for maior</div>
        </div>
        <div className="acts"><Atualizar prefixo="" /></div>
      </div>
      <div className="note" style={{ marginBottom: 18, maxWidth: 860 }}>
        Como o sistema é novo, o RaiaFi não pede que você confie nos números: ele refaz as contas de cada pool e compara com o Revert.
        Se aparecer um <b className="warn">!</b>, abra a pool e confira no site do Revert. Diferença pequena e passageira costuma ser o preço que mudou entre uma leitura e outra; clique em Atualizar.
      </div>
      {itens.length === 0 && <div className="note">Nenhuma pool aberta para conferir. <Link to="/ajustes" className="up">Adicione a carteira em Ajustes.</Link></div>}
      <div className="g2">
        {itens.map((i) => (
          <div key={i.chave} className={`c ${i.oculta ? "pool-ocultas" : ""}`}>
            <Link to={i.url} className="ch" style={{ marginBottom: 14 }}>
              <Tks par={i.par} />
              <div><h3>{i.par.join(" / ")}</h3><small className="dim"><RedeP r={i.rede} curto /> {i.dex}{i.oculta && " · oculta"}</small></div>
              <span className={`r tag ${i.c.every((x) => x.ok) ? "up" : "warn"}`}>{i.c.filter((x) => x.ok).length} de {i.c.length}</span>
            </Link>
            <ListaConferencia c={i.c} />
          </div>
        ))}
      </div>
    </>
  );
}

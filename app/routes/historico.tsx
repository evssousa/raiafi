import { Link, useSearchParams } from "react-router";
import type { Route } from "./+types/historico";
import { Atualizar } from "~/components/Atualizar";
import { Dica } from "~/components/Dica";
import { RedeP, Tks } from "~/components/Tokens";
import { lerAjustes, listarCarteiras, listarOcultas } from "~/lib/config.server";
import { data, usd } from "~/lib/formato";
import { REDES } from "~/lib/redes";
import { eventos, posicoesMontadas } from "~/lib/revert/dados.server";

export const meta = () => [{ title: "Histórico · RaiaFi" }];

export async function loader({ request }: Route.LoaderArgs) {
  const ver = new URL(request.url).searchParams.get("ver") ?? "";
  const ajustes = lerAjustes();
  const carteiras = listarCarteiras();
  const lidas = await Promise.all(carteiras.map((c) => posicoesMontadas(c.endereco, ajustes.redes, listarOcultas())));
  const todas = lidas.flatMap((l) => l.posicoes).filter((p) => (ver === "todas" ? true : !p.oculta));
  const linhas = todas
    .flatMap((p) => eventos(p).map((e) => ({ ...e, par: p.par, rede: p.rede, dex: p.dex, url: `/pools/${p.rede}/${p.protocolo}/${p.id}`, oculta: p.oculta })))
    .sort((a, b) => b.quando - a.quando);
  const gas = linhas.reduce((a, l) => a + l.gas, 0);
  return { linhas, gas, semCarteira: carteiras.length === 0, nOcultas: lidas.reduce((a, l) => a + l.posicoes.filter((p) => p.oculta).length, 0) };
}

export default function Historico({ loaderData: d }: Route.ComponentProps) {
  const [sp] = useSearchParams();
  const ver = sp.get("ver") ?? "";
  return (
    <>
      <div className="top">
        <div>
          <h1>Histórico</h1>
          <div className="lb">{d.linhas.length} operações · gás somado {usd(d.gas)}</div>
        </div>
        <div className="acts">
          <Atualizar prefixo="det:" />
          <a className="b g" href={`/exportar?o=historico${ver ? `&ver=${ver}` : ""}`} download>Exportar CSV</a>
        </div>
      </div>
      {d.nOcultas > 0 && (
        <div className="tabs" style={{ marginBottom: 14 }}>
          <Link to="?" className={ver !== "todas" ? "on" : ""}>Sem as ocultas</Link>
          <Link to="?ver=todas" className={ver === "todas" ? "on" : ""}>Com as ocultas ({d.nOcultas})</Link>
        </div>
      )}
      {d.semCarteira ? (
        <div className="note">Nenhuma carteira observada. <Link to="/ajustes" className="up">Adicione o endereço público em Ajustes.</Link></div>
      ) : (
        <div className="c tw">
          <table className="dense">
            <thead>
              <tr><th>Quando</th><th>Pool</th><th>Operação</th><th>Moedas</th><th>Gás<Dica t="gas" /></th><th>Transação</th></tr>
            </thead>
            <tbody>
              {d.linhas.map((l, i) => {
                const exp = REDES[l.rede]?.explorador;
                return (
                  <tr key={i} className={l.oculta ? "pool-ocultas" : ""}>
                    <td className="m dim">{data(l.quando)}</td>
                    <td>
                      <Link to={l.url} className="pairc">
                        <Tks par={l.par} />
                        <div><b>{l.par.join(" / ")}</b><small><RedeP r={l.rede} curto /> {l.dex}</small></div>
                      </Link>
                    </td>
                    <td>{l.tipo}</td>
                    <td className="m">{l.texto}</td>
                    <td className="m">{l.gas > 0 ? usd(l.gas, l.gas < 0.01 ? 4 : 2) : "—"}</td>
                    <td>{l.tx && exp ? <a href={`${exp}/tx/${l.tx}`} target="_blank" rel="noreferrer noopener" className="mut">abrir ↗</a> : <span className="dim">—</span>}</td>
                  </tr>
                );
              })}
              {d.linhas.length === 0 && <tr><td colSpan={6} className="dim">Nenhuma operação nas redes ligadas.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

import { Link, useNavigate, useSearchParams } from "react-router";
import { Acao } from "~/components/Acao";
import type { Route } from "./+types/pools";
import { Atualizar } from "~/components/Atualizar";
import { RedeP, Tks } from "~/components/Tokens";
import { lerAjustes, listarCarteiras, listarOcultas } from "~/lib/config.server";
import { classe, fm, pct, sinal, usd } from "~/lib/formato";
import { posicoesMontadas } from "~/lib/revert/dados.server";

export const meta = () => [{ title: "Pools · RaiaFi" }];

export async function loader({ request }: Route.LoaderArgs) {
  const ver = new URL(request.url).searchParams.get("ver") ?? "";
  const carteiras = listarCarteiras();
  const ajustes = lerAjustes();
  const lidas = await Promise.all(carteiras.map((c) => posicoesMontadas(c.endereco, ajustes.redes, listarOcultas())));
  const ordem = { out: 0, borda: 1, in: 2, fechada: 3 };
  const todas = lidas.flatMap((l) => l.posicoes);
  const contagem = { visiveis: todas.filter((p) => !p.oculta).length, ocultas: todas.filter((p) => p.oculta).length, todas: todas.length };
  const posicoes = todas
    .filter((p) => (ver === "ocultas" ? p.oculta : ver === "todas" ? true : !p.oculta))
    .map((p) => ({ ...p, fluxos: [] }))
    .sort((a, b) => ordem[a.status] - ordem[b.status] || b.valor - a.valor);
  return { posicoes, contagem, semCarteira: carteiras.length === 0 };
}

const ST = { in: ["Na faixa", "up"], borda: ["Perto da borda", "warn"], out: ["Fora da faixa", "warn"], fechada: ["Encerrada", ""] } as const;

export default function Pools({ loaderData: d }: Route.ComponentProps) {
  const ir = useNavigate();
  const [sp] = useSearchParams();
  const ver = sp.get("ver") ?? "";
  return (
    <>
      <div className="top">
        <div>
          <h1>Pools</h1>
          <div className="lb">{d.contagem.todas} posições nas carteiras observadas · {d.contagem.ocultas} ocultas</div>
        </div>
        <div className="acts"><Atualizar prefixo="pos:" /></div>
      </div>
      <div className="tabs" style={{ marginBottom: 14 }}>
        {([["", `Visíveis (${d.contagem.visiveis})`], ["ocultas", `Ocultas (${d.contagem.ocultas})`], ["todas", `Todas (${d.contagem.todas})`]] as const).map(([v, nome]) => (
          <Link key={v} to={v ? `?ver=${v}` : "?"} className={ver === v ? "on" : ""} style={{ padding: "4px 10px", borderRadius: 6, font: "500 12px var(--mono)", color: ver === v ? "var(--tx)" : "var(--dim)", background: ver === v ? "var(--card-2)" : undefined }}>{nome}</Link>
        ))}
      </div>
      {d.semCarteira ? (
        <div className="note">Nenhuma carteira observada. <Link to="/ajustes" className="up">Adicione o endereço público em Ajustes.</Link></div>
      ) : (
        <div className="c tw">
          <table>
            <thead>
              <tr><th>Par<small>e a pool</small></th><th>Status</th><th>Na pool</th><th>Taxas<small>geradas</small></th><th>A coletar</th><th>Resultado</th><th>Contra<small>só guardar</small></th><th>Idade</th><th>Nos totais</th></tr>
            </thead>
            <tbody>
              {d.posicoes.map((p) => (
                <tr key={p.chave} className={`click ${p.oculta ? "pool-ocultas" : ""}`} onClick={() => ir(`/pools/${p.rede}/${p.protocolo}/${p.id}`)}>
                  <td>
                    <Link to={`/pools/${p.rede}/${p.protocolo}/${p.id}`} className="pairc">
                      <Tks par={p.par} />
                      <div><b>{p.par.join(" / ")}</b><small><RedeP r={p.rede} curto /> {p.dex} · {p.fee}</small></div>
                    </Link>
                  </td>
                  <td><span className={`tag ${ST[p.status][1]}`}>{ST[p.status][0]}</span></td>
                  <td className="m">{usd(p.valor)}</td>
                  <td className="m up">{usd(p.taxasTotais)}</td>
                  <td className="m">{usd(p.aguardando)}</td>
                  <td className={`m ${classe(p.resultado)}`}>{sinal(p.resultado)}<br /><small>{pct(p.resultadoPct)}</small></td>
                  <td className={`m ${classe(p.contraGuardar)}`}>{sinal(p.contraGuardar)}</td>
                  <td className="m dim">{fm(p.idadeDias, 0)} d</td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <Acao o={p.oculta ? "mostrar" : "ocultar"} campos={{ chave: p.chave }} titulo={p.oculta ? "Voltar a contar nos totais" : "Tirar dos totais e do Painel"}>{p.oculta ? "Mostrar" : "Ocultar"}</Acao>
                  </td>
                </tr>
              ))}
              {d.posicoes.length === 0 && <tr><td colSpan={9} className="dim">{ver === "ocultas" ? "Nenhuma pool oculta." : "Nenhuma posição nas redes ligadas."}</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

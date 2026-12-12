import { Link, useNavigate } from "react-router";
import type { Route } from "./+types/pools";
import { Atualizar } from "~/components/Atualizar";
import { RedeP, Tks } from "~/components/Tokens";
import { lerAjustes, listarCarteiras } from "~/lib/config.server";
import { classe, fm, pct, sinal, usd } from "~/lib/formato";
import { posicoesMontadas } from "~/lib/revert/dados.server";

export const meta = () => [{ title: "Pools · RaiaFi" }];

export async function loader() {
  const carteiras = listarCarteiras();
  const ajustes = lerAjustes();
  const lidas = await Promise.all(carteiras.map((c) => posicoesMontadas(c.endereco, ajustes.redes)));
  const ordem = { out: 0, borda: 1, in: 2, fechada: 3 };
  const posicoes = lidas
    .flatMap((l) => l.posicoes)
    .map((p) => ({ ...p, fluxos: [] }))
    .sort((a, b) => ordem[a.status] - ordem[b.status] || b.valor - a.valor);
  return { posicoes, semCarteira: carteiras.length === 0 };
}

const ST = { in: ["Na faixa", "up"], borda: ["Perto da borda", "warn"], out: ["Fora da faixa", "warn"], fechada: ["Encerrada", ""] } as const;

export default function Pools({ loaderData: d }: Route.ComponentProps) {
  const ir = useNavigate();
  return (
    <>
      <div className="top">
        <div>
          <h1>Pools</h1>
          <div className="lb">{d.posicoes.length} posições nas carteiras observadas</div>
        </div>
        <div className="acts"><Atualizar prefixo="pos:" /></div>
      </div>
      {d.semCarteira ? (
        <div className="note">Nenhuma carteira observada. <Link to="/ajustes" className="up">Adicione o endereço público em Ajustes.</Link></div>
      ) : (
        <div className="c tw">
          <table>
            <thead>
              <tr><th>Par<small>e a pool</small></th><th>Status</th><th>Na pool</th><th>Taxas<small>geradas</small></th><th>A coletar</th><th>Resultado</th><th>Contra<small>só guardar</small></th><th>Idade</th></tr>
            </thead>
            <tbody>
              {d.posicoes.map((p) => (
                <tr key={p.rede + p.id} className="click" onClick={() => ir(`/pools/${p.rede}/${p.protocolo}/${p.id}`)}>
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
                </tr>
              ))}
              {d.posicoes.length === 0 && <tr><td colSpan={8} className="dim">Nenhuma posição nas redes ligadas.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

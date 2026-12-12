import { Link, useSearchParams } from "react-router";
import type { Route } from "./+types/analises";
import { Atualizar } from "~/components/Atualizar";
import { BarrasDia } from "~/components/BarrasDia";
import { Dica } from "~/components/Dica";
import { lerAjustes, listarCarteiras, listarOcultas } from "~/lib/config.server";
import { classe, sinal, usd } from "~/lib/formato";
import { ganhosPorDia, poolsParaGanhos } from "~/lib/ganhos.server";
import { posicoesMontadas } from "~/lib/revert/dados.server";

export const meta = () => [{ title: "Ganhos por dia · RaiaFi" }];

export async function loader() {
  const ajustes = lerAjustes();
  const carteiras = listarCarteiras();
  const lidas = await Promise.all(carteiras.map((c) => posicoesMontadas(c.endereco, ajustes.redes, listarOcultas())));
  const posicoes = lidas.flatMap((l) => l.posicoes);
  const dias = ganhosPorDia(poolsParaGanhos(posicoes), 30);
  const soma = (n: number) => {
    const ds = dias.slice(0, n);
    return { taxas: ds.reduce((a, d) => a + d.taxas, 0), moedas: ds.reduce((a, d) => a + d.moedas, 0), total: ds.reduce((a, d) => a + d.total, 0), n: ds.length };
  };
  const comTaxa = dias.filter((d) => !d.desde);
  return {
    semCarteira: carteiras.length === 0,
    dias,
    s7: soma(7),
    s30: soma(30),
    mediaTaxas: comTaxa.length ? comTaxa.reduce((a, d) => a + d.taxas, 0) / comTaxa.length : null,
    velho: lidas.some((l) => l.velho),
  };
}

const dm = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
const hora = (t: number) => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

function Kpi({ titulo, v, sub, dica }: { titulo: string; v: { taxas: number; moedas: number; total: number; n?: number } | null; sub?: string; dica?: string }) {
  return (
    <div className="c kpi">
      <div className="lb">{titulo}{dica && <Dica texto={dica} />}</div>
      {v ? (
        <>
          <div className={`v ${classe(v.total)}`}>{sinal(v.total)}</div>
          <p>taxas <span className="up">{sinal(v.taxas)}</span> · moedas <span className={classe(v.moedas)}>{sinal(v.moedas)}</span></p>
          {sub && <p className="dim" style={{ fontSize: 12 }}>{sub}</p>}
        </>
      ) : (
        <><div className="v dim">—</div><p>{sub ?? "ainda sem medição"}</p></>
      )}
    </div>
  );
}

export default function Analises({ loaderData: d }: Route.ComponentProps) {
  const [sp] = useSearchParams();
  const hoje = d.dias[0];
  const escolhido = d.dias.find((x) => x.dia === sp.get("dia")) ?? hoje;
  const primeiro = d.dias[d.dias.length - 1];
  return (
    <>
      <div className="top">
        <div>
          <h1>Ganhos por dia</h1>
          <div className="lb">
            {primeiro ? `medido pelo RaiaFi desde ${dm(primeiro.dia)}${primeiro.desde ? ` às ${hora(primeiro.desde)}` : ""}` : "o RaiaFi começa a medir na primeira leitura"} · sem as pools ocultas
          </div>
        </div>
        <div className="acts">
          <Atualizar prefixo="det:" />
          <a className="b g" href="/exportar?o=dias" download>Exportar CSV</a>
        </div>
      </div>
      {d.semCarteira && <div className="note">Nenhuma carteira observada. <Link to="/ajustes" className="up">Adicione o endereço público em Ajustes.</Link></div>}
      {d.velho && <div className="note w" style={{ marginBottom: 14 }}>O Revert não respondeu; a conta de hoje fecha na próxima leitura.</div>}

      <div className="g4">
        <Kpi titulo={hoje?.desde ? `Hoje, desde ${hora(hoje.desde)}` : "Hoje"} v={hoje ?? null} dica="Quanto as pools ganharam ou perderam hoje: taxas recebidas mais a subida ou descida das moedas, já tirando o gás." />
        <Kpi titulo="Últimos 7 dias" v={d.s7.n ? d.s7 : null} sub={d.s7.n && d.s7.n < 7 ? `só ${d.s7.n === 1 ? "1 dia medido" : `${d.s7.n} dias medidos`} até agora` : undefined} />
        <Kpi titulo="Últimos 30 dias" v={d.s30.n ? d.s30 : null} sub={d.s30.n && d.s30.n < 30 ? `só ${d.s30.n === 1 ? "1 dia medido" : `${d.s30.n} dias medidos`} até agora` : undefined} />
        <div className="c kpi">
          <div className="lb">Taxas por dia, em média<Dica texto="Média das taxas nos dias medidos inteiros. É o ritmo de faturamento das pools, sem contar a variação das moedas." /></div>
          <div className="v up">{d.mediaTaxas !== null ? sinal(d.mediaTaxas) : "—"}</div>
          <p>{d.mediaTaxas !== null ? `uns ${usd(d.mediaTaxas * 30, 0)} por mês nesse ritmo` : "precisa de um dia inteiro medido"}</p>
        </div>
      </div>

      <div className="c" style={{ marginTop: 18 }}>
        <div className="ch">
          <h3>Últimos 30 dias</h3>
          <span className="r lb">passe o mouse ou toque num dia</span>
        </div>
        {d.dias.length ? (
          <BarrasDia dias={[...d.dias].reverse()} />
        ) : (
          <p className="dim" style={{ margin: 0 }}>Ainda não há medição. O RaiaFi guarda uma foto dos números a cada leitura; o primeiro dia aparece assim que você abrir o Painel.</p>
        )}
        <p className="dim" style={{ fontSize: 12.5, margin: "12px 0 0" }}>
          <b className="mut">Taxas</b>: o que as pools pagaram no dia. <b className="mut">Moedas</b>: quanto as moedas que estão nas pools subiram ou caíram de preço no dia (inclui a perda impermanente).
          O Revert só informa o acumulado, então o RaiaFi mede a partir da primeira vez que é aberto; dias em que ele ficou fechado aparecem juntos no dia seguinte.
        </p>
      </div>

      {escolhido && (
        <div className="main-side">
          <div className="c tw">
            <table className="dense">
              <thead>
                <tr><th>Dia</th><th>Taxas<Dica t="taxas" /></th><th>Moedas<Dica texto="Subida ou descida do preço das moedas que estão nas pools, no dia." /></th><th>Gás<Dica t="gas" /></th><th>Total</th></tr>
              </thead>
              <tbody>
                {d.dias.map((x) => (
                  <tr key={x.dia} className={`click ${x.dia === escolhido.dia ? "sel" : ""}`}>
                    <td>
                      <Link to={`?dia=${x.dia}`} preventScrollReset className="m">{dm(x.dia)}</Link>
                      {x.desde && <small className="dim"> desde {hora(x.desde)}</small>}
                      {x.diasJuntos > 1 && <small className="dim"> ({x.diasJuntos} dias juntos)</small>}
                    </td>
                    <td className="m up">{sinal(x.taxas)}</td>
                    <td className={`m ${classe(x.moedas)}`}>{sinal(x.moedas)}</td>
                    <td className="m dim">{x.gas > 0 ? sinal(-x.gas) : "—"}</td>
                    <td className={`m ${classe(x.total)}`}><b>{sinal(x.total)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="c">
            <h3 style={{ marginBottom: 12 }}>Pools em {dm(escolhido.dia)}</h3>
            <ul className="ops">
              {escolhido.pools.map((p) => (
                <li key={p.chave} style={{ gridTemplateColumns: "1fr auto" }}>
                  <Link to={p.url}>
                    <b>{p.par}</b>{p.nova && <small className="dim"> montada no dia</small>}
                    <br />
                    <small className="dim">taxas <span className="up">{sinal(p.taxas)}</span> · moedas <span className={classe(p.moedas)}>{sinal(p.moedas)}</span></small>
                  </Link>
                  <b className={`m ${classe(p.total)}`}>{sinal(p.total)}</b>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}

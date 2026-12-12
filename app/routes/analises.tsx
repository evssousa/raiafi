import { Link, useSearchParams } from "react-router";
import type { Route } from "./+types/analises";
import { Atualizar } from "~/components/Atualizar";
import { BarrasDia, type Ponto } from "~/components/BarrasDia";
import { Dica } from "~/components/Dica";
import { lerAjustes, listarCarteiras, listarOcultas } from "~/lib/config.server";
import { classe, sinal, usd } from "~/lib/formato";
import { ganhosComEstimativa, inicioDoMes } from "~/lib/ganhos-mes.server";
import { inicioDoDia } from "~/lib/ganhos.server";
import { posicoesMontadas } from "~/lib/revert/dados.server";

export const meta = () => [{ title: "Ganhos por dia · RaiaFi" }];

const DIA = 24 * 3600 * 1000;

export async function loader() {
  const ajustes = lerAjustes();
  const carteiras = listarCarteiras();
  const lidas = await Promise.all(carteiras.map((c) => posicoesMontadas(c.endereco, ajustes.redes, listarOcultas())));
  const hoje = inicioDoDia(Date.now());
  const mes = inicioDoMes();
  // série desde o dia 1 do mês (ou 7 dias atrás, se o mês começou há menos de 7 dias)
  const desde = Math.min(mes, hoje - 6 * DIA);
  const dias = await ganhosComEstimativa(lidas.flatMap((l) => l.posicoes), desde);
  // todos os dias do mês até hoje, com ou sem pools, para os gráficos
  const calendario: string[] = [];
  for (let t = mes; t <= hoje; t = inicioDoDia(t + DIA + 3600 * 1000)) {
    const x = new Date(t);
    calendario.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`);
  }
  return { semCarteira: carteiras.length === 0, dias, hoje, mes, calendario, velho: lidas.some((l) => l.velho), nomeMes: new Date(mes).toLocaleDateString("pt-BR", { month: "long" }) };
}

type Dados = Route.ComponentProps["loaderData"];
type Campo = "taxas" | "moedas" | "total";

const dm = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
const hora = (t: number) => new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

function periodos(d: Dados) {
  const soma = (filtro: (inicio: number) => boolean) => {
    const ds = d.dias.filter((x) => filtro(x.inicio));
    return {
      taxas: ds.reduce((a, x) => a + x.taxas, 0),
      moedas: ds.reduce((a, x) => a + x.moedas, 0),
      gas: ds.reduce((a, x) => a + x.gas, 0),
      total: ds.reduce((a, x) => a + x.total, 0),
      n: ds.length,
      estimado: ds.some((x) => x.estimado),
    };
  };
  return {
    hoje: soma((i) => i === d.hoje),
    ontem: soma((i) => i === d.hoje - DIA || (i < d.hoje && i > d.hoje - DIA - 7200 * 1000)),
    semana: soma((i) => i > d.hoje - 7 * DIA),
    mes: soma((i) => i >= d.mes),
  };
}

const COR = {
  taxas: () => "#3AA8E8",
  moedas: () => "#F08A3C",
  total: (v: number) => (v >= 0 ? "#3DD68C" : "#F0605D"),
};

function Bloco({ d, campo, titulo, dica, children }: { d: Dados; campo: Campo; titulo: string; dica: string; children?: React.ReactNode }) {
  const p = periodos(d);
  const porDia = new Map(d.dias.map((x) => [x.dia, x]));
  const pontos: Ponto[] = d.calendario.map((dia) => {
    const x = porDia.get(dia);
    return { dia, v: x ? x[campo] : null, estimado: x?.estimado };
  });
  const comDados = d.dias.filter((x) => x.inicio >= d.mes);
  const linhas: [string, { [k in Campo]: number } & { n: number; estimado: boolean }][] = [
    ["Hoje", p.hoje],
    ["Ontem", p.ontem],
    ["Últimos 7 dias", p.semana],
  ];
  return (
    <div className={`c bloco b-${campo}`}>
      <div className="lb">{titulo}<Dica texto={dica} /></div>
      <div className={`v ${campo === "taxas" ? "up" : classe(p.mes[campo])}`}>{p.mes.n ? sinal(p.mes[campo]) : "—"}</div>
      <p className="dim">em {d.nomeMes}{p.mes.estimado && " · parte estimada"}</p>
      <div className="lines">
        {linhas.map(([nome, v]) => (
          <div key={nome}><span>{nome}</span><b className={v.n ? (campo === "taxas" ? "up" : classe(v[campo])) : "dim"}>{v.n ? sinal(v[campo]) : "—"}</b></div>
        ))}
        {campo === "taxas" && comDados.length > 0 && (
          <div><span>Média por dia</span><b className="up">{sinal(p.mes.taxas / comDados.length)}</b></div>
        )}
      </div>
      {children}
      <BarrasDia pontos={pontos} cor={COR[campo]} rotulo={titulo} />
    </div>
  );
}

export default function Analises({ loaderData: d }: Route.ComponentProps) {
  const [sp] = useSearchParams();
  const escolhido = d.dias.find((x) => x.dia === sp.get("dia")) ?? d.dias[0];
  const p = periodos(d);
  const doMes = d.dias.filter((x) => x.inicio >= d.mes);
  return (
    <>
      <div className="top">
        <div>
          <h1>Ganhos por dia</h1>
          <div className="lb">{d.nomeMes} até hoje · sem as pools ocultas</div>
        </div>
        <div className="acts">
          <Atualizar prefixo="det:" />
          <a className="b g" href="/exportar?o=dias" download>Exportar CSV</a>
        </div>
      </div>
      {d.semCarteira && <div className="note">Nenhuma carteira observada. <Link to="/ajustes" className="up">Adicione o endereço público em Ajustes.</Link></div>}
      {d.velho && <div className="note w" style={{ marginBottom: 14 }}>O Revert não respondeu; a conta de hoje fecha na próxima leitura.</div>}

      <div className="g3 blocos">
        <Bloco d={d} campo="taxas" titulo="Taxas" dica="O que as pools pagaram para você pelas trocas feitas com o seu dinheiro. Só sobe." />
        <Bloco d={d} campo="moedas" titulo="Subida e descida das moedas" dica="Quanto as moedas que estão nas pools valorizaram ou desvalorizaram, incluindo a perda impermanente. Sobe e desce com o mercado." />
        <Bloco d={d} campo="total" titulo="Resultado (os dois juntos)" dica="Taxas mais a subida ou descida das moedas, menos o gás pago nas transações. É o quanto você ganhou ou perdeu de verdade.">
          <div className="conta">
            <span className="up">{sinal(p.mes.taxas)}</span><i>taxas</i>
            <span className={classe(p.mes.moedas)}>{sinal(p.mes.moedas)}</span><i>moedas</i>
            <span className="down">{sinal(-p.mes.gas)}</span><i>gás</i>
          </div>
        </Bloco>
      </div>

      <div className="note" style={{ margin: "16px 0 0" }}>
        O Revert só informa o total acumulado de cada pool. A partir da primeira vez que o RaiaFi é aberto, ele <b>mede</b> a cada leitura. Os dias anteriores são <b>estimados</b> (barra mais clara):
        o valor das moedas vem do preço de hora em hora da pool, as taxas são repartidas pelas horas em que o preço estava na faixa, e o gás é exato.
        Pools já encerradas não entram, porque o Revert não lista posições fechadas.
      </div>

      {escolhido && (
        <div className="main-side">
          <div className="c tw">
            <table className="dense">
              <thead>
                <tr><th>Dia</th><th>Taxas</th><th>Moedas</th><th>Gás<Dica t="gas" /></th><th>Resultado</th></tr>
              </thead>
              <tbody>
                {d.dias.map((x) => (
                  <tr key={x.dia} className={`click ${x.dia === escolhido.dia ? "sel" : ""}`}>
                    <td>
                      <Link to={`?dia=${x.dia}`} preventScrollReset className="m">{dm(x.dia)}</Link>
                      {x.estimado && <small className="tag est">estimado</small>}
                      {x.desde && <small className="dim"> desde {hora(x.desde)}</small>}
                      {x.diasJuntos > 1 && <small className="dim"> ({x.diasJuntos} dias juntos)</small>}
                    </td>
                    <td className="m up">{sinal(x.taxas)}</td>
                    <td className={`m ${classe(x.moedas)}`}>{sinal(x.moedas)}</td>
                    <td className="m dim">{x.gas > 0 ? sinal(-x.gas) : "—"}</td>
                    <td className={`m ${classe(x.total)}`}><b>{sinal(x.total)}</b></td>
                  </tr>
                ))}
                {doMes.length > 0 && (
                  <tr className="soma">
                    <td>Total de {d.nomeMes}</td>
                    <td className="m up">{sinal(p.mes.taxas)}</td>
                    <td className={`m ${classe(p.mes.moedas)}`}>{sinal(p.mes.moedas)}</td>
                    <td className="m dim">{sinal(-p.mes.gas)}</td>
                    <td className={`m ${classe(p.mes.total)}`}><b>{sinal(p.mes.total)}</b></td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="c">
            <h3 style={{ marginBottom: 12 }}>Pools em {dm(escolhido.dia)}</h3>
            <ul className="ops">
              {escolhido.pools.map((g) => (
                <li key={g.chave} style={{ gridTemplateColumns: "1fr auto" }}>
                  <Link to={g.url}>
                    <b>{g.par}</b>
                    {g.nova && <small className="dim"> montada no dia</small>}
                    {g.estimado && <small className="dim"> · estimado</small>}
                    <br />
                    <small className="dim">taxas <span className="up">{sinal(g.taxas)}</span> · moedas <span className={classe(g.moedas)}>{sinal(g.moedas)}</span>{g.gas > 0 && ` · gás ${usd(-g.gas)}`}</small>
                  </Link>
                  <b className={`m ${classe(g.total)}`}>{sinal(g.total)}</b>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}

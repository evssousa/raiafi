import { Link, useSearchParams } from "react-router";
import type { Route } from "./+types/analises";
import { Atualizar } from "~/components/Atualizar";
import { BarrasDia, type Ponto } from "~/components/BarrasDia";
import { Dica } from "~/components/Dica";
import { lerAjustes, listarCarteiras, listarOcultas } from "~/lib/config.server";
import { classe, sinal, usd } from "~/lib/formato";
import { aSacarAgora, ganhosComEstimativa, inicioDoMes } from "~/lib/ganhos-mes.server";
import { diaSeguinte, inicioDoDia, type GanhoDia } from "~/lib/ganhos.server";
import { chaveDiaEm, horaEm, inicioDaSemanaEm, inicioDoMesEm } from "~/lib/fuso";
import { posicoesMontadas } from "~/lib/revert/dados.server";

export const meta = () => [{ title: "Ganhos por dia · RaiaFi" }];

const DIA = 24 * 3600 * 1000;

const VER = ["dia", "semana", "mes"] as const;
type Ver = (typeof VER)[number];

type Grupo = { chave: string; rotulo: string; inicio: number; taxas: number; sacado: number; moedas: number; gas: number; total: number; n: number; estimado: boolean };

/** Soma os dias por semana (segunda a domingo) ou por mês, no fuso de Ajustes. */
function agrupar(dias: GanhoDia[], ver: Exclude<Ver, "dia">, fuso: string): Grupo[] {
  const m = new Map<number, Grupo>();
  for (const d of dias) {
    const inicio = ver === "semana" ? inicioDaSemanaEm(d.inicio, fuso) : inicioDoMesEm(d.inicio, fuso);
    let g = m.get(inicio);
    if (!g) {
      const rotulo = ver === "semana"
        ? `Semana de ${chaveDiaEm(inicio, fuso).slice(8, 10)}/${chaveDiaEm(inicio, fuso).slice(5, 7)}`
        : new Date(inicio).toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: fuso });
      g = { chave: String(inicio), rotulo, inicio, taxas: 0, sacado: 0, moedas: 0, gas: 0, total: 0, n: 0, estimado: false };
      m.set(inicio, g);
    }
    g.taxas += d.taxas; g.sacado += d.sacado; g.moedas += d.moedas; g.gas += d.gas; g.total += d.total; g.n++;
    g.estimado ||= d.estimado;
  }
  return [...m.values()].sort((a, b) => b.inicio - a.inicio);
}

export async function loader({ request }: Route.LoaderArgs) {
  const ajustes = lerAjustes();
  const fuso = ajustes.fuso;
  const sp = new URL(request.url).searchParams;
  const ver: Ver = (VER as readonly string[]).includes(sp.get("ver") ?? "") ? (sp.get("ver") as Ver) : "dia";
  const carteiras = listarCarteiras();
  const lidas = await Promise.all(carteiras.map((c) => posicoesMontadas(c.endereco, ajustes.redes, listarOcultas())));
  const posicoes = lidas.flatMap((l) => l.posicoes);
  const agora = Date.now();
  const hoje = inicioDoDia(agora);
  const ontem = inicioDoDia(hoje - 12 * 3600 * 1000);
  const semana = inicioDaSemanaEm(agora, fuso);
  const mes = inicioDoMes();
  // desde a primeira pool montada (até 1 ano), para dar semanas e meses completos
  const primeira = Math.min(...posicoes.filter((p) => p.montadaEm).map((p) => p.montadaEm * 1000), mes);
  const desde = inicioDoDia(Math.max(primeira, agora - 365 * DIA, 0));
  const dias = await ganhosComEstimativa(posicoes, Math.min(desde, mes, hoje - 6 * DIA));
  // todos os dias do mês até hoje, com ou sem pools, para os gráficos
  const calendario: string[] = [];
  for (let t = mes; t <= hoje; t = diaSeguinte(t)) calendario.push(chaveDiaEm(t, fuso));
  return {
    semCarteira: carteiras.length === 0,
    dias, hoje, ontem, semana, mes, calendario, fuso, ver,
    grupos: ver === "dia" ? null : agrupar(dias, ver, fuso),
    aSacar: aSacarAgora(posicoes),
    encerradas: posicoes.filter((p) => p.status === "fechada").length,
    velho: lidas.some((l) => l.velho),
    nomeMes: new Date(mes).toLocaleDateString("pt-BR", { month: "long", timeZone: fuso }),
  };
}

type Dados = Route.ComponentProps["loaderData"];
type Campo = "taxas" | "moedas" | "total";

const dm = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;

function periodos(d: Dados) {
  const soma = (filtro: (inicio: number) => boolean) => {
    const ds = d.dias.filter((x) => filtro(x.inicio));
    return {
      taxas: ds.reduce((a, x) => a + x.taxas, 0),
      moedas: ds.reduce((a, x) => a + x.moedas, 0),
      gas: ds.reduce((a, x) => a + x.gas, 0),
      total: ds.reduce((a, x) => a + x.total, 0),
      sacado: ds.reduce((a, x) => a + x.sacado, 0),
      n: ds.length,
      estimado: ds.some((x) => x.estimado),
    };
  };
  return {
    hoje: soma((i) => i === d.hoje),
    ontem: soma((i) => i === d.ontem),
    semana: soma((i) => i >= d.semana),
    ult7: soma((i) => i > d.hoje - 7 * DIA + 3 * 3600 * 1000),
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
    ["Esta semana (desde segunda)", p.semana],
    ["Últimos 7 dias", p.ult7],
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
        {campo === "taxas" && (
          <>
            <div><span>Já sacado em {d.nomeMes}<Dica texto="Taxas que você coletou para a carteira neste mês, pelo preço de hoje das moedas." /></span><b className="m">{usd(p.mes.sacado)}</b></div>
            <div><span>Falta sacar (agora)<Dica t="aColetar" /></span><b className="m">{usd(d.aSacar)}</b></div>
          </>
        )}
      </div>
      {children}
      <BarrasDia pontos={pontos} cor={COR[campo]} rotulo={titulo} />
    </div>
  );
}

export default function Analises({ loaderData: d }: Route.ComponentProps) {
  const [sp] = useSearchParams();
  const hora = (t: number) => horaEm(t, d.fuso);
  const ir = (ver: string) => {
    const n = new URLSearchParams(sp);
    if (ver === "dia") n.delete("ver");
    else n.set("ver", ver);
    return `?${n}`;
  };
  const escolhido = d.dias.find((x) => x.dia === sp.get("dia")) ?? d.dias[0];
  const p = periodos(d);
  const doMes = d.dias.filter((x) => x.inicio >= d.mes);
  return (
    <>
      <div className="top">
        <div>
          <h1>Ganhos por dia</h1>
          <div className="lb">{d.nomeMes} até hoje · todas as pools do histórico, também as ocultas e encerradas</div>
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
        Pools encerradas continuam na conta{d.encerradas > 0 ? ` (${d.encerradas} agora)` : ""}: o que elas geraram até fechar fica no dia em que fecharam. O dia vai da meia-noite à meia-noite no fuso de <Link to="/ajustes" className="up">Ajustes</Link>.
      </div>

      <div className="filters" style={{ margin: "16px 0 12px" }}>
        <div className="seg">
          {([["dia", "Por dia"], ["semana", "Por semana"], ["mes", "Por mês"]] as const).map(([v, nome]) => (
            <Link key={v} to={ir(v)} preventScrollReset className={`segl ${d.ver === v ? "on" : ""}`}>{nome}</Link>
          ))}
        </div>
      </div>

      {d.grupos && (
        <div className="c tw" style={{ marginBottom: 14 }}>
          <table className="dense">
            <thead>
              <tr><th>{d.ver === "semana" ? "Semana" : "Mês"}</th><th>Taxas geradas</th><th>Sacado<Dica texto="Taxas que você coletou para a carteira no período, pelo preço de hoje. Podem ser de taxas geradas antes." /></th><th>Moedas</th><th>Gás<Dica t="gas" /></th><th>Resultado</th></tr>
            </thead>
            <tbody>
              {d.grupos.map((g) => (
                <tr key={g.chave}>
                  <td>{g.rotulo} <small className="dim">({g.n} {g.n === 1 ? "dia" : "dias"})</small>{g.estimado && <small className="tag est">parte estimada</small>}</td>
                  <td className="m up">{sinal(g.taxas)}</td>
                  <td className="m">{g.sacado > 0 ? usd(g.sacado) : "—"}</td>
                  <td className={`m ${classe(g.moedas)}`}>{sinal(g.moedas)}</td>
                  <td className="m dim">{g.gas > 0 ? sinal(-g.gas) : "—"}</td>
                  <td className={`m ${classe(g.total)}`}><b>{sinal(g.total)}</b></td>
                </tr>
              ))}
              {d.grupos.length === 0 && <tr><td colSpan={6} className="dim">Sem ganhos medidos ainda.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {escolhido && !d.grupos && (
        <div className="main-side">
          <div className="c tw">
            <table className="dense">
              <thead>
                <tr><th>Dia</th><th>Taxas geradas</th><th>Sacado<Dica texto="Taxas que você coletou para a carteira no dia, pelo preço de hoje. Podem ser de taxas geradas em dias anteriores." /></th><th>Moedas</th><th>Gás<Dica t="gas" /></th><th>Resultado</th></tr>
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
                    <td className="m">{x.sacado > 0 ? usd(x.sacado) : "—"}</td>
                    <td className={`m ${classe(x.moedas)}`}>{sinal(x.moedas)}</td>
                    <td className="m dim">{x.gas > 0 ? sinal(-x.gas) : "—"}</td>
                    <td className={`m ${classe(x.total)}`}><b>{sinal(x.total)}</b></td>
                  </tr>
                ))}
                {doMes.length > 0 && (
                  <tr className="soma">
                    <td>Total de {d.nomeMes}</td>
                    <td className="m up">{sinal(p.mes.taxas)}</td>
                    <td className="m">{usd(p.mes.sacado)}</td>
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
                    {g.encerrada && <small className="dim"> · encerrada</small>}
                    {g.nova && <small className="dim"> montada no dia</small>}
                    {g.estimado && <small className="dim"> · estimado</small>}
                    <br />
                    <small className="dim">taxas <span className="up">{sinal(g.taxas)}</span>{g.sacado > 0 && <> (sacado {usd(g.sacado)})</>} · moedas <span className={classe(g.moedas)}>{sinal(g.moedas)}</span>{g.gas > 0 && ` · gás ${usd(-g.gas)}`}</small>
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

import { useEffect } from "react";
import { Link, useFetcher, useNavigate, useSearchParams } from "react-router";
import { Dica } from "~/components/Dica";
import type { Route } from "./+types/descobrir";
import type { loader as loaderOportunidades } from "./oportunidades";
import { Atualizar } from "~/components/Atualizar";
import { RedeP, Tks } from "~/components/Tokens";
import { lerAjustes } from "~/lib/config.server";
import { fm, grande } from "~/lib/formato";
import { emDinheiro, sinal, TOM_RISCO, TOM_VEREDITO, usd } from "~/lib/oportunidade-tela";
import { poolsUniswap } from "~/lib/oportunidades.server";
import { DEXS, ehRede, REDES, type Rede } from "~/lib/redes";

export const meta = () => [{ title: "Descobrir pools · RaiaFi" }];

const RISCOS = ["Conservadora", "Moderada", "Arrojada"] as const;

export async function loader({ request }: Route.LoaderArgs) {
  const u = new URL(request.url);
  const aj = lerAjustes();
  const r = u.searchParams.get("rede") ?? "";
  const redes: Rede[] = ehRede(r) ? [r] : aj.redes;
  const dex = u.searchParams.get("dex") ?? "";
  const risco = u.searchParams.get("risco") ?? "";
  const todasMoedas = u.searchParams.get("moedas") === "todas";
  const { todas, falhas } = await poolsUniswap(redes, new Set(aj.moedas), aj.liqMinima, aj.idadeMinimaDias);
  const lista = todas
    .filter((q) => q.tvl >= aj.liqMinima && q.idade >= aj.idadeMinimaDias)
    .filter((q) => (!dex || q.protocolo === dex) && (!risco || q.risco === risco) && (todasMoedas || q.aceitas))
    .sort((a, b) => b.nota - a.nota);
  return { lista: lista.slice(0, 60), total: lista.length, falhas, liq: aj.liqMinima, idade: aj.idadeMinimaDias, limite: Math.round((aj.capitalMax * aj.porPoolPct) / 100) };
}

function Seg({ k, op }: { k: string; op: [string, string][] }) {
  const [sp] = useSearchParams();
  const atual = sp.get(k) ?? "";
  return (
    <div className="seg">
      {op.map(([v, nome]) => {
        const n = new URLSearchParams(sp);
        if (v) n.set(k, v);
        else n.delete(k);
        return (
          <Link key={v} to={`?${n}`} preventScrollReset className={atual === v ? "on" : ""} style={{ display: "inline-flex", alignItems: "center", height: 32, padding: "0 13px", borderRadius: 8, border: "1px solid var(--line-2)", fontSize: 13, background: atual === v ? "var(--pri-soft)" : "var(--card)", borderColor: atual === v ? "rgba(58,168,232,.6)" : undefined, color: atual === v ? "var(--tx)" : "var(--mut)" }}>
            {nome}
          </Link>
        );
      })}
    </div>
  );
}

const Nota = ({ v }: { v: number }) => (
  <span className="nota">
    {v}
    <i>{[20, 40, 60, 80].map((c) => <span key={c} className={v >= c ? "f" : ""} />)}</i>
  </span>
);
const rk = (r: string) => (r === "Conservadora" ? "up" : r === "Moderada" ? "warn" : "down");

/* ---------------- boas oportunidades ---------------- */

function Oportunidades({ limite }: { limite: number }) {
  const [sp] = useSearchParams();
  const f = useFetcher<typeof loaderOportunidades>();
  // Descobrir mostra a análise no seu limite por pool e no último mês; outro valor ou prazo é no Laboratório
  const valor = limite || 1000;
  const k = valor / 1000;
  const dias = 30;
  const filtro = new URLSearchParams();
  for (const c of ["rede", "moedas"]) if (sp.get(c)) filtro.set(c, sp.get(c)!);
  const chave = filtro.toString();
  useEffect(() => {
    f.load(`/descobrir/oportunidades${chave ? `?${chave}` : ""}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  const d = f.data;
  const carregando = f.state === "loading" || !d;

  return (
    <section className="opo">
      <div className="opo-cab">
        <div>
          <h2>Boas oportunidades agora</h2>
          <p>As pools Uniswap que mais pagaram na semana, testadas no último mês com {usd(valor)} (seu limite por pool). Clique numa pool para ver o gráfico e os detalhes.</p>
        </div>
        {d && !carregando && (
          <div className="opo-placar">
            {(["Boa oportunidade", "Cuidado", "Evite"] as const).map((v) => (
              <span key={v} className={`tag ${TOM_VEREDITO[v]}`}>{d.lista.filter((o) => o.veredito === v).length} {v === "Boa oportunidade" ? "boas" : v.toLowerCase()}</span>
            ))}
          </div>
        )}
      </div>

      {carregando ? (
        <div className="opo-esp">
          <span className="girando" aria-hidden="true" />
          <div>
            <b>Analisando as melhores pools da semana…</b>
            <div className="dim">Na primeira vez leva até um minuto: são várias consultas ao Revert por pool. Depois fica guardado por um tempo.</div>
          </div>
        </div>
      ) : d.lista.length === 0 ? (
        <div className="note">
          Nenhuma pool passou nos pisos de segurança (liquidez acima de {usd(100_000)} e mais de 30 dias de vida){sp.get("moedas") === "todas" ? "" : " com moedas da sua lista"}.
          {sp.get("moedas") !== "todas" && <> Tente <Link to={`?${new URLSearchParams({ ...Object.fromEntries(sp), moedas: "todas" })}`} preventScrollReset className="up">todas as moedas</Link>.</>}
        </div>
      ) : (
        <div className="opo-l" role="list">
          <div className="opo-l-cab" aria-hidden="true">
            <span>Pool</span><span>Veredito</span><span>Taxas no mês</span><span>Ganho da pool<Dica t="contraGuardar" /></span><span>Risco</span>
          </div>
          {d.lista.map((o) => (
            <Link key={o.q.rede + o.q.endereco} to={`/descobrir/${o.q.rede}/${o.q.protocolo}/${o.q.endereco}`} className={`opo-l-linha v-${TOM_VEREDITO[o.veredito]}`} role="listitem">
              <span className="opo-l-pool">
                <Tks par={o.q.par} />
                <span>
                  <b>{o.q.par.join(" / ")}</b>
                  <small><RedeP r={o.q.rede} curto /> {o.q.dex} · {o.q.fee}</small>
                </span>
              </span>
              <span className="opo-l-ver"><span className={`opo-veredito ${TOM_VEREDITO[o.veredito]}`}>{o.veredito}</span></span>
              <span className="m" data-r="Taxas no mês"><b className="up">{sinal(o.mes.taxas * k)}</b><small>{usd((o.mes.taxas * k) / 30, (o.mes.taxas * k) / 30 < 10 ? 2 : 0)} por dia</small></span>
              <span className="m" data-r="Ganho da pool"><b className={o.mes.contraGuardar >= 0 ? "up" : "down"}>{sinal(o.mes.contraGuardar * k)}</b><small>na faixa {fm(o.mes.naFaixa, 0)}% do tempo</small></span>
              <span data-r="Risco"><span className={`tag ${TOM_RISCO[o.risco]}`}>{o.risco}</span></span>
              <span className="opo-l-motivo">{o.principal ? emDinheiro(o.principal.texto, k) : ""}</span>
              <span className="opo-l-ir" aria-hidden="true">›</span>
            </Link>
          ))}
        </div>
      )}

      {d && !carregando && (d.falhas.length > 0 || d.falhasRedes.length > 0) && (
        <div className="note w" style={{ marginTop: 12 }}>
          {d.falhasRedes.length > 0 && <>O Revert não respondeu para {d.falhasRedes.map((r) => REDES[r as Rede]?.nome ?? r).join(", ")}. </>}
          {d.falhas.length > 0 && <>Não deu para analisar {d.falhas.join(", ")} (sem histórico suficiente ou o Revert não respondeu). </>}
          Tente atualizar daqui a pouco.
        </div>
      )}
      <p className="opo-aviso">
        Leitura dos números, não recomendação de investimento. Pools com moedas pequenas podem cair muito de um dia para o outro: comece com pouco e só com dinheiro que aceita oscilar.
      </p>
    </section>
  );
}

export default function Descobrir({ loaderData: d }: Route.ComponentProps) {
  const ir = useNavigate();
  return (
    <>
      <div className="top">
        <div>
          <h1>Descobrir pools</h1>
          <div className="lb">Só Uniswap · BNB Chain, Polygon e Robinhood Chain · dados do Revert, últimos 7 dias · <Link to="/ajustes" className="mut">mudar em Ajustes</Link></div>
        </div>
        <div className="acts"><Atualizar prefixo="disc:" /></div>
      </div>
      <div className="filters">
        <Seg k="rede" op={[["", "Minhas redes"], ...(["bnb", "polygon", "robinhood"] as Rede[]).map((r) => [r, REDES[r].nome] as [string, string])]} />
        <Seg k="moedas" op={[["", "Só moedas da minha lista"], ["todas", "Todas as moedas"]]} />
      </div>
      {d.falhas.length > 0 && <div className="note w" style={{ marginBottom: 14 }}>O Revert não respondeu para {d.falhas.map((r) => REDES[r].nome).join(", ")}. Tente atualizar.</div>}

      <Oportunidades limite={d.limite} />

      <div className="desc-todas">
        <h2>Todas as pools</h2>
        <p className="dim">{d.total} pools com liquidez acima de {grande(d.liq)} e mais de {d.idade} dias, pela nota de 0 a 100. Clique numa pool para ver a análise.</p>
        <details className="avanc">
          <summary>Como a nota é feita</summary>
          <p className="dim">É a primeira peneira, só com os números da semana: quanto a pool rende em taxas em relação ao tamanho (giro, até 35 pontos), o rendimento anual sem exagero de vitrine (APR, até 25; acima de 150% perde ponto), a liquidez (até 20) e a segurança do par (até 20: moedas da sua lista, pool antiga e dólar com dólar pontuam mais).</p>
        </details>
      </div>

      <div className="filters" style={{ marginTop: 14 }}>
        <Seg k="dex" op={[["", "Uniswap v3 e v4"], ["uniswapv3", DEXS.uniswapv3], ["uniswapv4", DEXS.uniswapv4]]} />
        <Seg k="risco" op={[["", "Todos os riscos"], ...RISCOS.map((r) => [r, r] as [string, string])]} />
      </div>

      <div className="c tw">
        <table className="dense">
          <thead>
            <tr><th>Par<small>e a pool</small></th><th>Liquidez<Dica t="liquidez" /><small>na pool</small></th><th>Volume<small>7 dias</small></th><th>Taxas<small>7 dias</small></th><th>APR<Dica t="apr" /><small>ao ano</small></th><th>APR ativo<Dica texto="APR contando só o dinheiro que está dentro da faixa no momento. Mostra quanto rende quem está na faixa." /><small>na faixa</small></th><th>Giro<Dica texto="Taxas por dia divididas pela liquidez da pool (média da semana). Quanto maior, mais a pool paga para cada dólar aplicado." /><small>por dia</small></th><th>Idade</th><th>Risco<small>do par</small></th><th>Nota ▾<Dica texto="Nota do RaiaFi: giro (até 35), APR sem exagero (até 25), liquidez (até 20) e segurança do par (até 20). É leitura do passado, não promessa." /><small>0 a 100</small></th></tr>
          </thead>
          <tbody>
            {d.lista.map((q) => (
              <tr key={q.rede + q.endereco} className="click" onClick={() => ir(`/descobrir/${q.rede}/${q.protocolo}/${q.endereco}`)}>
                <td>
                  <div className="pairc">
                    <Tks par={q.par} />
                    <div><b>{q.par.join(" / ")}</b><small><span className="tag" style={{ height: 18, fontSize: 9.5 }}>{REDES[q.rede]?.curto ?? q.rede}</span>{q.dex} · {q.fee}{!q.aceitas && <span className="warn" title="Uma das moedas não está na sua lista de Ajustes">●</span>}</small></div>
                  </div>
                </td>
                <td className="m">{grande(q.tvl)}</td>
                <td className="m">{grande(q.volume7)}</td>
                <td className="m up">{grande(q.taxas7)}</td>
                <td className="m up">{fm(q.apr, 1)}%</td>
                <td className="m">{q.aprAtivo ? `${fm(q.aprAtivo, 1)}%` : "—"}</td>
                <td className="m">{fm(q.giro, 2)}%</td>
                <td className="m dim">{fm(q.idade, 0)} d</td>
                <td><span className={`tag ${rk(q.risco)}`}>{q.risco}</span></td>
                <td><Nota v={q.nota} /></td>
              </tr>
            ))}
            {d.lista.length === 0 && <tr><td colSpan={10} className="dim">Nenhuma pool passa nos filtros. Afrouxe a liquidez ou a idade mínima em Ajustes.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

import { useEffect, useState } from "react";
import { Link, useFetcher, useSearchParams } from "react-router";
import { Dica } from "~/components/Dica";
import type { Route } from "./+types/descobrir";
import type { loader as loaderOportunidades } from "./oportunidades";
import { Atualizar } from "~/components/Atualizar";
import { RedeP, Tks } from "~/components/Tokens";
import { lerAjustes } from "~/lib/config.server";
import { fm, grande } from "~/lib/formato";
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

const usd = (v: number, casas = 0) => `US$ ${Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas })}`;
const sinal = (v: number) => (Math.abs(v) < 0.5 ? usd(0) : `${v >= 0 ? "+" : "−"}${usd(v)}`);
const TOM_VEREDITO = { "Boa oportunidade": "up", Cuidado: "warn", Evite: "down" } as const;
const TOM_RISCO = { Baixo: "up", Médio: "warn", Alto: "down" } as const;
const ICONE = { up: "✓", warn: "!", down: "✕" } as const;

/** Troca os marcadores de dinheiro do servidor (valor para cada US$ 1.000) pelo valor digitado. */
const emDinheiro = (texto: string, k: number) =>
  texto.replace(/⟦([su])(-?[\d.]+)⟧/g, (_, tipo: string, v: string) => (tipo === "s" ? sinal(Number(v) * k) : usd(Number(v) * k)));

const PRAZOS = [7, 14, 30] as const;

function Oportunidades({ limite }: { limite: number }) {
  const [sp, setSp] = useSearchParams();
  const f = useFetcher<typeof loaderOportunidades>();
  // o valor fica só na tela: muda os números na hora, sem nova consulta (o resultado é proporcional ao valor)
  const [texto, setTexto] = useState(String(limite));
  const valor = Math.min(10_000_000, Math.max(0, Number(texto.replace(/\./g, "").replace(",", ".")) || 0));
  const k = valor / 1000;
  const diasUrl = Number(sp.get("dias"));
  const dias = (PRAZOS as readonly number[]).includes(diasUrl) ? diasUrl : 30;
  const filtro = new URLSearchParams();
  for (const c of ["rede", "moedas", "dias"]) if (sp.get(c)) filtro.set(c, sp.get(c)!);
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
          <p>
            O RaiaFi pega as pools Uniswap que mais pagaram na semana e testa cada uma no passado: como se você tivesse colocado o seu dinheiro há alguns dias, numa faixa em volta do preço daquele dia, e não mexesse mais. Assim dá para ver o que sobraria em dólar, contando taxas e a subida e descida das moedas.
          </p>
        </div>
        {d && !carregando && (
          <div className="opo-placar">
            {(["Boa oportunidade", "Cuidado", "Evite"] as const).map((v) => (
              <span key={v} className={`tag ${TOM_VEREDITO[v]}`}>{d.lista.filter((o) => o.veredito === v).length} {v === "Boa oportunidade" ? "boas" : v.toLowerCase()}</span>
            ))}
          </div>
        )}
      </div>

      <div className="opo-sim">
        <label>
          <span>Quanto você tem para investir</span>
          <span className="opo-valor">
            <i>US$</i>
            <input inputMode="numeric" value={texto} onChange={(e) => setTexto(e.target.value.replace(/[^\d.,]/g, "").slice(0, 12))} aria-label="Valor para investir, em dólares" />
          </span>
        </label>
        <div>
          <span>Por quantos dias</span>
          <div className="seg">
            {PRAZOS.map((p) => (
              <button
                key={p}
                type="button"
                className={dias === p ? "on" : ""}
                onClick={() => {
                  const n = new URLSearchParams(sp);
                  if (p === 30) n.delete("dias");
                  else n.set("dias", String(p));
                  setSp(n, { preventScrollReset: true, replace: true });
                }}
              >
                {p} dias
              </button>
            ))}
          </div>
        </div>
        <p>
          Os números de cada pool mudam para {usd(valor)} em {dias} dias. O teste olha para trás: mostra o que teria acontecido nos últimos {dias} dias (o Revert guarda até 30). Seu limite por pool em Ajustes é {usd(limite)}.
        </p>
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
        <div className="opo-lista">
          {d.lista.map((o) => (
            <article key={o.q.rede + o.q.endereco} className={`opo-card v-${TOM_VEREDITO[o.veredito]}`}>
              <header>
                <div className="opo-par">
                  <Tks par={o.q.par} />
                  <div>
                    <b>{o.q.par.join(" / ")}</b>
                    <div className="opo-meta"><RedeP r={o.q.rede} curto /><span>{o.q.dex} · taxa {o.q.fee}</span></div>
                  </div>
                </div>
                <div className="opo-selos">
                  <span className={`opo-veredito ${TOM_VEREDITO[o.veredito]}`}>{o.veredito}</span>
                  <span className={`tag ${TOM_RISCO[o.risco]}`}>Risco {o.risco.toLowerCase()}</span>
                </div>
              </header>

              {o.periodo ? (
                <div className="opo-numeros">
                  <div>
                    <span className="lb">Em {o.periodo.dias} dias<Dica texto="Seu valor montado no começo do período, numa faixa em volta do preço daquele dia, sem mexer depois. Conta taxas e a variação das moedas. É o passado: ajuda a escolher, mas não garante o futuro." /></span>
                    <b className={Math.abs(o.periodo.resultado * k) < 0.5 ? "dim" : o.periodo.resultado >= 0 ? "up" : "down"}>{usd(valor + o.periodo.resultado * k)}</b>
                    <small>era {usd(valor)}: {sinal(o.periodo.resultado * k)} ({fm(o.periodo.resultado / 10, 1)}%)</small>
                  </div>
                  <div>
                    <span className="lb">Taxas ganhas<Dica t="taxas" /></span>
                    <b className="up">{sinal(o.periodo.taxas * k)}</b>
                    <small>cerca de {usd((o.periodo.taxas * k) / Math.max(1, o.periodo.dias), (o.periodo.taxas * k) / Math.max(1, o.periodo.dias) < 10 ? 2 : 0)} por dia</small>
                  </div>
                  <div>
                    <span className="lb">Subida e descida das moedas</span>
                    <b className={Math.abs(o.periodo.moedas * k) < 0.5 ? "dim" : o.periodo.moedas >= 0 ? "up" : "down"}>{sinal(o.periodo.moedas * k)}</b>
                    <small>já com a perda por estar na pool</small>
                  </div>
                  <div>
                    <span className="lb">Faixa sugerida<Dica t="faixa" /></span>
                    <b>±{fm(o.larguraPct, o.larguraPct < 1 ? 1 : 0)}%</b>
                    <small className={o.periodo.naFaixa >= 60 ? "" : "warn"}>na faixa {fm(o.periodo.naFaixa, 0)}% do tempo</small>
                  </div>
                </div>
              ) : (
                <div className="note w" style={{ margin: "14px 0" }}>O Revert não conseguiu testar esta pool em {dias} dias. O veredito abaixo vale pelo teste do último mês.</div>
              )}

              <ul className="opo-motivos">
                {o.motivos.map((m, i) => (
                  <li key={i} className={`m-${m.tom}`}><i aria-hidden="true">{ICONE[m.tom]}</i><span>{emDinheiro(m.texto, k)}</span></li>
                ))}
              </ul>

              <footer>
                <div className="opo-quanto">
                  <div>
                    <span className="lb">Quanto colocar</span>
                    <p>
                      O RaiaFi sugere até <b>{usd(o.sugerido)}</b> nesta pool{o.risco === "Alto" ? <>: metade do seu limite por pool ({usd(o.limite)}), porque o risco é alto</> : <>, o seu limite por pool</>}.
                      {valor > o.sugerido + 0.5 && <> <b className="warn">Os {usd(valor)} que você digitou passam disso.</b></>}
                    </p>
                  </div>
                  <div>
                    <span className="lb">Se der errado</span>
                    {o.piorCaso.moeda === "o par" ? (
                      <p>
                        O risco aqui é um dos dólares digitais perder o valor de US$ 1. Se um deles valer {fm(o.piorCaso.queda, 0)}% menos, os {usd(valor)} virariam cerca de <b className="down">{usd(valor * (1 - o.piorCaso.perdeFracao))}</b>: perda de {usd(valor * o.piorCaso.perdeFracao)}.
                      </p>
                    ) : (
                    <p>
                      Se {o.piorCaso.moeda} cair {fm(o.piorCaso.queda, 0)}%{o.piorCaso.queda === o.tombo ? " (o pior tombo do último mês)" : " (o quanto ela costuma oscilar num mês)"}, os {usd(valor)} virariam cerca de <b className="down">{usd(valor * (1 - o.piorCaso.perdeFracao))}</b>, antes das taxas: perda de {usd(valor * o.piorCaso.perdeFracao)}.
                    </p>
                    )}
                  </div>
                </div>
                <button type="button" className="b g sm" disabled title="Montar pela MetaMask chega na fase 5, depois de tudo que é só leitura.">Montar · chega na fase 5</button>
              </footer>
            </article>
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

      <div className="c" style={{ marginTop: 22 }}>
        <div className="score">
          <div>
            <h3 style={{ marginBottom: 10 }}>Todas as pools e a nota de 0 a 100</h3>
            <p>A nota é a primeira peneira, feita só com os números da semana: quanto a pool rende em taxas em relação ao tamanho (giro), o rendimento anual sem exagero de vitrine (APR acima de 150% perde ponto), a profundidade e a segurança do par (moedas da sua lista, pool antiga e dólar com dólar pontuam mais). As de nota mais alta vão para o teste do último mês, lá em cima.</p>
            <p className="dim" style={{ fontSize: 12.5 }}>{d.total} pools com liquidez acima de {grande(d.liq)} e mais de {d.idade} dias.</p>
          </div>
          <div className="crit">
            {[["Giro de taxas · até 35", 88], ["APR sustentável · até 25", 64], ["Profundidade · até 20", 52], ["Segurança do par · até 20", 70]].map(([t, w]) => (
              <div key={t}><div className="lb">{t}</div><div className="bar"><span style={{ width: `${w}%` }} /></div></div>
            ))}
          </div>
        </div>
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
              <tr key={q.rede + q.endereco}>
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

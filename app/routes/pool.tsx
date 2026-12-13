import { data as resposta, Link } from "react-router";
import type { Route } from "./+types/pool";
import { Acao } from "~/components/Acao";
import { Atualizar } from "~/components/Atualizar";
import { Dica } from "~/components/Dica";
import { ListaConferencia } from "~/components/Conferencia";
import { tempoNaFaixa } from "~/lib/avisos.server";
import { listarCarteiras, listarOcultas } from "~/lib/config.server";
import { TEXTO_STATUS } from "~/components/PoolCartao";
import { RedeP, Tk, Tks } from "~/components/Tokens";
import { Velas } from "~/components/Velas";
import { classe, data, duracao, fm, pct, preco, sinal, usd } from "~/lib/formato";
import { DEXS, ehRede, REDES } from "~/lib/redes";
import { conferir, detalheDaPosicao, eventos, montarPosicao, velas } from "~/lib/revert/dados.server";

export const meta = ({ loaderData: d }: Route.MetaArgs) => [{ title: `${d ? d.p.par.join("/") : "Pool"} · RaiaFi` }];

export async function loader({ params }: Route.LoaderArgs) {
  const { rede, protocolo, id } = params;
  if (!ehRede(rede) || !(protocolo in DEXS) || !/^\d{1,12}$/.test(id)) throw resposta("Endereço de pool inválido", { status: 404 });
  const det = await detalheDaPosicao(rede, protocolo, id);
  const p = montarPosicao(det.dados);
  p.oculta = listarOcultas().has(p.chave);
  let grafico: Awaited<ReturnType<typeof velas>> = null;
  let semGrafico = "";
  try {
    grafico = await velas(p, 720);
    if (!grafico) semGrafico = p.temHistorico ? "O Revert não tem velas desta pool agora." : `O Revert ainda não dá histórico de preço para ${p.dex}.`;
  } catch {
    semGrafico = "Não deu para ler o histórico de preço agora.";
  }
  return { p: { ...p, fluxos: [] }, conf: conferir(p), ev: eventos(p), grafico, semGrafico, tempo: tempoNaFaixa(p, grafico), carteira: carteiraDoRevert(p.dono), em: det.em, velho: det.velho };
}

/** A carteira observada dona da posição; se a dona for um contrato (ex.: auto-compound), a primeira observada. */
function carteiraDoRevert(dono: string) {
  const cs = listarCarteiras().map((c) => c.endereco);
  return cs.find((c) => c === dono?.toLowerCase()) ?? cs[0] ?? dono;
}

const COR_EV: Record<string, string> = { "Montagem inicial": "var(--tx)", Aporte: "var(--pri)", Retirada: "var(--warn)", "Coleta de taxas": "var(--up)", Reinvestimento: "var(--up)" };

export default function Pool({ loaderData: d }: Route.ComponentProps) {
  const { p, ev, grafico } = d;
  const [t, txt] = TEXTO_STATUS[p.status];
  const exp = REDES[p.rede]?.explorador;
  const tot0 = p.tokens.t0.usd + p.tokens.t1.usd || 1;
  const comp = p.inverter ? [p.tokens.t1, p.tokens.t0] : [p.tokens.t0, p.tokens.t1];
  const ritmo = p.idadeDias > 0 ? p.taxasTotais / p.idadeDias : 0;
  return (
    <>
      <Link to="/pools" className="back"><svg width="14" height="14" style={{ stroke: "currentColor", fill: "none", strokeWidth: 2 }}><use href="#i-volta" /></svg>Minhas posições</Link>
      <div className="top" style={{ alignItems: "center" }}>
        <Tks par={p.par} />
        <div>
          <h1 style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>{p.par.join(" / ")} <span className="tag">{p.dex.replace("PancakeSwap", "Pancake")}</span><span className="tag">{p.fee}</span></h1>
          <div style={{ display: "flex", gap: 10, marginTop: 6, alignItems: "center", flexWrap: "wrap" }}>
            <RedeP r={p.rede} />
            <span className={`tag ${p.status === "in" ? "up" : p.status === "fechada" ? "" : "warn"}`}>{t.replace(".", "")}</span>
            <span className="dim m" style={{ fontSize: 12 }}>posição #{p.id}</span>
          </div>
        </div>
        <div className="acts">
          <Atualizar prefixo={`det:${p.rede}:${p.protocolo}:${p.id}`} />
          <Acao o={p.oculta ? "mostrar" : "ocultar"} campos={{ chave: p.chave }} className="b g" titulo={p.oculta ? "Voltar a contar esta pool nos totais" : "Tira dos totais e do Painel; continua na carteira"}>
            {p.oculta ? "Mostrar nos totais" : "Ocultar"}
          </Acao>
          <a className="b g" href={`https://revert.finance/account/${d.carteira}`} target="_blank" rel="noreferrer noopener" title={`Abre a carteira no site do Revert; procure a posição #${p.id}`}>Ver no Revert ↗</a>
          <button className="b g" disabled title="Chega depois das fases só de leitura, assinando na MetaMask">Remontar</button>
          <button className="b g" disabled title="Chega depois das fases só de leitura">Aumentar</button>
          <button className="b g" disabled title="Chega depois das fases só de leitura">Retirar parte</button>
        </div>
      </div>
      {p.oculta && <div className="note w" style={{ marginBottom: 14 }}>Esta pool está <b>oculta</b>: não entra nos totais nem aparece no Painel.</div>}
      {d.velho && <div className="note w" style={{ marginBottom: 14 }}>O Revert não respondeu; mostrando a leitura de {new Date(d.em).toLocaleString("pt-BR")}.</div>}

      <div className="precos">
        <div><div className="lb">Faixa<Dica t="faixa" /></div><div className="v">{preco(p.min)} <small>a</small> {preco(p.max)}</div><p>{p.par[1]} por 1 {p.par[0]} · ±{fm(p.largura, 1)}% em torno do preço de agora</p></div>
        <div><div className="lb">Preço agora</div><div className="v">{preco(p.agora)}<small>{p.par[1]}</small></div><p>{p.status === "out" ? "fora da faixa" : `a ${fm(p.distBorda, 2)}% da borda mais perto`}</p></div>
      </div>
      <div className="stat5">
        <div><div className="lb">Na pool há<Dica t="idade" /></div><b>{duracao(p.idadeDias)}</b></div>
        <div><div className="lb">Investido<Dica t="investido" /></div><b>{usd(p.investido)}</b>{p.retiradas > 0 && <p>retirado {usd(p.retiradas)}</p>}</div>
        <div><div className="lb">Vale agora<Dica t="naPool" /></div><b>{usd(p.valor)}</b></div>
        <div><div className="lb">Resultado<Dica t="resultado" /></div><b className={classe(p.resultado)}>{sinal(p.resultado)}</b><p>{pct(p.resultadoPct)} · gás {usd(p.gas)}</p></div>
        <div><div className="lb">Taxas geradas pela pool<Dica t="taxas" /></div><b className="up">{usd(p.taxasTotais)}</b></div>
      </div>

      <div className={`robot-now ${p.status === "in" ? "" : "w"}`} style={{ marginTop: 18 }}>
        <span className="d" />
        <div>
          <div className="lb">Situação agora</div>
          <b>{t}</b>
          <p>{txt}</p>
          {d.tempo && (
            <p className="tempo-faixa">
              <b>{fm(d.tempo.pct, 0)}% do tempo na faixa<Dica t="tempoFaixa" /></b>
              <span className="dim">
                {d.tempo.fonte === "velas"
                  ? `pelas velas de 1 h do Revert desde ${new Date(d.tempo.desde).toLocaleDateString("pt-BR")}`
                  : `por ${d.tempo.n} leituras do RaiaFi desde ${new Date(d.tempo.desde).toLocaleDateString("pt-BR")} (o Revert não tem histórico desta pool)`}
              </span>
            </p>
          )}
          <small>Robô desligado nesta fase: o RaiaFi só observa. Reinvestir automático no Revert: {p.autoCompound ? "ligado" : "desligado"}.</small>
        </div>
      </div>

      <div className="main-side">
        <div className="stack">
          <div className="c">
            <h3>Preço e faixa</h3>
            {grafico ? (
              <div className="chart-box">
                <div className="ch"><span className="lb">Velas de 1 h · últimos {Math.round(grafico.length / 24)} dias · Revert</span></div>
                <Velas
                  velas={grafico}
                  faixa={{ min: p.min, max: p.max }}
                  marcas={[
                    { v: p.max, txt: "máx", cor: "#3DD68C" },
                    { v: p.agora, txt: "agora", cor: "#E8EEF2", tc: "#090C0F" },
                    { v: p.min, txt: "mín", cor: "#3DD68C" },
                  ]}
                />
              </div>
            ) : (
              <div className="note" style={{ marginTop: 14 }}>{d.semGrafico}</div>
            )}
          </div>
          <div className="c">
            <h3 style={{ marginBottom: 16 }}>Histórico</h3>
            {ev.length === 0 ? <p className="dim" style={{ margin: 0 }}>Sem eventos registrados.</p> : (
              <ul className="tl">
                {ev.map((e, i) => (
                  <li key={i} style={{ "--c": COR_EV[e.tipo] ?? "var(--mut)" } as React.CSSProperties}>
                    <b>{e.tipo}</b>
                    <time>{data(e.quando)}</time>
                    <p>
                      {e.texto}
                      {e.gas > 0 && ` · gás ${usd(e.gas)}`}
                      {e.tx && exp && <> · <a href={`${exp}/tx/${e.tx}`} target="_blank" rel="noreferrer noopener" className="mut">transação ↗</a></>}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className="stack">
          <div className="c">
            <div className="ch"><h3>Posição</h3><span className="r lb">na pool há {duracao(p.idadeDias)}</span></div>
            <div className="m" style={{ font: "600 28px var(--mono)" }}>{usd(p.valor)}</div>
            <div className="comp">
              {comp.map((c, i) => <span key={i} style={{ width: `${(c.usd / tot0) * 100}%`, "--c": i ? "var(--pri)" : "#F08A3C" } as React.CSSProperties} />)}
            </div>
            <div className="trilho-l" style={{ marginTop: 0 }}>
              <span>{comp[0].simbolo} {fm((comp[0].usd / tot0) * 100, 1)}%</span>
              <span>{fm((comp[1].usd / tot0) * 100, 1)}% {comp[1].simbolo}</span>
            </div>
            <div className="lines" style={{ marginTop: 12 }}>
              {comp.map((c) => (
                <div key={c.simbolo}><span style={{ display: "flex", gap: 8, alignItems: "center" }}><Tk s={c.simbolo} />{c.simbolo}</span><b>{fm(c.qtd, c.qtd >= 100 ? 2 : 6)}</b></div>
              ))}
            </div>
          </div>
          <div className="c">
            <h3 style={{ marginBottom: 14 }}>Taxas geradas pela pool</h3>
            <div className="fee2">
              <div className="hl"><div className="lb">Aguardando coleta<Dica t="aColetar" /></div><b className="up">{usd(p.aguardando)}</b></div>
              <div><div className="lb">Coletadas</div><b className="up">{usd(p.coletadas)}</b></div>
            </div>
            <div className="lines">
              <div><span>Total de taxas</span><b>{usd(p.taxasTotais)}</b></div>
              <div><span>Gás pago<Dica t="gas" /></span><b>{usd(p.gas)}{p.taxasTotais > 0 && ` · ${fm((p.gas / p.taxasTotais) * 100, 2)}% das taxas`}</b></div>
              <div><span>Ritmo até agora<Dica t="ritmo" /></span><b>{usd(ritmo)} por dia</b></div>
              <div><span>Em um ano, neste ritmo</span><b>{p.investido > 0 ? `${fm(((ritmo * 365) / p.investido) * 100, 1)}%` : "—"}</b></div>
            </div>
          </div>
          <div className="c vs" style={{ borderLeftColor: p.contraGuardar >= 0 ? "var(--up)" : "var(--down)" }}>
            <div className="lb">Ganho da pool<Dica t="contraGuardar" /></div>
            <div className={`big ${classe(p.contraGuardar)}`}>{sinal(p.contraGuardar)}</div>
            <p className="dim" style={{ margin: 0, fontSize: 12.5 }}>Taxas {usd(p.taxasTotais)} menos {usd(Math.max(0, p.taxasTotais - p.contraGuardar))} de perda com a mudança de preço. {p.contraGuardar >= 0 ? "As taxas cobriram a perda: a pool está valendo a pena." : "Por enquanto as taxas não cobriram a perda."}</p>
          </div>
          <div className="c">
            <div className="ch">
              <h3>Conferência dos números</h3>
              <span className={`r tag ${d.conf.every((x) => x.ok) ? "up" : "warn"}`}>{d.conf.filter((x) => x.ok).length} de {d.conf.length}</span>
            </div>
            <ListaConferencia c={d.conf} />
          </div>
        </div>
      </div>
    </>
  );
}

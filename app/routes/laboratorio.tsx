import { useEffect, useState } from "react";
import { Form, Link, useFetcher, useSearchParams } from "react-router";
import type { Route } from "./+types/laboratorio";
import type { loader as loaderTeste } from "./laboratorio-teste";
import { Atualizar } from "~/components/Atualizar";
import { Dica } from "~/components/Dica";
import { RedeP, Tks } from "~/components/Tokens";
import { Velas } from "~/components/Velas";
import { lerAjustes, listarCarteiras, listarOcultas } from "~/lib/config.server";
import { fm } from "~/lib/formato";
import { poolsUniswap } from "~/lib/oportunidades.server";
import { DEXS, REDES, type Rede } from "~/lib/redes";
import { posicoesMontadas } from "~/lib/revert/dados.server";

export const meta = () => [{ title: "Laboratório · RaiaFi" }];

/** Uma pool que dá para testar: rede, DEX, endereço e (se for sua) os ticks e a faixa em preço. */
type Opcao = { rede: Rede; dex: string; pool: string; fee: number; par: [string, string]; feeTxt: string; tl?: number; tu?: number; min?: number; max?: number; rotulo?: string };

export async function loader() {
  const aj = lerAjustes();
  const ocultas = listarOcultas();
  const lidas = await Promise.allSettled(listarCarteiras().map((c) => posicoesMontadas(c.endereco, aj.redes, ocultas)));
  const suas: Opcao[] = lidas
    .flatMap((l) => (l.status === "fulfilled" ? l.value.posicoes : []))
    .filter((p) => !p.oculta && p.status !== "fechada" && (p.protocolo === "uniswapv3" || p.protocolo === "uniswapv4"))
    .map((p) => ({ rede: p.rede, dex: p.protocolo, pool: p.pool.toLowerCase(), fee: p.feeTier, par: p.par, feeTxt: p.fee, tl: p.ticks.baixo, tu: p.ticks.alto, min: p.min, max: p.max, rotulo: `sua #${p.id}` }));
  let doDescobrir: Opcao[] = [];
  try {
    const { todas } = await poolsUniswap(aj.redes, new Set(aj.moedas), aj.liqMinima, aj.idadeMinimaDias);
    doDescobrir = todas
      .filter((q) => q.aceitas && q.tvl >= 100_000 && q.idade >= 30)
      .sort((a, b) => b.nota - a.nota)
      .slice(0, 8)
      .map((q) => ({ rede: q.rede, dex: q.protocolo, pool: q.endereco.toLowerCase(), fee: q.feeTier, par: q.par, feeTxt: q.fee }));
  } catch {
    doDescobrir = [];
  }
  return { suas, doDescobrir, limite: Math.round((aj.capitalMax * aj.porPoolPct) / 100), perda: aj.perdaPosicaoPct };
}

const usd = (v: number) => `US$ ${Math.abs(v).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}`;
const sinal = (v: number) => (Math.abs(v) < 0.5 ? usd(0) : `${v >= 0 ? "+" : "−"}${usd(v)}`);
const cor = (v: number) => (Math.abs(v) < 0.5 ? "dim" : v >= 0 ? "up" : "down");

function urlDe(o: Pick<Opcao, "rede" | "dex" | "pool" | "fee" | "tl" | "tu">) {
  const n = new URLSearchParams({ rede: o.rede, dex: o.dex, pool: o.pool, fee: String(o.fee) });
  if (o.tl !== undefined && o.tu !== undefined) {
    n.set("tl", String(o.tl));
    n.set("tu", String(o.tu));
  }
  return n;
}

function Chip({ o, atual }: { o: Opcao; atual: boolean }) {
  return (
    <Link to={`?${urlDe(o)}`} preventScrollReset className={`lab-chip ${atual ? "on" : ""}`}>
      <Tks par={o.par} />
      <span>
        <b>{o.par.join(" / ")}</b>
        <small><RedeP r={o.rede} curto /> {DEXS[o.dex]} · {o.feeTxt}{o.rotulo ? ` · ${o.rotulo}` : ""}</small>
      </span>
    </Link>
  );
}

export default function Laboratorio({ loaderData: d }: Route.ComponentProps) {
  const [sp] = useSearchParams();
  const f = useFetcher<typeof loaderTeste>();
  const [texto, setTexto] = useState(String(d.limite));
  const valor = Math.min(10_000_000, Math.max(0, Number(texto.replace(/\./g, "").replace(",", ".")) || 0));
  const k = valor / 1000;
  const chave = ["rede", "dex", "pool", "fee", "tl", "tu"].map((c) => `${c}=${sp.get(c) ?? ""}`).join("&");
  const escolhida = sp.get("pool");
  useEffect(() => {
    if (escolhida) f.load(`/laboratorio/teste?${urlDe({ rede: sp.get("rede") as Rede, dex: sp.get("dex") ?? "", pool: escolhida, fee: Number(sp.get("fee") ?? 0), tl: sp.get("tl") ? Number(sp.get("tl")) : undefined, tu: sp.get("tu") ? Number(sp.get("tu")) : undefined })}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  const r = f.data?.resultado ?? null;
  const carregando = !!escolhida && (f.state === "loading" || !f.data);
  const minha = d.suas.find((o) => o.pool === escolhida && String(o.tl) === sp.get("tl"));
  const [larg, setLarg] = useState<string>("10");
  const faixa = larg === "sua" && minha?.min && minha?.max ? { min: minha.min, max: minha.max } : r?.faixas[larg];

  return (
    <>
      <div className="top">
        <div>
          <h1>Laboratório</h1>
          <div className="lb">Teste de faixas com os dados reais dos últimos 30 dias · backtest do Revert · só leitura</div>
        </div>
        <div className="acts"><Atualizar prefixo="disc:" /></div>
      </div>

      <div className="c lab-escolha">
        <h3>Escolha uma pool para testar</h3>
        {d.suas.length > 0 && (
          <>
            <div className="lb" style={{ margin: "12px 0 8px" }}>Suas pools (testa também a sua faixa exata)</div>
            <div className="lab-chips">{d.suas.map((o) => <Chip key={o.pool + o.tl} o={o} atual={o.pool === escolhida && String(o.tl) === sp.get("tl")} />)}</div>
          </>
        )}
        {d.doDescobrir.length > 0 && (
          <>
            <div className="lb" style={{ margin: "14px 0 8px" }}>Melhores do Descobrir (moedas da sua lista)</div>
            <div className="lab-chips">{d.doDescobrir.map((o) => <Chip key={o.pool} o={o} atual={o.pool === escolhida && !sp.get("tl")} />)}</div>
          </>
        )}
        <details className="avanc" style={{ marginTop: 14 }}>
          <summary>Outra pool, pelo endereço</summary>
          <Form method="get" className="lab-form">
            <select name="rede" defaultValue={sp.get("rede") ?? "bnb"} aria-label="Rede">
              {(["bnb", "polygon", "robinhood"] as Rede[]).map((r) => <option key={r} value={r}>{REDES[r].nome}</option>)}
            </select>
            <select name="dex" defaultValue={sp.get("dex") ?? "uniswapv3"} aria-label="DEX">
              <option value="uniswapv3">Uniswap v3</option>
              <option value="uniswapv4">Uniswap v4</option>
            </select>
            <input name="pool" placeholder="0x… endereço da pool (v3) ou id da pool (v4)" pattern="0x[0-9a-fA-F]{40}([0-9a-fA-F]{24})?" required aria-label="Endereço da pool" />
            <button className="b sm">Testar</button>
          </Form>
        </details>
      </div>

      {!escolhida ? (
        <div className="note" style={{ marginTop: 14 }}>Escolha uma pool acima. O teste leva de 20 a 40 segundos na primeira vez (são cerca de 20 consultas ao Revert) e fica guardado por uma hora.</div>
      ) : carregando ? (
        <div className="opo-esp" style={{ marginTop: 14 }}>
          <span className="girando" aria-hidden="true" />
          <div><b>Testando cada faixa montada há 7, 14, 21 e 30 dias…</b><div className="dim">Na primeira vez leva até 40 segundos.</div></div>
        </div>
      ) : f.data?.erro || !r ? (
        <div className="note w" style={{ marginTop: 14 }}>{f.data?.erro ?? "Não deu para testar essa pool."}</div>
      ) : (
        <>
          <div className="opo-sim" style={{ marginTop: 14 }}>
            <label>
              <span>Quanto você colocaria</span>
              <span className="opo-valor"><i>US$</i><input inputMode="numeric" value={texto} onChange={(e) => setTexto(e.target.value.replace(/[^\d.,]/g, "").slice(0, 12))} aria-label="Valor, em dólares" /></span>
            </label>
            <p>
              <b className="mut">{r.par.join(" / ")}</b> · {REDES[r.pool.rede as Rede]?.nome} · {DEXS[r.pool.protocolo]}. "Em 30 dias" é a faixa montada há 30 dias em volta do preço daquele dia, parada até hoje, sem remontar. "Partidas" repete o teste montando há 7, 14 e 21 dias.
              Os valores estão em {usd(valor)}; seu limite por pool é {usd(d.limite)}.
            </p>
          </div>

          <div className="c tw" style={{ marginTop: 14 }}>
            <table className="dense lab-tab">
              <thead>
                <tr>
                  <th>Faixa<small>clique para ver</small></th>
                  <th>Em {r.dias} dias<Dica texto="O que o seu valor teria virado: taxas mais a subida ou descida das moedas." /></th>
                  <th>Taxas</th>
                  <th>Moedas</th>
                  <th>Contra só guardar<Dica t="contraGuardar" /></th>
                  <th>Na faixa<Dica t="tempoFaixa" /></th>
                  <th>Partidas<Dica texto="A mesma faixa montada há 7, 14, 21 e 30 dias, em volta do preço daquele dia, até hoje. Verde: ganhou de só guardar as moedas." /></th>
                  <th>Selo<Dica texto={`Validada: ganhou de só guardar no mês e em pelo menos 3 das 4 partidas (7, 14, 21 e 30 dias), e o resultado do mês não passou do seu limite de perda por pool (−${d.perda}%).`} /></th>
                </tr>
              </thead>
              <tbody>
                {r.linhas.map((l) => {
                  const id = l.fixa ? "sua" : String(l.largura);
                  return (
                    <tr key={id} className={`click ${larg === id ? "sel" : ""}`} onClick={() => setLarg(id)}>
                      <td><button type="button" className="lab-faixa" onClick={() => setLarg(id)}>{l.fixa ? "Sua faixa atual" : `±${l.largura}%`}</button></td>
                      <td className={`m ${cor(l.mes.resultado * k)}`}><b>{usd(valor + l.mes.resultado * k)}</b><small className="dim"> {sinal(l.mes.resultado * k)}</small></td>
                      <td className="m up">{sinal(l.mes.taxas * k)}</td>
                      <td className={`m ${cor(l.mes.moedas * k)}`}>{sinal(l.mes.moedas * k)}</td>
                      <td className={`m ${cor(l.mes.contraGuardar * k)}`}>{sinal(l.mes.contraGuardar * k)}</td>
                      <td className="m">{fm(l.mes.naFaixa, 0)}%</td>
                      <td>
                        <span className="lab-sem" title={l.janelas.map((s) => `montada há ${s.dias} dias: ${sinal(s.contraGuardar * k)} contra só guardar`).join("\n")}>
                          {l.janelas.map((s) => <i key={s.dias} className={s.contraGuardar > 0 ? "ok" : "no"} />)}
                          <small className="dim">{l.bateu} de {l.janelas.length}</small>
                        </span>
                      </td>
                      <td>{l.validada ? <span className="tag up" title={l.motivo}>validada</span> : <span className="tag" title={l.motivo}>não validada</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="lab-motivos">
              {r.linhas.map((l) => (
                <div key={l.fixa ? "sua" : l.largura}><b>{l.fixa ? "Sua faixa" : `±${l.largura}%`}:</b> <span className={l.validada ? "up" : "dim"}>{l.motivo}</span></div>
              ))}
            </div>
          </div>

          {r.velas.length > 0 && faixa && (
            <div className="c" style={{ marginTop: 14 }}>
              <h3>Preço do último mês e a faixa {larg === "sua" ? "da sua posição" : `de ±${larg}% em volta do preço de hoje`}</h3>
              <div className="chart-box">
                <div className="ch"><span className="lb">Velas de 1 h · {r.par.join(" / ")} · Revert</span></div>
                <Velas
                  velas={r.velas}
                  faixa={faixa}
                  marcas={[
                    { v: faixa.max, txt: "máx", cor: "#3DD68C" },
                    { v: r.agora, txt: "agora", cor: "#E8EEF2", tc: "#090C0F" },
                    { v: faixa.min, txt: "mín", cor: "#3DD68C" },
                  ]}
                />
              </div>
            </div>
          )}

          <p className="opo-aviso">
            Teste no passado, não promessa: 30 dias é pouco e o mercado muda. Aqui as faixas ficam paradas; testar regras de remontagem automática é a próxima parte do Laboratório.
          </p>
        </>
      )}
    </>
  );
}

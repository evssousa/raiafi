// Página de uma pool de Descobrir: gráfico do último mês com a faixa sugerida, o teste no passado,
// todos os motivos do veredito, quanto colocar e o que acontece se der errado. Só leitura.
import { Suspense } from "react";
import { Await, Link } from "react-router";
import type { Route } from "./+types/descobrir-pool";
import { Dica } from "~/components/Dica";
import { RedeP, Tks } from "~/components/Tokens";
import { Velas } from "~/components/Velas";
import { lerAjustes } from "~/lib/config.server";
import { fm, grande } from "~/lib/formato";
import { emDinheiro, ICONE, sinal, TOM_RISCO, TOM_VEREDITO, usd } from "~/lib/oportunidade-tela";
import { analisar, graficoDaPool, poolDeDescobrir } from "~/lib/oportunidades.server";
import { ehRede } from "~/lib/redes";
import { DEXS_DESCOBRIR } from "~/lib/revert/dados.server";

export const meta = ({ loaderData: d }: Route.MetaArgs) => [{ title: `${d?.q ? d.q.par.join(" / ") : "Pool"} · Descobrir · RaiaFi` }];

export async function loader({ params }: Route.LoaderArgs) {
  const { rede, dex } = params;
  const pool = params.pool.toLowerCase();
  // só o que o RaiaFi acompanha: rede da lista, Uniswap v3/v4, endereço (v3) ou id de pool (v4)
  if (!ehRede(rede) || !(DEXS_DESCOBRIR as readonly string[]).includes(dex) || !/^0x([0-9a-f]{40}|[0-9a-f]{64})$/.test(pool)) return { q: null, limite: 0, analise: null, grafico: null };
  const aj = lerAjustes();
  const limite = Math.round((aj.capitalMax * aj.porPoolPct) / 100) || 1000;
  const q = await poolDeDescobrir(rede, dex, pool).catch(() => null);
  if (!q) return { q: null, limite, analise: null, grafico: null };
  // as duas partes demoram (várias consultas ao Revert): a página abre e elas chegam quando ficam prontas
  return {
    q,
    limite,
    analise: analisar(q, 30).catch((e) => { console.error("RaiaFi: análise da pool falhou", e); return null; }),
    grafico: graficoDaPool(q).catch(() => null),
  };
}

function Esperando({ txt }: { txt: string }) {
  return (
    <div className="opo-esp">
      <span className="girando" aria-hidden="true" />
      <div><b>{txt}</b><div className="dim">Na primeira vez leva até meio minuto.</div></div>
    </div>
  );
}

export default function DescobrirPool({ loaderData: d }: Route.ComponentProps) {
  if (!d.q) {
    return (
      <>
        <Link to="/descobrir" className="voltar">‹ Descobrir</Link>
        <div className="note w" style={{ marginTop: 14 }}>Essa pool não está entre as que o RaiaFi acompanha (Uniswap nas suas redes, com liquidez e idade mínimas). Volte ao Descobrir e escolha outra.</div>
      </>
    );
  }
  const q = d.q;
  const k = d.limite / 1000;
  return (
    <>
      <Link to="/descobrir" className="voltar">‹ Descobrir</Link>
      <div className="top dp-top">
        <div className="opo-par">
          <Tks par={q.par} />
          <div>
            <h1>{q.par.join(" / ")}</h1>
            <div className="opo-meta"><RedeP r={q.rede} curto /><span>{q.dex} · taxa {q.fee} · pool com {fm(q.idade, 0)} dias</span></div>
          </div>
        </div>
        <Suspense fallback={null}>
          <Await resolve={d.analise}>
            {(a) => a && (
              <div className="opo-selos">
                <span className={`opo-veredito ${TOM_VEREDITO[a.veredito]}`}>{a.veredito}</span>
                <span className={`tag ${TOM_RISCO[a.risco]}`}>Risco {a.risco.toLowerCase()}</span>
              </div>
            )}
          </Await>
        </Suspense>
      </div>

      <div className="dp-semana">
        <div><span className="lb">Liquidez<Dica t="liquidez" /></span><b>{grande(q.tvl)}</b></div>
        <div><span className="lb">Volume em 7 dias</span><b>{grande(q.volume7)}</b></div>
        <div><span className="lb">Taxas em 7 dias</span><b className="up">{grande(q.taxas7)}</b></div>
        <div><span className="lb">APR<Dica t="apr" /></span><b>{fm(q.apr, 1)}%</b></div>
        <div><span className="lb">Nota<Dica texto="Primeira peneira do RaiaFi, com os números da semana: giro de taxas (até 35), APR sem exagero (até 25), liquidez (até 20) e segurança do par (até 20)." /></span><b>{q.nota} de 100</b></div>
      </div>

      <Suspense fallback={<Esperando txt="Testando a pool no último mês…" />}>
        <Await resolve={d.analise}>
          {(a) => !a ? (
            <div className="note w">O Revert não tem histórico suficiente dessa pool (menos de 10 dias) ou não respondeu. Tente atualizar daqui a pouco.</div>
          ) : (
            <>
              <div className="c dp-bloco">
                <div className="ch">
                  <h3>Preço do último mês e a faixa sugerida (±{fm(a.larguraPct, a.larguraPct < 1 ? 1 : 0)}%)</h3>
                </div>
                <Suspense fallback={<Esperando txt="Carregando o gráfico…" />}>
                  <Await resolve={d.grafico}>
                    {(g) => g ? (
                      <Velas
                        velas={g.velas}
                        faixa={{ min: g.agora / (1 + a.larguraPct / 100), max: g.agora * (1 + a.larguraPct / 100) }}
                        marcas={[
                          { v: g.agora * (1 + a.larguraPct / 100), txt: "máx", cor: "#3DD68C" },
                          { v: g.agora, txt: "agora", cor: "#E8EEF2", tc: "#090C0F" },
                          { v: g.agora / (1 + a.larguraPct / 100), txt: "mín", cor: "#3DD68C" },
                        ]}
                      />
                    ) : <div className="dim">Sem gráfico para essa pool.</div>}
                  </Await>
                </Suspense>
                <p className="dim dp-legenda">Velas de 1 hora: preço de {q.par[0]} em {q.par[1]}. A faixa verde é a sugerida em volta do preço de agora: enquanto o preço fica dentro dela, a pool paga taxas.</p>
              </div>

              <div className="c dp-bloco">
                <h3>Se você tivesse colocado {usd(d.limite)} há 30 dias</h3>
                <p className="dim" style={{ margin: "4px 0 0" }}>{usd(d.limite)} é o seu limite por pool em Ajustes. Para outro valor ou prazo, use a <Link to="/laboratorio" className="up">calculadora do Laboratório</Link>.</p>
                <div className="opo-numeros">
                  <div>
                    <span className="lb">Valor no fim<Dica texto="Seu valor montado há 30 dias numa faixa em volta do preço daquele dia, sem mexer depois. Conta taxas e a subida ou descida das moedas. É o passado: ajuda a escolher, mas não garante o futuro." /></span>
                    <b className={Math.abs(a.mes.resultado * k) < 0.5 ? "dim" : a.mes.resultado >= 0 ? "up" : "down"}>{usd(d.limite + a.mes.resultado * k)}</b>
                    <small>{sinal(a.mes.resultado * k)} ({fm(a.mes.resultado / 10, 1)}%)</small>
                  </div>
                  <div>
                    <span className="lb">Taxas ganhas<Dica t="taxas" /></span>
                    <b className="up">{sinal(a.mes.taxas * k)}</b>
                    <small>cerca de {usd((a.mes.taxas * k) / 30, (a.mes.taxas * k) / 30 < 10 ? 2 : 0)} por dia</small>
                  </div>
                  <div>
                    <span className="lb">Ganho da pool<Dica t="contraGuardar" /></span>
                    <b className={a.mes.contraGuardar >= 0 ? "up" : "down"}>{sinal(a.mes.contraGuardar * k)}</b>
                    <small>taxas menos a perda com o preço</small>
                  </div>
                  <div>
                    <span className="lb">Na faixa<Dica t="tempoFaixa" /></span>
                    <b>{fm(a.mes.naFaixa, 0)}%</b>
                    <small className={a.mes.naFaixa >= 60 ? "" : "warn"}>do tempo</small>
                  </div>
                </div>
              </div>

              <div className="c dp-bloco">
                <h3>Por que "{a.veredito}"</h3>
                <ul className="opo-motivos" style={{ marginTop: 12 }}>
                  {a.motivos.map((m, i) => (
                    <li key={i} className={`m-${m.tom}`}><i aria-hidden="true">{ICONE[m.tom]}</i><span>{emDinheiro(m.texto, k)}</span></li>
                  ))}
                </ul>
              </div>

              <div className="c dp-bloco">
                <div className="opo-quanto">
                  <div>
                    <span className="lb">Quanto colocar</span>
                    <p>
                      O RaiaFi sugere até <b>{usd(a.sugerido)}</b> nesta pool{a.risco === "Alto" ? <>: metade do seu limite por pool ({usd(a.limite)}), porque o risco é alto</> : <>, o seu limite por pool</>}.
                    </p>
                  </div>
                  <div>
                    <span className="lb">Se der errado</span>
                    {a.piorCaso.moeda === "o par" ? (
                      <p>O risco aqui é um dos dólares digitais perder o valor de US$ 1. Se um deles valer {fm(a.piorCaso.queda, 0)}% menos, os {usd(d.limite)} virariam cerca de <b className="down">{usd(d.limite * (1 - a.piorCaso.perdeFracao))}</b>.</p>
                    ) : (
                      <p>Se {a.piorCaso.moeda} cair {fm(a.piorCaso.queda, 0)}%{a.piorCaso.queda === a.tombo ? " (o pior tombo do último mês)" : " (o quanto ela costuma oscilar num mês)"}, os {usd(d.limite)} virariam cerca de <b className="down">{usd(d.limite * (1 - a.piorCaso.perdeFracao))}</b>, antes das taxas.</p>
                    )}
                  </div>
                </div>
                <div style={{ marginTop: 14 }}><button type="button" className="b g sm" disabled title="Montar pela MetaMask chega na fase 5, depois de tudo que é só leitura.">Montar · chega na fase 5</button></div>
              </div>
            </>
          )}
        </Await>
      </Suspense>

      <p className="opo-aviso">Leitura dos números, não recomendação de investimento. Comece com pouco e só com dinheiro que aceita oscilar.</p>
    </>
  );
}

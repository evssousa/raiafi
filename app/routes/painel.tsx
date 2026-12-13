import { Link, useSearchParams } from "react-router";
import { Atualizar } from "~/components/Atualizar";
import type { Route } from "./+types/painel";
import { Acao } from "~/components/Acao";
import { Dica } from "~/components/Dica";
import { naoSugerir, vigiarPerdaTotal } from "~/lib/avisos.server";
import { aSacarAgora, ganhosComEstimativa } from "~/lib/ganhos-mes.server";
import { horaEm } from "~/lib/fuso";
import { inicioDoDia } from "~/lib/ganhos.server";
import { PoolCartao, PoolLinha } from "~/components/PoolCartao";
import { Ic } from "~/components/Shell";
import { RedeP, Tks } from "~/components/Tokens";
import { lerAjustes, lerPrefs, listarCarteiras, listarOcultas } from "~/lib/config.server";
import { classe, data, fm, pct, sinal, usd } from "~/lib/formato";
import { REDES } from "~/lib/redes";
import { conferir, eventos, posicoesMontadas } from "~/lib/revert/dados.server";

export const meta = () => [{ title: "Painel · RaiaFi" }];

export async function loader({ request }: Route.LoaderArgs) {
  const q = new URL(request.url).searchParams;
  const fRede = q.get("rede") ?? "";
  const fMoeda = (q.get("moeda") ?? "").toUpperCase();
  const carteiras = listarCarteiras();
  const ajustes = lerAjustes();
  const prefs = lerPrefs();
  if (!carteiras.length) return { vazio: true as const, prefs };
  const ocultas = listarOcultas();
  const lidas = await Promise.all(carteiras.map((c) => posicoesMontadas(c.endereco, ajustes.redes, ocultas)));
  // pools ocultas saem de tudo: contagens, totais, onde o dinheiro está e últimas operações
  const visiveis = lidas.flatMap((l) => l.posicoes).filter((p) => !p.oculta);
  const nOcultas = lidas.reduce((a, l) => a + l.posicoes.filter((p) => p.oculta && p.status !== "fechada").length, 0);
  const abertasTodas = visiveis.filter((p) => p.status !== "fechada");

  // limite de perda do total: sempre sobre todas as pools visíveis, sem filtro
  const resTotal = abertasTodas.reduce((a, p) => a + p.resultado, 0), invTotal = abertasTodas.reduce((a, p) => a + p.investido, 0);
  const perdaTotalPct = invTotal > 0 ? Math.max(0, (-resTotal / invTotal) * 100) : 0;
  if (!lidas.some((l) => l.velho)) vigiarPerdaTotal(perdaTotalPct, ajustes.perdaTotalPct);

  // sugestão de ocultar: pools abertas que valem menos que o valor de Ajustes
  const dispensadas = naoSugerir();
  const pequenas = ajustes.ocultarAbaixo > 0
    ? abertasTodas.filter((p) => p.valor < ajustes.ocultarAbaixo && !dispensadas.has(p.chave)).map((p) => ({ chave: p.chave, par: p.par, valor: p.valor, rede: p.rede }))
    : [];

  // filtros da tela (rede e moeda); as opções vêm das pools abertas
  const opcoes = {
    redes: [...new Set(abertasTodas.map((p) => p.rede))],
    moedas: [...new Set(abertasTodas.flatMap((p) => p.par.map((s) => s.toUpperCase())))].sort(),
  };
  const passa = (p: (typeof visiveis)[number]) => (!fRede || p.rede === fRede) && (!fMoeda || p.par.some((s) => s.toUpperCase() === fMoeda));
  const todas = visiveis.filter(passa);
  const abertas = abertasTodas.filter(passa).sort((a, b) => b.valor - a.valor);
  const checagens = abertas.map((p) => ({ p, c: conferir(p) }));
  const divergentes = checagens.filter((x) => x.c.some((c) => !c.ok)).map((x) => ({ url: `/pools/${x.p.rede}/${x.p.protocolo}/${x.p.id}`, par: x.p.par, n: x.c.filter((c) => !c.ok).length }));
  const soma = (f: (p: (typeof todas)[number]) => number, l = abertas) => l.reduce((a, p) => a + f(p), 0);
  const porRede: Record<string, number> = {};
  abertas.forEach((p) => (porRede[p.rede] = (porRede[p.rede] ?? 0) + p.valor));
  const ultimas = todas
    .flatMap((p) => eventos(p).map((e) => ({ ...e, par: p.par })))
    .sort((a, b) => b.quando - a.quando)
    .slice(0, 6);
  return {
    vazio: false as const,
    prefs,
    nOcultas,
    pequenas,
    ocultarAbaixo: ajustes.ocultarAbaixo,
    opcoes,
    filtro: { rede: fRede, moeda: fMoeda },
    perdaTotalPct,
    fuso: ajustes.fuso,
    // ganhos pelo histórico: todas as posições, também as ocultas e encerradas
    aSacar: aSacarAgora(lidas.flatMap((l) => l.posicoes)),
    hoje: (await ganhosComEstimativa(lidas.flatMap((l) => l.posicoes), Date.now())).find((x) => x.inicio === inicioDoDia(Date.now())) ?? null,
    conf: { total: checagens.reduce((a, x) => a + x.c.length, 0), ok: checagens.reduce((a, x) => a + x.c.filter((c) => c.ok).length, 0), divergentes },
    abertas: abertas.map((p) => ({ ...p, fluxos: [] })),
    fechadas: todas.length - abertas.length,
    kpi: {
      resultado: soma((p) => p.resultado),
      investido: soma((p) => p.investido),
      valor: soma((p) => p.valor),
      taxas: soma((p) => p.taxasTotais),
      aguardando: soma((p) => p.aguardando),
      gas: soma((p) => p.gas),
      contraGuardar: soma((p) => p.contraGuardar),
    },
    porRede,
    ultimas,
    foraDaFaixa: abertas.filter((p) => p.status === "out").length,
    falhas: lidas.flatMap((l) => l.falhas),
    velho: lidas.some((l) => l.velho),
    em: Math.min(...lidas.map((l) => l.em)),
    redes: ajustes.redes,
    limites: { perdaTotal: ajustes.perdaTotalPct },
  };
}

export default function Painel({ loaderData: d }: Route.ComponentProps) {
  if (d.vazio)
    return (
      <>
        <div className="top"><div><h1>Painel</h1><div className="lb">Nenhuma carteira observada</div></div></div>
        <div className="c" style={{ maxWidth: 640 }}>
          <h3 style={{ marginBottom: 8 }}>Comece pela carteira</h3>
          <p style={{ color: "var(--mut)", margin: "0 0 16px" }}>
            Cole o endereço público da carteira que tem as pools (o que começa com 0x). Com ele o RaiaFi lê as posições no Revert. Nada de chave ou frase-semente: isso nunca sai da MetaMask.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Link className="b" to="/ajustes">Adicionar carteira</Link>
            <Link className="b g" to="/guia">Ler o guia para iniciantes</Link>
            <Link className="b g" to="/descobrir">Ver pools no Descobrir</Link>
          </div>
        </div>
      </>
    );
  const k = d.kpi;
  const perdaPct = d.perdaTotalPct;
  const filtrado = !!(d.filtro.rede || d.filtro.moeda);
  return (
    <>
      <div className="top">
        <div>
          <h1>Painel</h1>
          <div className="lb">
            {d.abertas.length} ativas · {d.foraDaFaixa} fora da faixa ·{d.nOcultas > 0 && <> <Link to="/pools?ver=ocultas" className="mut">{d.nOcultas} ocultas</Link> ·</>} lido do Revert às {new Date(d.em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
            {d.velho && " · Revert sem resposta, mostrando a última leitura"}
          </div>
        </div>
        <div className="acts">
          <Atualizar prefixo="" />
          <Link className="b g" to="/descobrir"><Ic n="desc" />Descobrir pools</Link>
        </div>
      </div>
      {!d.prefs.guiaVisto && (
        <div className="boas">
          <div>
            <b>Primeira vez por aqui?</b>
            <p>O guia explica em poucos minutos o que é uma pool, o que cada número quer dizer e como usar o RaiaFi.</p>
          </div>
          <div className="acts">
            <Link className="b" to="/guia">Abrir o guia</Link>
            <Acao o="guia" className="b g">Já sei usar</Acao>
          </div>
        </div>
      )}
      {d.falhas.length > 0 && <div className="note w" style={{ marginBottom: 14 }}>Não deu para ler {d.falhas.length} posição(ões) agora: {d.falhas.join(", ")}. Tente atualizar em instantes.</div>}
      {d.pequenas.length > 0 && (
        <div className="boas sug">
          <div>
            <b>{d.pequenas.length === 1 ? "1 pool vale" : `${d.pequenas.length} pools valem`} menos de {usd(d.ocultarAbaixo)}</b>
            <p>
              {d.pequenas.map((x) => `${x.par.join("/")} (${usd(x.valor)})`).join(", ")}. Ocultar tira dos totais e do Painel (Ganhos por dia continua contando); a pool continua na carteira e volta em Pools &gt; Ocultas.
            </p>
          </div>
          <div className="acts">
            <Acao o="ocultar" campos={{ chaves: d.pequenas.map((x) => x.chave).join(",") }} className="b">{d.pequenas.length === 1 ? "Ocultar" : "Ocultar todas"}</Acao>
            <Acao o="nao-sugerir" campos={{ chaves: d.pequenas.map((x) => x.chave).join(",") }} className="b g" titulo="Não sugerir de novo estas pools">Deixar como está</Acao>
          </div>
        </div>
      )}
      {(d.opcoes.redes.length > 1 || d.opcoes.moedas.length > 2) && <Filtros d={d} />}
      <div className="g4">
        <div className="c kpi hl">
          <div className="lb">Resultado líquido<Dica t="resultado" /></div>
          <div className={`v ${classe(k.resultado)}`}>{sinal(k.resultado)}<small className={classe(k.resultado)}>{pct(k.investido ? (k.resultado / k.investido) * 100 : 0)}</small></div>
          <p>ganho da pool<Dica t="contraGuardar" /> <span className={classe(k.contraGuardar)}>{sinal(k.contraGuardar)}</span></p>
        </div>
        <div className="c kpi"><div className="lb">Liquidez em pools<Dica t="naPool" /></div><div className="v">{usd(k.valor)}</div><p>investido {usd(k.investido)}</p></div>
        <div className="c kpi"><div className="lb">Taxas geradas pela pool<Dica t="taxas" /></div><div className="v up">{usd(k.taxas)}</div><p>{usd(k.aguardando)} aguardando coleta</p></div>
        <div className="c kpi"><div className="lb">Gás pago<Dica t="gas" /></div><div className="v">{usd(k.gas)}</div><p>nas posições ativas</p></div>
      </div>
      <div className="main-side">
        <div className="stack">
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 4 }}>
            <div className="lb">Minhas pools de liquidez{filtrado && " · filtradas"}</div>
            <div className="tabs" style={{ marginLeft: "auto" }} aria-label="Formato dos cartões">
              <Acao o="cartao" campos={{ modo: "completo" }} className={d.prefs.cartao === "completo" ? "on" : ""} titulo="Cartões completos">Completo</Acao>
              <Acao o="cartao" campos={{ modo: "compacto" }} className={d.prefs.cartao === "compacto" ? "on" : ""} titulo="Uma linha por pool">Compacto</Acao>
            </div>
          </div>
          {d.abertas.length === 0 && (
            <div className="c">
              <p style={{ margin: 0, color: "var(--mut)" }}>
                {filtrado ? <>Nenhuma pool aberta com esse filtro. <Link to="/" className="up">Limpar filtro</Link></> : <>Nenhuma posição aberta nas redes ligadas ({d.redes.map((r) => REDES[r].nome).join(", ")}).{d.fechadas > 0 && ` Há ${d.fechadas} encerrada(s) em Pools.`}</>}
              </p>
            </div>
          )}
          {d.abertas.map((p) => (d.prefs.cartao === "compacto" ? <PoolLinha key={p.chave} p={p} /> : <PoolCartao key={p.chave} p={p} />))}
        </div>
        <div className="stack">
          <div className="c">
            <div className="ch">
              <h3>Taxas de hoje<Dica texto="O que as pools pagaram hoje pelas trocas feitas com o seu dinheiro. Abaixo, a subida ou descida das moedas e o resultado do dia (os dois juntos, menos o gás). Todas as pools visíveis, sem filtro." /></h3>
              {d.hoje?.estimado ? <span className="r tag est">parte estimada</span> : d.hoje?.desde ? <span className="r lb">desde {horaEm(d.hoje.desde, d.fuso)}</span> : null}
            </div>
            {d.hoje ? (
              <>
                <div className="m up" style={{ font: "600 26px var(--mono)" }}>{sinal(d.hoje.taxas)}</div>
                <div className="lines" style={{ marginTop: 10 }}>
                  <div><span>Já sacado hoje<Dica texto="Taxas que você coletou para a carteira hoje, pelo preço de hoje (podem ser de dias anteriores)." /></span><b>{d.hoje.sacado > 0 ? usd(d.hoje.sacado) : "—"}</b></div>
                  <div><span>Falta sacar (agora)<Dica t="aColetar" /></span><b>{usd(d.aSacar)}</b></div>
                  <div><span>Subida e descida das moedas</span><b className={classe(d.hoje.moedas)}>{sinal(d.hoje.moedas)}</b></div>
                  <div><span>Gás</span><b>{d.hoje.gas > 0 ? sinal(-d.hoje.gas) : "—"}</b></div>
                  <div><span>Resultado do dia</span><b className={classe(d.hoje.total)}>{sinal(d.hoje.total)}</b></div>
                </div>
              </>
            ) : (
              <p className="dim" style={{ margin: 0, fontSize: 13 }}>O RaiaFi começa a medir nesta leitura.</p>
            )}
            <Link to="/analises" className="b g sm" style={{ marginTop: 12 }}>Ver dia a dia</Link>
          </div>
          <div className="c">
            <div className="ch">
              <h3>Conferência dos números</h3>
              <span className={`r tag ${d.conf.divergentes.length ? "warn" : "up"}`}>{d.conf.ok} de {d.conf.total}</span>
            </div>
            <p className="dim" style={{ margin: "0 0 10px", fontSize: 12.5 }}>O RaiaFi refaz as contas de cada pool e compara com o Revert a cada leitura.</p>
            {d.conf.divergentes.length === 0 ? (
              <p style={{ margin: 0, fontSize: 13.5 }}><span className="ok-l">✓</span> Todas as contas batem.</p>
            ) : (
              <ul className="ops">
                {d.conf.divergentes.map((x) => (
                  <li key={x.url} style={{ gridTemplateColumns: "1fr auto" }}>
                    <Link to={x.url}><span className="no-l">!</span> {x.par.join("/")}</Link>
                    <span className="dim">{x.n} conta(s) não fecham</span>
                  </li>
                ))}
              </ul>
            )}
            <Link to="/conferencia" className="b g sm" style={{ marginTop: 12 }}>Ver todas as contas</Link>
          </div>
          <div className="c">
            <div className="ch"><h3>Robô</h3><span className="r tag">Fase 4</span></div>
            <div className="modo" aria-label="Modo do robô: na fase 4 ele começa observando e anotando o que faria">
              <button disabled className="on">Só observa</button>
              <button disabled>Você assina</button>
              <button disabled>Automático</button>
            </div>
            <div className="loss">
              <div className="row"><span className="mut">Perda do total agora{filtrado && " (todas as pools)"}</span><b className="m">{fm(perdaPct, 2)}% de {fm(d.limites.perdaTotal, 0)}%</b></div>
              <div className="trilho"><div className="rng" style={{ left: 0, width: `${Math.min(100, (perdaPct / d.limites.perdaTotal) * 100)}%`, background: perdaPct > d.limites.perdaTotal * 0.7 ? "var(--down)" : "var(--up)" }} /><span className="lim" /></div>
            </div>
            <p className="dim" style={{ fontSize: 12.5, margin: "14px 0 0" }}>Nesta fase o RaiaFi só lê. Os limites ficam em <Link to="/ajustes" className="mut">Ajustes</Link>.</p>
          </div>
          <div className="c">
            <h3 style={{ marginBottom: 10 }}>Últimas operações</h3>
            {d.ultimas.length === 0 ? <p className="dim" style={{ margin: 0 }}>Nenhuma ainda.</p> : (
              <ul className="ops">
                {d.ultimas.map((e, i) => (
                  <li key={i}>
                    <time>{data(e.quando, false).slice(0, 5)}</time>
                    <span style={{ display: "flex", gap: 8, alignItems: "center" }}><Tks par={e.par} /> <span>{e.tipo} <em>{e.par.join("/")}</em></span></span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="c">
            <h3 style={{ marginBottom: 14 }}>Onde o dinheiro está</h3>
            <div className="where">
              {Object.entries(d.porRede).sort((a, b) => b[1] - a[1]).map(([r, v]) => (
                <div key={r}>
                  <div className="row"><RedeP r={r} /><b>{fm((v / (k.valor || 1)) * 100, 0)}% · {usd(v)}</b></div>
                  <div className="bar" style={{ "--c": REDES[r as keyof typeof REDES]?.cor } as React.CSSProperties}><span style={{ width: `${(v / (k.valor || 1)) * 100}%` }} /></div>
                </div>
              ))}
              {Object.keys(d.porRede).length === 0 && <p className="dim" style={{ margin: 0 }}>Sem liquidez aplicada.</p>}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

type Dados = Extract<Route.ComponentProps["loaderData"], { vazio: false }>;

/** Filtro do Painel por rede e por moeda: muda totais, cartões e "onde o dinheiro está". */
function Filtros({ d }: { d: Dados }) {
  const [sp] = useSearchParams();
  const com = (k: string, v: string) => {
    const n = new URLSearchParams(sp);
    if (v) n.set(k, v);
    else n.delete(k);
    const t = n.toString();
    return t ? `?${t}` : "/";
  };
  return (
    <div className="filtros" aria-label="Filtrar o Painel">
      {d.opcoes.redes.length > 1 && (
        <div className="chips">
          <Link to={com("rede", "")} className={!d.filtro.rede ? "on" : ""}>Todas as redes</Link>
          {d.opcoes.redes.map((r) => (
            <Link key={r} to={com("rede", r)} className={d.filtro.rede === r ? "on" : ""}><RedeP r={r} curto /></Link>
          ))}
        </div>
      )}
      {d.opcoes.moedas.length > 2 && (
        <div className="chips">
          <Link to={com("moeda", "")} className={!d.filtro.moeda ? "on" : ""}>Todas as moedas</Link>
          {d.opcoes.moedas.map((m) => (
            <Link key={m} to={com("moeda", m)} className={d.filtro.moeda === m ? "on" : ""}>{m}</Link>
          ))}
        </div>
      )}
    </div>
  );
}

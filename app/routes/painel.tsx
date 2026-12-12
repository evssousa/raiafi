import { Link } from "react-router";
import { Atualizar } from "~/components/Atualizar";
import type { Route } from "./+types/painel";
import { PoolCartao } from "~/components/PoolCartao";
import { Ic } from "~/components/Shell";
import { RedeP, Tks } from "~/components/Tokens";
import { lerAjustes, listarCarteiras } from "~/lib/config.server";
import { classe, data, fm, pct, sinal, usd } from "~/lib/formato";
import { REDES } from "~/lib/redes";
import { eventos, posicoesMontadas } from "~/lib/revert/dados.server";

export const meta = () => [{ title: "Painel · RaiaFi" }];

export async function loader() {
  const carteiras = listarCarteiras();
  const ajustes = lerAjustes();
  if (!carteiras.length) return { vazio: true as const };
  const lidas = await Promise.all(carteiras.map((c) => posicoesMontadas(c.endereco, ajustes.redes)));
  const todas = lidas.flatMap((l) => l.posicoes);
  const abertas = todas.filter((p) => p.status !== "fechada").sort((a, b) => b.valor - a.valor);
  const soma = (f: (p: (typeof todas)[number]) => number, l = abertas) => l.reduce((a, p) => a + f(p), 0);
  const porRede: Record<string, number> = {};
  abertas.forEach((p) => (porRede[p.rede] = (porRede[p.rede] ?? 0) + p.valor));
  const ultimas = todas
    .flatMap((p) => eventos(p).map((e) => ({ ...e, par: p.par })))
    .sort((a, b) => b.quando - a.quando)
    .slice(0, 6);
  return {
    vazio: false as const,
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
            <Link className="b g" to="/descobrir">Ver pools no Descobrir</Link>
          </div>
        </div>
      </>
    );
  const k = d.kpi;
  const perdaPct = k.investido > 0 ? Math.max(0, (-k.resultado / k.investido) * 100) : 0;
  return (
    <>
      <div className="top">
        <div>
          <h1>Painel</h1>
          <div className="lb">
            {d.abertas.length} ativas · {d.foraDaFaixa} fora da faixa · lido do Revert às {new Date(d.em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
            {d.velho && " · Revert sem resposta, mostrando a última leitura"}
          </div>
        </div>
        <div className="acts">
          <Atualizar prefixo="" />
          <Link className="b g" to="/descobrir"><Ic n="desc" />Descobrir pools</Link>
        </div>
      </div>
      {d.falhas.length > 0 && <div className="note w" style={{ marginBottom: 14 }}>Não deu para ler {d.falhas.length} posição(ões) agora: {d.falhas.join(", ")}. Tente atualizar em instantes.</div>}
      <div className="g4">
        <div className="c kpi hl">
          <div className="lb">Resultado líquido<span className="help" title="Quanto a posição ganhou ou perdeu em dólar, contando taxas, desde que os dólares entraram (cálculo do Revert)">?</span></div>
          <div className={`v ${classe(k.resultado)}`}>{sinal(k.resultado)}<small className={classe(k.resultado)}>{pct(k.investido ? (k.resultado / k.investido) * 100 : 0)}</small></div>
          <p>contra só guardar <span className={classe(k.contraGuardar)}>{sinal(k.contraGuardar)}</span></p>
        </div>
        <div className="c kpi"><div className="lb">Liquidez em pools</div><div className="v">{usd(k.valor)}</div><p>investido {usd(k.investido)}</p></div>
        <div className="c kpi"><div className="lb">Taxas geradas pela pool</div><div className="v up">{usd(k.taxas)}</div><p>{usd(k.aguardando)} aguardando coleta</p></div>
        <div className="c kpi"><div className="lb">Gás pago</div><div className="v">{usd(k.gas)}</div><p>nas posições ativas</p></div>
      </div>
      <div className="main-side">
        <div className="stack">
          <div className="lb" style={{ marginTop: 4 }}>Minhas pools de liquidez</div>
          {d.abertas.length === 0 && (
            <div className="c">
              <p style={{ margin: 0, color: "var(--mut)" }}>
                Nenhuma posição aberta nas redes ligadas ({d.redes.map((r) => REDES[r].nome).join(", ")}).{d.fechadas > 0 && ` Há ${d.fechadas} encerrada(s) em Pools.`}
              </p>
            </div>
          )}
          {d.abertas.map((p) => <PoolCartao key={p.rede + p.id} p={p} />)}
        </div>
        <div className="stack">
          <div className="c">
            <div className="ch"><h3>Robô</h3><span className="r tag">Fase 4</span></div>
            <div className="modo" aria-label="Modo do robô (chega na fase 4)">
              <button disabled className="on">Só observa</button>
              <button disabled>Você assina</button>
              <button disabled>Automático</button>
            </div>
            <div className="loss">
              <div className="row"><span className="mut">Perda do total agora</span><b className="m">{fm(perdaPct, 2)}% de {fm(d.limites.perdaTotal, 0)}%</b></div>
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

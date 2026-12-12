import { Link } from "react-router";
import { RedeP, Tks } from "./Tokens";
import { classe, fm, pct, preco, sinal, usd } from "~/lib/formato";
import type { Posicao } from "~/lib/revert/dados.server";

/** Régua da faixa: onde está o preço em relação ao mínimo e ao máximo. */
export function Trilho({ p }: { p: Pick<Posicao, "min" | "max" | "agora" | "status"> }) {
  // a régua mostra a faixa com folga dos dois lados, para o preço aparecer mesmo fora dela
  const lo = Math.min(p.min, p.agora), hi = Math.max(p.max, p.agora);
  const folga = (hi - lo) * 0.25 || p.agora * 0.05;
  const a = lo - folga, b = hi + folga;
  const pos = (v: number) => `${((v - a) / (b - a)) * 100}%`;
  return (
    <div className="faixa">
      <div className="trilho">
        <div className={`rng ${p.status === "out" ? "out" : ""}`} style={{ left: pos(p.min), width: `calc(${pos(p.max)} - ${pos(p.min)})` }} />
        <div className="pt" style={{ left: pos(p.agora) }} />
      </div>
      <div className="trilho-l">
        <span>{preco(p.min)}</span>
        <span>agora <b>{preco(p.agora)}</b></span>
        <span>{preco(p.max)}</span>
      </div>
    </div>
  );
}

export const TEXTO_STATUS = {
  in: ["Dentro da faixa.", "Gerando taxas agora."],
  borda: ["Dentro da faixa, perto da borda.", "Se passar da borda, para de render taxas."],
  out: ["Fora da faixa.", "Parou de render taxas até o preço voltar ou a faixa ser remontada."],
  fechada: ["Encerrada.", "Sem liquidez na pool."],
} as const;

export function PoolCartao({ p }: { p: Posicao }) {
  const [t, d] = TEXTO_STATUS[p.status];
  return (
    <Link to={`/pools/${p.rede}/${p.protocolo}/${p.id}`} className="c pool" style={{ display: "block" }}>
      <div className="pool-h">
        <Tks par={p.par} />
        <div style={{ minWidth: 0 }}>
          <h3>{p.par.join(" / ")}</h3>
          <div className="lb meta">
            {p.dex} · <RedeP r={p.rede} curto /> · fee {p.fee} · #{p.id}
          </div>
          <p>
            montada há {fm(p.idadeDias, 0)} dias · taxas geradas <b className="up">{usd(p.taxasTotais)}</b>
          </p>
        </div>
      </div>
      <div className="nums">
        <div><div className="lb">Na pool</div><b>{usd(p.valor)}</b></div>
        <div><div className="lb">Taxas a coletar</div><b className="up">{usd(p.aguardando)}</b></div>
        <div>
          <div className="lb">Resultado</div>
          <b className={classe(p.resultado)}>{sinal(p.resultado)}</b>
          <small className={classe(p.resultado)}>{pct(p.resultadoPct)}</small>
        </div>
      </div>
      {p.status !== "fechada" && <Trilho p={p} />}
      <div className={`st ${p.status === "in" ? "" : "w"}`}>
        <span className="d" />
        <span><b>{t}</b> {d}</span>
      </div>
    </Link>
  );
}

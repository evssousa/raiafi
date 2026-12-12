import { Link, useSearchParams } from "react-router";
import { Dica } from "~/components/Dica";
import type { Route } from "./+types/descobrir";
import { Atualizar } from "~/components/Atualizar";
import { RedeP, Tks } from "~/components/Tokens";
import { lerAjustes } from "~/lib/config.server";
import { fm, grande } from "~/lib/formato";
import { DEXS, ehRede, REDES, type Rede } from "~/lib/redes";
import { avaliar, descobrir } from "~/lib/revert/dados.server";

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
  const moedas = new Set(aj.moedas);
  const lidas = await Promise.allSettled(redes.map((rd) => descobrir(rd, aj.liqMinima, aj.idadeMinimaDias)));
  const falhas = redes.filter((_, i) => lidas[i].status === "rejected");
  const todas = lidas.flatMap((l) => (l.status === "fulfilled" ? l.value.dados : [])).map((q) => avaliar(q, moedas));
  const lista = todas
    .filter((q) => (!dex || q.protocolo === dex) && (!risco || q.risco === risco) && (todasMoedas || q.aceitas))
    .sort((a, b) => b.nota - a.nota);
  // sugestão: a de maior nota em cada perfil, só com moedas aceitas
  const sugestoes = RISCOS.map((rk) => todas.filter((q) => q.risco === rk && q.aceitas).sort((a, b) => b.nota - a.nota)[0]).filter(Boolean);
  return { lista: lista.slice(0, 60), total: lista.length, sugestoes, falhas, redes, minhas: aj.redes, liq: aj.liqMinima, idade: aj.idadeMinimaDias };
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
const TEXTO_PERFIL: Record<string, string> = {
  Conservadora: "Dólar com dólar: quase não varia de preço.",
  Moderada: "Moeda grande com dólar: equilíbrio entre risco e taxa.",
  Arrojada: "Mais taxa e mais variação: só com dinheiro que aceita oscilar.",
};

export default function Descobrir({ loaderData: d }: Route.ComponentProps) {
  return (
    <>
      <div className="top">
        <div>
          <h1>Descobrir pools</h1>
          <div className="lb">{d.total} pools no filtro · liquidez acima de {grande(d.liq)} · mais de {d.idade} dias · dados do Revert, 24 h · <Link to="/ajustes" className="mut">mudar em Ajustes</Link></div>
        </div>
        <div className="acts"><Atualizar prefixo="disc:" /></div>
      </div>
      <div className="filters">
        <Seg k="rede" op={[["", "Minhas redes"], ...(Object.keys(REDES) as Rede[]).map((r) => [r, REDES[r].nome] as [string, string])]} />
        <Seg k="dex" op={[["", "Todas as DEXs"], ["uniswapv3", DEXS.uniswapv3], ["uniswapv4", DEXS.uniswapv4], ["pancakeswapv3", DEXS.pancakeswapv3]]} />
        <div className="linha">
          <Seg k="risco" op={[["", "Todos os riscos"], ...RISCOS.map((r) => [r, r] as [string, string])]} />
          <Seg k="moedas" op={[["", "Só moedas da minha lista"], ["todas", "Todas as moedas"]]} />
        </div>
      </div>
      {d.falhas.length > 0 && <div className="note w" style={{ marginBottom: 14 }}>O Revert não respondeu para {d.falhas.map((r) => REDES[r].nome).join(", ")}. Tente atualizar.</div>}

      {d.sugestoes.length > 0 && (
        <div className="c">
          <h3 style={{ marginBottom: 6 }}>Sugestões por perfil</h3>
          <p className="mut" style={{ margin: "0 0 16px", fontSize: 13.5 }}>A pool de maior nota em cada perfil, só com moedas da sua lista. É uma leitura dos números das últimas 24 h, não uma recomendação de investimento.</p>
          <div className="g3">
            {d.sugestoes.map((q) => (
              <div key={q.endereco} className="c prof" style={{ background: "var(--side)" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span className={`tag ${rk(q.risco)}`}>{q.risco}</span><span className="tag up">Nota {q.nota}</span></div>
                <p>{TEXTO_PERFIL[q.risco]}</p>
                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <Tks par={q.par} />
                  <div><b>{q.par.join(" / ")}</b><div style={{ display: "flex", gap: 8, marginTop: 3, alignItems: "center" }}><RedeP r={q.rede} curto /><span className="dim" style={{ fontSize: 12.5 }}>{q.dex} · {q.fee}</span></div></div>
                </div>
                <div className="kv"><span>APR <b>{fm(q.apr, 1)}%</b></span><span>Liquidez <b>{grande(q.tvl)}</b></span><span>Giro <b>{fm(q.giro, 2)}%/dia</b></span></div>
                <div className="sum">Nota = giro {q.partes.giro} + APR {q.partes.apr} + profundidade {q.partes.prof} + segurança {q.partes.seg}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="c" style={{ marginTop: 14 }}>
        <div className="score">
          <div>
            <h3 style={{ marginBottom: 10 }}>Como a nota de 0 a 100 é calculada</h3>
            <p>Soma quatro critérios, cada um com um teto: quanto a pool rende em taxas em relação ao tamanho (giro), o rendimento anual sem exagero de vitrine (APR acima de 150% perde ponto), a profundidade e a segurança do par (moedas da sua lista, pool antiga e dólar com dólar pontuam mais). A coluna <b>Simulado 30 dias</b> chega com o Laboratório, na fase 2.</p>
          </div>
          <div className="crit">
            {[["Giro de taxas · até 35", 88], ["APR sustentável · até 25", 64], ["Profundidade · até 20", 52], ["Segurança do par · até 20", 70]].map(([t, w]) => (
              <div key={t}><div className="lb">{t}</div><div className="bar"><span style={{ width: `${w}%` }} /></div></div>
            ))}
          </div>
        </div>
      </div>

      <div className="c tw" style={{ marginTop: 14 }}>
        <table className="dense">
          <thead>
            <tr><th>Par<small>e a pool</small></th><th>Liquidez<Dica t="liquidez" /><small>na pool</small></th><th>Volume<small>24 h</small></th><th>Taxas<small>24 h</small></th><th>APR<Dica t="apr" /><small>ao ano</small></th><th>APR ativo<Dica texto="APR contando só o dinheiro que está dentro da faixa no momento. Mostra quanto rende quem está na faixa." /><small>na faixa</small></th><th>Giro<Dica texto="Taxas do dia divididas pela liquidez da pool. Quanto maior, mais a pool paga para cada dólar aplicado." /><small>por dia</small></th><th>Idade</th><th>Risco<small>do par</small></th><th>Nota ▾<Dica texto="Nota do RaiaFi: giro (até 35), APR sem exagero (até 25), liquidez (até 20) e segurança do par (até 20). É leitura do passado, não promessa." /><small>0 a 100</small></th></tr>
          </thead>
          <tbody>
            {d.lista.map((q) => (
              <tr key={q.rede + q.endereco}>
                <td>
                  <div className="pairc">
                    <Tks par={q.par} />
                    <div><b>{q.par.join(" / ")}</b><small><span className="tag" style={{ height: 18, fontSize: 9.5 }}>{REDES[q.rede]?.curto ?? q.rede}</span>{q.dex.replace("PancakeSwap", "Pancake")} · {q.fee}{!q.aceitas && <span className="warn" title="Uma das moedas não está na sua lista de Ajustes">●</span>}</small></div>
                  </div>
                </td>
                <td className="m">{grande(q.tvl)}</td>
                <td className="m">{grande(q.volume)}</td>
                <td className="m up">{grande(q.taxas24)}</td>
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

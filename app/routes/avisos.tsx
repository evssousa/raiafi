import { Link } from "react-router";
import type { Route } from "./+types/avisos";
import { Acao } from "~/components/Acao";
import { Atualizar } from "~/components/Atualizar";
import { TEXTO_STATUS } from "~/components/PoolCartao";
import { RedeP, Tks } from "~/components/Tokens";
import { listarAvisos } from "~/lib/avisos.server";
import { lerAjustes, listarCarteiras, listarOcultas } from "~/lib/config.server";
import { fm, preco } from "~/lib/formato";
import { posicoesMontadas } from "~/lib/revert/dados.server";

export const meta = () => [{ title: "Avisos · RaiaFi" }];

export async function loader() {
  const ajustes = lerAjustes();
  // ler as posições aqui também gera os avisos novos antes de listar
  const lidas = await Promise.all(listarCarteiras().map((c) => posicoesMontadas(c.endereco, ajustes.redes, listarOcultas())));
  const atencao = lidas
    .flatMap((l) => l.posicoes)
    .filter((p) => !p.oculta && (p.status === "out" || p.status === "borda"))
    .sort((a, b) => (a.status === "out" ? 0 : 1) - (b.status === "out" ? 0 : 1) || b.valor - a.valor)
    .map((p) => ({ chave: p.chave, par: p.par, rede: p.rede, dex: p.dex, status: p.status, agora: p.agora, min: p.min, max: p.max, distBorda: p.distBorda, url: `/pools/${p.rede}/${p.protocolo}/${p.id}` }));
  return { atencao, avisos: listarAvisos(), velho: lidas.some((l) => l.velho) };
}

const ICONE = { no: "!", warn: "!", ok: "✓", info: "i" } as const;

export default function Avisos({ loaderData: d }: Route.ComponentProps) {
  const naoLidos = d.avisos.filter((a) => !a.lido).length;
  return (
    <>
      <div className="top">
        <div>
          <h1>Avisos</h1>
          <div className="lb">{naoLidos} não lidos · aparecem a cada leitura do Revert, aqui na plataforma</div>
        </div>
        <div className="acts">
          <Atualizar prefixo="det:" />
          {naoLidos > 0 && <Acao o="avisos-lidos" className="b g">Marcar todos como lidos</Acao>}
          {d.avisos.length > naoLidos && <Acao o="avisos-limpar" className="b g" titulo="Apaga os avisos já lidos">Limpar lidos</Acao>}
        </div>
      </div>
      {d.velho && <div className="note w" style={{ marginBottom: 14 }}>O Revert não respondeu; os avisos novos aparecem na próxima leitura.</div>}

      <div className="main-side">
        <div className="stack">
          <div className="lb">Linha do tempo</div>
          {d.avisos.length === 0 && (
            <div className="c"><p className="dim" style={{ margin: 0 }}>Nenhum aviso ainda. Quando uma pool sair da faixa, chegar perto da borda, voltar a render ou passar de um limite de perda, aparece aqui.</p></div>
          )}
          {d.avisos.map((a) => (
            <div key={a.id} className={`c aviso t-${a.tipo} ${a.lido ? "lido" : ""}`}>
              <span className="ai" aria-hidden="true">{ICONE[a.tipo]}</span>
              <div>
                <b>{a.titulo}</b>
                <p>{a.texto}</p>
                <time>{new Date(a.em).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</time>
              </div>
              <div className="acts">
                {a.url && <Link to={a.url} className="b g sm">Abrir</Link>}
                {!a.lido && <Acao o="aviso-lido" campos={{ id: String(a.id) }} titulo="Marcar como lido">Lido</Acao>}
              </div>
            </div>
          ))}
        </div>
        <div className="stack">
          <div className="c">
            <h3 style={{ marginBottom: 12 }}>Pedindo atenção agora</h3>
            {d.atencao.length === 0 ? (
              <p style={{ margin: 0, fontSize: 13.5 }}><span className="ok-l">✓</span> Todas as pools visíveis estão dentro da faixa.</p>
            ) : (
              <ul className="ops">
                {d.atencao.map((p) => (
                  <li key={p.chave} style={{ gridTemplateColumns: "auto 1fr" }}>
                    <Tks par={p.par} />
                    <Link to={p.url}>
                      <b>{p.par.join("/")}</b> <span className={p.status === "out" ? "warn-t" : "dim"}>{TEXTO_STATUS[p.status][0].replace(".", "")}</span>
                      <br />
                      <small className="dim">
                        <RedeP r={p.rede} curto /> preço {preco(p.agora)} · faixa {preco(p.min)} a {preco(p.max)}
                        {p.status === "borda" && ` · ${fm(p.distBorda, 2)}% da borda`}
                      </small>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="c">
            <h3 style={{ marginBottom: 8 }}>Quando aparece um aviso</h3>
            <ul className="lista-simples">
              <li>A pool saiu da faixa (parou de render).</li>
              <li>Chegou perto da borda (a menos de 1,5% dela).</li>
              <li>Voltou para a faixa.</li>
              <li>Uma posição ou o total passou do limite de perda de <Link to="/ajustes" className="mut">Ajustes</Link>.</li>
            </ul>
            <p className="dim" style={{ fontSize: 12.5, margin: "10px 0 0" }}>Pools ocultas não geram aviso. O mesmo aviso não se repete em menos de 6 horas.</p>
          </div>
        </div>
      </div>
    </>
  );
}

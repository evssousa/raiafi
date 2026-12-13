import { Form, useActionData, useNavigation } from "react-router";
import type { Route } from "./+types/ajustes";
import { FUSOS } from "~/lib/fuso";
import { Limites } from "~/components/Limites";
import { RedeP, Tk } from "~/components/Tokens";
import { adicionarCarteira, ajustesDoFormulario, ENDERECO, lerAjustes, listarCarteiras, listarOcultas, removerCarteira, salvarAjustes } from "~/lib/config.server";
import { posicoesMontadas } from "~/lib/revert/dados.server";
import { naoSugerir, voltarASugerir } from "~/lib/avisos.server";
import { limparCache } from "~/lib/db.server";
import { conferirOrigem } from "~/lib/seguranca.server";
import { REDES, type Rede } from "~/lib/redes";

export const meta = () => [{ title: "Ajustes e limites · RaiaFi" }];

export async function loader() {
  const ajustes = lerAjustes();
  const carteiras = listarCarteiras();
  return { ajustes, carteiras, dispensadas: naoSugerir().size, hoje: await situacaoDeHoje(carteiras.map((c) => c.endereco), ajustes.redes) };
}

/** Números de hoje para os exemplos dos limites. Se o Revert não responder, a tela funciona sem eles. */
async function situacaoDeHoje(enderecos: string[], redes: ReturnType<typeof lerAjustes>["redes"]) {
  if (!enderecos.length) return null;
  try {
    const ocultas = listarOcultas();
    const lidas = await Promise.all(enderecos.map((e) => posicoesMontadas(e, redes, ocultas)));
    const abertas = lidas.flatMap((l) => l.posicoes).filter((p) => !p.oculta && p.status !== "fechada");
    const investido = abertas.reduce((a, p) => a + p.investido, 0);
    const resultado = abertas.reduce((a, p) => a + p.resultado, 0);
    return {
      valor: abertas.reduce((a, p) => a + p.valor, 0),
      investido,
      perdaPct: investido > 0 ? Math.max(0, (-resultado / investido) * 100) : 0,
      pools: abertas.map((p) => ({ par: p.par.join("/"), pct: p.resultadoPct })),
    };
  } catch {
    return null;
  }
}

export async function action({ request }: Route.ActionArgs) {
  conferirOrigem(request);
  const f = await request.formData();
  const o = String(f.get("o"));
  if (o === "carteira") {
    const end = String(f.get("endereco") ?? "").trim();
    // Proteção: alguém pode colar a frase-semente ou a chave privada por engano. Nunca guardamos isso.
    if (/^(0x)?[0-9a-fA-F]{64}$/.test(end) || end.split(/\s+/).length >= 12)
      return { ok: false, erro: "Isso parece uma chave privada ou frase-semente. Não cole isso em lugar nenhum: o RaiaFi só precisa do endereço público (0x seguido de 40 caracteres). Nada foi guardado." };
    if (!ENDERECO.test(end)) return { ok: false, erro: "Endereço inválido. Ele começa com 0x e tem 40 caracteres depois disso." };
    adicionarCarteira(end, String(f.get("apelido") ?? "").trim());
    limparCache("pos:");
    return { ok: true, msg: "Carteira adicionada. O Painel já lê as posições dela." };
  }
  if (o === "remover") {
    removerCarteira(String(f.get("endereco")));
    return { ok: true, msg: "Carteira removida do RaiaFi." };
  }
  if (f.get("o") === "sugerir-de-novo") {
    voltarASugerir();
    return { ok: true, msg: "As pools pequenas voltam a aparecer na sugestão do Painel." };
  }
  const r = ajustesDoFormulario(f);
  if (!r.ok) return { ok: false, erro: r.erro };
  salvarAjustes(r.ajustes);
  limparCache("disc:");
  return { ok: true, msg: "Ajustes salvos." };
}


export default function Ajustes({ loaderData }: Route.ComponentProps) {
  const { ajustes, carteiras, dispensadas, hoje } = loaderData;
  const r = useActionData<typeof action>();
  const nav = useNavigation();
  const ocupado = nav.state !== "idle";
  return (
    <>
      <div className="top">
        <div>
          <h1>Ajustes e limites</h1>
          <div className="lb">Guardados só neste computador</div>
        </div>
      </div>
      {r && <div className={`note ${r.ok ? "ok" : "w"}`} style={{ marginBottom: 18 }} role="status">{r.ok ? r.msg : r.erro}</div>}
      <div className="g2">
        <Form method="post" className="c">
          <input type="hidden" name="o" value="ajustes" />
          <Limites inicial={ajustes} hoje={hoje} />
          <h3 style={{ margin: "18px 0 6px" }}>Redes ligadas</h3>
          <div className="cfg">
            {(Object.keys(REDES) as Rede[]).map((rd) => (
              <label key={rd}>
                <input type="checkbox" name="redes" value={rd} defaultChecked={ajustes.redes.includes(rd)} />
                <div><RedeP r={rd} /></div>
              </label>
            ))}
          </div>
          <h3 style={{ margin: "18px 0 6px" }}>Moedas que aceito segurar</h3>
          <p className="dim" style={{ fontSize: 12.5, margin: "0 0 10px" }}>Quando o preço sai da faixa, sobra uma das moedas. O Descobrir dá mais nota a pools com moedas desta lista. Separe por vírgula.</p>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
            {ajustes.moedas.map((s) => (
              <span key={s} className="tag pri" style={{ height: 30, gap: 6 }}><Tk s={s} />{s}</span>
            ))}
          </div>
          <label className="field"><input name="moedas" defaultValue={ajustes.moedas.join(", ")} aria-label="Moedas aceitas" /></label>
          <h3 style={{ margin: "18px 0 6px" }}>Fuso horário</h3>
          <p className="dim" style={{ fontSize: 12.5, margin: "0 0 10px" }}>Define onde o dia começa e termina em Ganhos por dia e nas taxas de hoje do Painel.</p>
          <label className="field">
            <select name="fuso" defaultValue={ajustes.fuso} aria-label="Fuso horário">
              {FUSOS.map(([v, nome]) => <option key={v} value={v}>{nome}</option>)}
            </select>
          </label>
          <div style={{ marginTop: 18 }}>
            <button className="b" disabled={ocupado}>Salvar ajustes</button>
          </div>
        </Form>
        <div className="stack">
          <div className="c">
            <h3 style={{ marginBottom: 6 }}>Carteiras observadas</h3>
            <p className="dim" style={{ fontSize: 12.5, margin: "0 0 12px" }}>
              Só o <b className="mut">endereço público</b>. O RaiaFi nunca pede, vê ou guarda chave privada ou frase-semente. Assinar só vem depois de tudo o que é só leitura, e sempre dentro da MetaMask.
            </p>
            <div className="lines" style={{ marginBottom: 14 }}>
              {carteiras.length === 0 && <div><span>Nenhuma carteira ainda</span></div>}
              {carteiras.map((c) => (
                <div key={c.endereco}>
                  <span>{c.apelido || "Carteira"} <b className="m" style={{ marginLeft: 8 }}>{c.endereco}</b></span>
                  <Form method="post">
                    <input type="hidden" name="o" value="remover" />
                    <input type="hidden" name="endereco" value={c.endereco} />
                    <button className="b sm x" disabled={ocupado}>Remover</button>
                  </Form>
                </div>
              ))}
            </div>
            <Form method="post" style={{ display: "grid", gap: 10 }}>
              <input type="hidden" name="o" value="carteira" />
              <label className="field"><input name="endereco" placeholder="0x… endereço público" autoComplete="off" spellCheck={false} aria-label="Endereço público" /></label>
              <label className="field"><input name="apelido" placeholder="Apelido (opcional)" maxLength={40} aria-label="Apelido" /></label>
              <div><button className="b" disabled={ocupado}>Adicionar carteira</button></div>
            </Form>
          </div>
          {dispensadas > 0 && (
            <Form method="post" className="c">
              <input type="hidden" name="o" value="sugerir-de-novo" />
              <h3 style={{ marginBottom: 6 }}>Sugestão de ocultar</h3>
              <p className="dim" style={{ fontSize: 12.5, margin: "0 0 12px" }}>Você pediu para não sugerir {dispensadas} pool(s) pequena(s) de novo.</p>
              <button className="b g" disabled={ocupado}>Voltar a sugerir</button>
            </Form>
          )}
          <div className="c">
            <h3 style={{ marginBottom: 6 }}>Segurança</h3>
            <div className="lines">
              <div><span>Chave guardada no RaiaFi</span><b className="up">nenhuma, nunca</b></div>
              <div><span>Servidor escuta em</span><b>127.0.0.1 (só este computador)</b></div>
              <div><span>Dados vêm de</span><b>MCP público do Revert</b></div>
              <div><span>Assinaturas</span><b>só depois, na MetaMask</b></div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

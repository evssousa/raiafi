import { useState } from "react";
import { fm, usd } from "~/lib/formato";

/** Os campos de limite que o formulário de Ajustes manda (mesmos nomes do servidor). */
type Campo = "capitalMax" | "porPoolPct" | "perdaPosicaoPct" | "perdaTotalPct" | "ocultarAbaixo" | "slippagePct" | "keeperPct" | "liqMinima" | "idadeMinimaDias";
export type ValoresLimites = Record<Campo, number>;
const CAMPOS: Campo[] = ["capitalMax", "porPoolPct", "perdaPosicaoPct", "perdaTotalPct", "ocultarAbaixo", "slippagePct", "keeperPct", "liqMinima", "idadeMinimaDias"];

/** Situação de hoje, para os exemplos falarem do dinheiro do dono e não de um número solto. */
export type Hoje = { valor: number; investido: number; perdaPct: number; pools: { par: string; pct: number }[] } | null;

const PERFIS = {
  cuidadoso: { nome: "Cuidadoso", texto: "Avisa cedo e espalha o dinheiro. Bom para quem está começando.", v: { porPoolPct: 30, perdaPosicaoPct: 10, perdaTotalPct: 5 } },
  equilibrado: { nome: "Equilibrado", texto: "Aceita oscilações normais do mercado antes de avisar.", v: { porPoolPct: 50, perdaPosicaoPct: 15, perdaTotalPct: 10 } },
  ousado: { nome: "Ousado", texto: "Aguenta quedas maiores e concentra mais. Avisa menos vezes.", v: { porPoolPct: 70, perdaPosicaoPct: 25, perdaTotalPct: 20 } },
} as const;

// mesma leitura do servidor: ponto é milhar, vírgula é decimal
const ler = (s: string) => {
  const n = Number(s.trim().replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};
const mostrar = (n: number) => String(n).replace(".", ",");

export function Limites({ inicial, hoje }: { inicial: ValoresLimites; hoje: Hoje }) {
  const [txt, setTxt] = useState<Record<Campo, string>>(() => Object.fromEntries(CAMPOS.map((k) => [k, mostrar(inicial[k])])) as Record<Campo, string>);
  const v = Object.fromEntries(Object.entries(txt).map(([k, s]) => [k, ler(s)])) as ValoresLimites;
  const perfil = (Object.keys(PERFIS) as (keyof typeof PERFIS)[]).find((p) => Object.entries(PERFIS[p].v).every(([k, x]) => v[k as Campo] === x));
  const usar = (p: keyof typeof PERFIS) => setTxt((t) => ({ ...t, ...Object.fromEntries(Object.entries(PERFIS[p].v).map(([k, x]) => [k, mostrar(x)])) }));

  const campo = (k: Campo, unidade: string, rotulo: string) => (
    <label className="field">
      <input name={k} value={txt[k]} onChange={(e) => setTxt((t) => ({ ...t, [k]: e.target.value }))} inputMode="decimal" aria-label={rotulo} />
      <span className="dim" style={{ fontSize: 12 }}>{unidade}</span>
    </label>
  );

  const passando = hoje ? hoje.pools.filter((p) => p.pct <= -v.perdaPosicaoPct) : [];
  const porPool = (v.capitalMax * v.porPoolPct) / 100;
  const perdaTotalUsd = hoje ? (hoje.investido * v.perdaTotalPct) / 100 : 0;

  return (
    <>
      <h3 style={{ marginBottom: 6 }}>Seus limites de segurança</h3>
      <p className="dim" style={{ fontSize: 13, margin: "0 0 14px" }}>
        São as regras que protegem o seu dinheiro. <b className="mut">Hoje eles só geram avisos</b> (em Avisos). Quando o piloto automático chegar, o robô nunca passa deles.
        Na dúvida, escolha um perfil: dá para mudar a qualquer hora.
      </p>
      <div className="perfis" role="group" aria-label="Perfis prontos">
        {(Object.keys(PERFIS) as (keyof typeof PERFIS)[]).map((p) => (
          <button type="button" key={p} className={perfil === p ? "on" : ""} onClick={() => usar(p)} aria-pressed={perfil === p}>
            <b>{PERFIS[p].nome}</b>
            <span>{PERFIS[p].texto}</span>
            <small>avisa com −{PERFIS[p].v.perdaPosicaoPct}% numa pool · −{PERFIS[p].v.perdaTotalPct}% no total</small>
          </button>
        ))}
      </div>
      {!perfil && <p className="dim" style={{ fontSize: 12.5, margin: "8px 0 0" }}>Você está com valores próprios (nenhum perfil pronto).</p>}

      <div className="lim">
        <div className="lim-q">
          <div>
            <b>Quanto uma pool pode perder antes de você ser avisado?</b>
            <p>
              Exemplo: numa pool em que você colocou US$ 100, o aviso chega quando o resultado estiver em <b className="down">−{usd(v.perdaPosicaoPct)}</b>, ou seja, ela valendo uns {usd(Math.max(0, 100 - v.perdaPosicaoPct))} somando as taxas.
            </p>
            {hoje && (
              <p className={passando.length ? "warn-t" : "ok-l"}>
                {passando.length
                  ? `Com esse valor, hoje ${passando.length === 1 ? "1 pool sua passa" : `${passando.length} pools suas passam`} do limite: ${passando.map((p) => `${p.par} (${fm(p.pct, 1)}%)`).join(", ")}.`
                  : "Com esse valor, nenhuma pool sua visível passa do limite hoje."}
              </p>
            )}
          </div>
          {campo("perdaPosicaoPct", "−%", "Perda máxima por pool, em porcentagem")}
        </div>

        <div className="lim-q">
          <div>
            <b>E todas as pools juntas?</b>
            <p>
              {hoje
                ? <>Você tem {usd(hoje.investido)} investidos nas pools visíveis: o aviso chega se a soma delas perder <b className="down">{usd(perdaTotalUsd)}</b>. Hoje a soma está {hoje.perdaPct > 0 ? <>em <b className={hoje.perdaPct >= v.perdaTotalPct ? "down" : ""}>−{fm(hoje.perdaPct, 2)}%</b></> : "sem perda"}.</>
                : <>Exemplo: com US$ 1.000 investidos, o aviso chega se a soma das pools perder <b className="down">{usd(10 * v.perdaTotalPct)}</b>.</>}
            </p>
            <p>Costuma ser menor que o limite de uma pool: uma pool ruim pode cair muito, mas o conjunto não deveria.</p>
          </div>
          {campo("perdaTotalPct", "−%", "Perda máxima total, em porcentagem")}
        </div>

        <div className="lim-q">
          <div>
            <b>Quanto dinheiro, no máximo, o RaiaFi pode usar?</b>
            <p>Pense em um valor que você aceitaria ver cair sem apertar as contas.{hoje && <> Hoje você tem <b className="mut">{usd(hoje.valor)}</b> em pools.</>}</p>
            <p className="dim">Só vale quando o RaiaFi puder montar pools. Por enquanto é referência.</p>
          </div>
          {campo("capitalMax", "US$", "Capital máximo no RaiaFi, em dólares")}
        </div>

        <div className="lim-q">
          <div>
            <b>Quanto disso pode ir para uma pool só?</b>
            <p>Com {usd(v.capitalMax, 0)}, no máximo <b className="mut">{usd(porPool, 0)}</b> numa pool. Espalhar em várias pools diminui o estrago se uma moeda despencar.</p>
          </div>
          {campo("porPoolPct", "%", "Porcentagem máxima por pool")}
        </div>

        <div className="lim-q">
          <div>
            <b>Sugerir ocultar pools que valem menos de</b>
            <p>O Painel oferece tirar dos totais as pools pequenas que não compensa fechar. Zero desliga.</p>
          </div>
          {campo("ocultarAbaixo", "US$", "Sugerir ocultar pools abaixo de, em dólares")}
        </div>
      </div>

      <details className="avanc">
        <summary>Avançado: filtros do Descobrir e regras das trocas</summary>
        <div className="lim">
          <div className="lim-q">
            <div>
              <b>Liquidez mínima da pool</b>
              <p>O Descobrir esconde pools com menos dinheiro que isso. Pool pequena é mais fácil de manipular e de travar na saída.</p>
            </div>
            {campo("liqMinima", "US$", "Liquidez mínima da pool, em dólares")}
          </div>
          <div className="lim-q">
            <div>
              <b>Idade mínima da pool</b>
              <p>Esconde pools criadas há pouco tempo. Muitos golpes vivem só alguns dias.</p>
            </div>
            {campo("idadeMinimaDias", "dias", "Idade mínima da pool, em dias")}
          </div>
          <div className="lim-q">
            <div>
              <b>Diferença de preço aceita numa troca (slippage)</b>
              <p>Quando o RaiaFi trocar moedas, a troca é cancelada se o preço final ficar pior que isso. 0,5% é o comum.</p>
            </div>
            {campo("slippagePct", "%", "Slippage máximo, em porcentagem")}
          </div>
          <div className="lim-q">
            <div>
              <b>Pagamento máximo ao executor do Revert</b>
              <p>No piloto automático, quem executa a remontagem por você cobra uma parte. O Revert usa 2% por padrão; menos é mais barato, mas pode demorar.</p>
            </div>
            {campo("keeperPct", "%", "Recompensa máxima do keeper, em porcentagem")}
          </div>
        </div>
      </details>
    </>
  );
}

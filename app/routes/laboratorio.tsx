// Laboratório: calculadora de taxas. Você diz quanto e por quantos dias; o RaiaFi mostra quanto cada pool
// disponível teria pago em taxas nesse prazo (com dados reais do passado). Descobrir é quem diz se a pool é segura.
import { useEffect, useState } from "react";
import { Link, useFetcher, useSearchParams } from "react-router";
import type { Route } from "./+types/laboratorio";
import type { loader as loaderCalc } from "./laboratorio-teste";
import { Atualizar } from "~/components/Atualizar";
import { Dica } from "~/components/Dica";
import { RedeP, Tks } from "~/components/Tokens";
import { lerAjustes } from "~/lib/config.server";
import { moedasDisponiveis } from "~/lib/laboratorio.server";
import { fm } from "~/lib/formato";
import { DIAS_MAX, FAIXAS, type Faixa } from "~/lib/laboratorio";
import { REDES, type Rede } from "~/lib/redes";

export const meta = () => [{ title: "Laboratório · RaiaFi" }];

export async function loader() {
  const aj = lerAjustes();
  const moedas = await moedasDisponiveis(aj.redes).catch(() => [] as string[]);
  return { limite: Math.round((aj.capitalMax * aj.porPoolPct) / 100), moedas };
}

const usd = (v: number, casas = 0) => `US$ ${Math.abs(v).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas })}`;
/** centavos quando o valor é pequeno: US$ 0,84 diz mais que US$ 1 */
const usdA = (v: number) => usd(v, Math.abs(v) < 100 ? 2 : 0);
const sinal = (v: number) => (Math.abs(v) < 0.005 ? usd(0) : `${v >= 0 ? "+" : "−"}${usdA(v)}`);
const TOM_RISCO = { Baixo: "up", Médio: "warn", Alto: "down" } as const;
const ATALHOS = [1, 7, 14, 30];

export default function Laboratorio({ loaderData: d }: Route.ComponentProps) {
  const [sp, setSp] = useSearchParams();
  const f = useFetcher<typeof loaderCalc>();
  const [texto, setTexto] = useState(String(d.limite || 1000));
  const valor = Math.min(10_000_000, Math.max(0, Number(texto.replace(/\./g, "").replace(",", ".")) || 0));
  const k = valor / 1000;

  const diasUrl = Number(sp.get("dias"));
  const dias = Number.isInteger(diasUrl) && diasUrl >= 1 && diasUrl <= DIAS_MAX ? diasUrl : 7;
  const faixa = ((sp.get("faixa") ?? "") in FAIXAS ? sp.get("faixa") : "auto") as Faixa;
  const [diasTxt, setDiasTxt] = useState(String(dias));

  const muda = (c: string, v: string | null) => {
    const n = new URLSearchParams(sp);
    if (v === null) n.delete(c);
    else n.set(c, v);
    setSp(n, { preventScrollReset: true, replace: true });
  };
  // o número de dias digitado vale depois de uma pausa (cada mudança refaz a conta no Revert)
  useEffect(() => {
    const n = Number(diasTxt);
    if (!Number.isInteger(n) || n < 1 || n > DIAS_MAX || n === dias) return;
    const t = setTimeout(() => muda("dias", String(n)), 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diasTxt]);

  const filtro = new URLSearchParams({ dias: String(dias), faixa });
  for (const c of ["rede", "moedas", "m1", "m2"]) if (sp.get(c)) filtro.set(c, sp.get(c)!);
  const m1 = sp.get("m1") ?? "", m2 = sp.get("m2") ?? "";
  const comPar = !!(m1 || m2);
  const chave = filtro.toString();
  useEffect(() => {
    f.load(`/laboratorio/teste?${chave}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  const r = f.data;
  const carregando = f.state === "loading" || !r;
  const melhor = r?.lista.find((l) => !l.exagero);

  return (
    <>
      <div className="top">
        <div>
          <h1>Laboratório</h1>
          <div className="lb">Calculadora de taxas · quanto cada pool pagou de verdade nos últimos dias · só leitura</div>
        </div>
        <div className="acts"><Atualizar prefixo="disc:" /></div>
      </div>

      <div className="calc">
        <div className="calc-campos">
          <label className="calc-campo">
            <span>Quanto você quer colocar</span>
            <span className="opo-valor"><i>US$</i><input inputMode="numeric" value={texto} onChange={(e) => setTexto(e.target.value.replace(/[^\d.,]/g, "").slice(0, 12))} aria-label="Valor, em dólares" /></span>
          </label>
          <div className="calc-campo">
            <span>Por quantos dias</span>
            <div className="calc-dias">
              <div className="seg">
                {ATALHOS.map((n) => (
                  <button key={n} type="button" className={dias === n ? "on" : ""} onClick={() => { setDiasTxt(String(n)); muda("dias", String(n)); }}>{n === 1 ? "1 dia" : `${n} dias`}</button>
                ))}
              </div>
              <span className="opo-valor calc-n">
                <input inputMode="numeric" value={diasTxt} onChange={(e) => setDiasTxt(e.target.value.replace(/\D/g, "").slice(0, 2))} aria-label={`Número de dias, de 1 a ${DIAS_MAX}`} />
                <i>dias</i>
              </span>
            </div>
            {diasTxt !== "" && (Number(diasTxt) < 1 || Number(diasTxt) > DIAS_MAX) && <small className="warn">De 1 a {DIAS_MAX} dias: o Revert guarda só o último mês.</small>}
          </div>
          <div className="calc-campo">
            <span>Largura da faixa<Dica t="faixa" /></span>
            <div className="seg">
              {(Object.keys(FAIXAS) as Faixa[]).map((x) => (
                <button key={x} type="button" className={faixa === x ? "on" : ""} onClick={() => muda("faixa", x === "auto" ? null : x)}>{FAIXAS[x][0]}</button>
              ))}
            </div>
            <small className="dim">{FAIXAS[faixa][1]}</small>
          </div>
        </div>
        <div className="calc-par">
          <span className="calc-par-t">Par de moedas<Dica texto="Escolha uma ou as duas moedas para ver só as pools desse par, em todas as redes e taxas. Vazio: as melhores pools de todas." /></span>
          {[["m1", m1, "Moeda 1"], ["m2", m2, "Moeda 2"]].map(([c, v, nome]) => (
            <select key={c} value={v} onChange={(e) => muda(c, e.target.value || null)} aria-label={nome}>
              <option value="">{nome}: qualquer</option>
              {d.moedas.filter((m) => m !== (c === "m1" ? m2 : m1)).map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          ))}
          {comPar && <button type="button" className="b g sm" onClick={() => { const n = new URLSearchParams(sp); n.delete("m1"); n.delete("m2"); setSp(n, { preventScrollReset: true, replace: true }); }}>Limpar par</button>}
        </div>
        <div className="calc-filtros">
          <div className="seg">
            {([["", "Minhas redes"], ...(["bnb", "polygon", "robinhood"] as Rede[]).map((x) => [x, REDES[x].nome])] as [string, string][]).map(([v, nome]) => (
              <button key={v} type="button" className={(sp.get("rede") ?? "") === v ? "on" : ""} onClick={() => muda("rede", v || null)}>{nome}</button>
            ))}
          </div>
          {!comPar && <div className="seg">
            <button type="button" className={sp.get("moedas") !== "todas" ? "on" : ""} onClick={() => muda("moedas", null)}>Só moedas da minha lista</button>
            <button type="button" className={sp.get("moedas") === "todas" ? "on" : ""} onClick={() => muda("moedas", "todas")}>Todas as moedas</button>
          </div>}
        </div>
      </div>

      {carregando ? (
        <div className="opo-esp" style={{ marginTop: 14 }}>
          <span className="girando" aria-hidden="true" />
          <div><b>Calculando as taxas de cada pool em {dias === 1 ? "1 dia" : `${dias} dias`}…</b><div className="dim">Na primeira vez leva até um minuto (duas consultas ao Revert por pool). Depois fica guardado por uma hora.</div></div>
        </div>
      ) : r.erro ? (
        <div className="note w" style={{ marginTop: 14 }}>{r.erro}</div>
      ) : r.lista.length === 0 ? (
        <div className="note" style={{ marginTop: 14 }}>
          {comPar ? <>Nenhuma pool {[m1, m2].filter(Boolean).join(" / ")} passou nos pisos de segurança (liquidez acima de US$ 100 mil e mais de 30 dias de vida) nas redes escolhidas. Pools menores que isso são arriscadas: compras e vendas grandes mexem muito no preço.</> : <>Nenhuma pool passou nos pisos de segurança (liquidez acima de US$ 100 mil e mais de 30 dias de vida){sp.get("moedas") === "todas" ? "" : " com moedas da sua lista"}.</>}
          {!comPar && sp.get("moedas") !== "todas" && <> Tente <button type="button" className="up linkb" onClick={() => muda("moedas", "todas")}>todas as moedas</button>.</>}
        </div>
      ) : (
        <>
          {melhor && (
            <p className="calc-resumo">
              Com <b>{usd(valor)}</b> por <b>{dias === 1 ? "1 dia" : `${dias} dias`}</b>, a pool que mais pagou foi <b>{melhor.pool.par.join(" / ")}</b>{comPar && <> na {REDES[melhor.pool.rede as Rede]?.nome ?? melhor.pool.rede}, com taxa de {melhor.pool.fee}</>}: <b className="up">{usdA(melhor.taxas * k)} em taxas</b>, cerca de {usdA((melhor.taxas * k) / melhor.dias)} por dia.
            </p>
          )}
          <div className="calc-lista" role="table" aria-label="Taxas por pool">
            <div className="calc-linha calc-cab" role="row">
              <span role="columnheader">Pool</span>
              <span role="columnheader">Taxas em {dias === 1 ? "1 dia" : `${dias} dias`}<Dica texto="O que a pool pagou de verdade nesse prazo para esse valor, numa faixa montada no começo do prazo em volta do preço daquele dia e deixada parada. Taxas só entram enquanto o preço está dentro da faixa." /></span>
              <span role="columnheader">Na faixa<Dica t="tempoFaixa" /></span>
              <span role="columnheader">Valor no fim<Dica texto="O seu valor no fim do prazo: as taxas mais a subida ou descida das moedas. As moedas sobem e caem com ou sem pool; a pool só aumenta um pouco essa variação." /></span>
              <span role="columnheader">Risco<Dica texto="Pelo tipo de par: dólar com dólar é baixo; uma moeda e dólar é médio; duas moedas que variam ou moeda fora da sua lista é alto. A análise completa fica em Descobrir." /></span>
            </div>
            {r.lista.map((l) => (
              <div key={l.pool.rede + l.pool.endereco} className={`calc-linha ${l.exagero ? "calc-exagero" : ""}`} role="row">
                <span className="calc-pool" role="cell">
                  <Tks par={l.pool.par} />
                  <span>
                    <Link to={`/descobrir/${l.pool.rede}/${l.pool.protocolo}/${l.pool.endereco}`} className="calc-nome" title="Ver o gráfico e a análise dessa pool"><b>{l.pool.par.join(" / ")}</b></Link>
                    <small><RedeP r={l.pool.rede} curto /> {l.pool.dex} · taxa {l.pool.fee} · faixa ±{fm(l.largura, l.largura < 1 ? 1 : 0)}%</small>
                  </span>
                </span>
                <span className="calc-taxas" role="cell" data-r={`Taxas em ${dias === 1 ? "1 dia" : `${dias} dias`}`}>
                  {l.exagero ? (
                    <>
                      <b className="warn">conta exagerada</b>
                      <small>deu mais de 500% ao ano: pool com pouco dinheiro, a conta não serve</small>
                    </>
                  ) : (
                    <>
                      <b className="up">{usdA(l.taxas * k)}</b>
                      <small>cerca de {usdA((l.taxas * k) / l.dias)} por dia</small>
                    </>
                  )}
                </span>
                <span className="m" role="cell" data-r="Na faixa"><b className={l.naFaixa >= 60 ? "" : "warn"}>{fm(l.naFaixa, 0)}%</b><small className="dim"> do tempo</small></span>
                <span role="cell" data-r="Valor no fim">
                  <b className="m">{usd(valor + l.resultado * k)}</b>
                  <small className={`m ${Math.abs(l.moedas * k) < 0.005 ? "dim" : l.moedas >= 0 ? "up" : "down"}`}>moedas {sinal(l.moedas * k)}</small>
                </span>
                <span role="cell" data-r="Risco"><span className={`tag ${TOM_RISCO[l.risco]}`}>{l.risco}</span></span>
              </div>
            ))}
          </div>
          {(r.falhas.length > 0 || r.falhasRedes.length > 0) && (
            <div className="note w" style={{ marginTop: 12 }}>
              {r.falhasRedes.length > 0 && <>O Revert não respondeu para {r.falhasRedes.map((x) => REDES[x as Rede]?.nome ?? x).join(", ")}. </>}
              {r.falhas.length > 0 && <>Ficaram de fora: {r.falhas.join(", ")} (pouco histórico ou o Revert não respondeu). </>}
            </div>
          )}
        </>
      )}

      <p className="opo-aviso">
        Conta feita com o que aconteceu de verdade no passado, não promessa: o próximo período pode render mais ou menos. Para saber se uma pool é segura, veja a análise em <Link to="/descobrir" className="up">Descobrir</Link>. Seu limite por pool em Ajustes é {usd(d.limite)}.
      </p>
    </>
  );
}

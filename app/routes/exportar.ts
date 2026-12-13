// Baixa as pools ou o histórico em CSV, para planilha ou para a declaração de imposto.
import type { Route } from "./+types/exportar";
import { tempoNaFaixa } from "~/lib/avisos.server";
import { lerAjustes, listarCarteiras, listarOcultas } from "~/lib/config.server";
import { montarCsv, num, txt } from "~/lib/csv";
import { ganhosComEstimativa } from "~/lib/ganhos-mes.server";
import { horaEm } from "~/lib/fuso";
import { REDES } from "~/lib/redes";
import { eventos, posicoesMontadas, velas } from "~/lib/revert/dados.server";
import { conferirHost } from "~/lib/seguranca.server";

const STATUS = { in: "Na faixa", borda: "Perto da borda", out: "Fora da faixa", fechada: "Encerrada" } as const;

export async function loader({ request }: Route.LoaderArgs) {
  // rota de recurso: o loader do root não roda aqui, então a trava de Host vem aqui também
  conferirHost(request);
  const q = new URL(request.url).searchParams;
  const o = q.get("o") === "historico" ? "historico" : q.get("o") === "dias" ? "dias" : "pools";
  const ver = q.get("ver") ?? "";
  const ajustes = lerAjustes();
  const lidas = await Promise.all(listarCarteiras().map((c) => posicoesMontadas(c.endereco, ajustes.redes, listarOcultas())));
  const todas = lidas.flatMap((l) => l.posicoes).filter((p) => (ver === "ocultas" ? p.oculta : ver === "todas" ? true : !p.oculta));
  const hoje = new Date().toISOString().slice(0, 10);
  const rede = (r: string) => REDES[r as keyof typeof REDES]?.nome ?? r;

  let csv: string;
  if (o === "dias") {
    const dias = await ganhosComEstimativa(lidas.flatMap((l) => l.posicoes), Date.now() - 365 * 24 * 3600 * 1000);
    csv = montarCsv(
      ["Dia", "Pool", "Taxas geradas (US$)", "Taxas sacadas (US$)", "Moedas (US$)", "Gás (US$)", "Total (US$)", "Observação"],
      dias.flatMap((d) => [
        [txt(d.dia), txt("TOTAL DO DIA"), num(d.taxas), num(d.sacado), num(d.moedas), num(d.gas), num(d.total), txt([d.estimado ? "estimado" : "", d.desde ? `medido desde ${horaEm(d.desde, ajustes.fuso)}` : "", d.diasJuntos > 1 ? `${d.diasJuntos} dias juntos` : ""].filter(Boolean).join("; "))],
        ...d.pools.map((p) => [txt(d.dia), txt(p.par), num(p.taxas), num(p.sacado), num(p.moedas), num(p.gas), num(p.total), txt([p.encerrada ? "encerrada" : "", p.nova ? "montada no dia" : "", p.estimado ? "estimado" : ""].filter(Boolean).join("; "))]),
      ]),
    );
  } else if (o === "pools") {
    const graficos = await Promise.allSettled(todas.map((p) => (p.status === "fechada" ? Promise.resolve(null) : velas(p, 720))));
    csv = montarCsv(
      ["Par", "Rede", "DEX", "Fee", "Posição", "Status", "Oculta", "Na pool (US$)", "Investido (US$)", "Resultado (US$)", "Resultado (%)", "Taxas geradas (US$)", "Taxas a coletar (US$)", "Taxas coletadas (US$)", "Ganho da pool: taxas menos perda com o preço (US$)", "Gás (US$)", "Faixa mín", "Faixa máx", "Preço agora", "Tempo na faixa (%)", "Idade (dias)", "Montada em"],
      todas.map((p, i) => {
        const g = graficos[i];
        const t = tempoNaFaixa(p, g.status === "fulfilled" ? g.value : null);
        return [
          txt(p.par.join("/")), txt(rede(p.rede)), txt(p.dex), txt(p.fee), txt(p.id), txt(STATUS[p.status]), txt(p.oculta ? "sim" : "não"),
          num(p.valor), num(p.investido), num(p.resultado), num(p.resultadoPct), num(p.taxasTotais), num(p.aguardando), num(p.coletadas), num(p.contraGuardar), num(p.gas),
          num(p.min, 8), num(p.max, 8), num(p.agora, 8), t ? num(t.pct, 1) : "", num(p.idadeDias, 1),
          txt(p.montadaEm ? new Date(p.montadaEm * 1000).toLocaleString("pt-BR") : ""),
        ];
      }),
    );
  } else {
    const linhas = todas
      .flatMap((p) => eventos(p).map((e) => ({ e, p })))
      .sort((a, b) => b.e.quando - a.e.quando)
      .map(({ e, p }) => [txt(new Date(e.quando * 1000).toLocaleString("pt-BR")), txt(p.par.join("/")), txt(rede(p.rede)), txt(p.dex), txt(p.id), txt(e.tipo), txt(e.texto), num(e.gas, 4), txt(e.tx ?? "")]);
    csv = montarCsv(["Data", "Par", "Rede", "DEX", "Posição", "Operação", "Moedas", "Gás (US$)", "Transação"], linhas);
  }
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="raiafi-${o}-${hoje}.csv"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

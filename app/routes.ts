import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/painel.tsx"),
  route("pools", "routes/pools.tsx"),
  route("pools/:rede/:protocolo/:id", "routes/pool.tsx"),
  route("descobrir", "routes/descobrir.tsx"),
  route("descobrir/oportunidades", "routes/oportunidades.ts"),
  route("descobrir/:rede/:dex/:pool", "routes/descobrir-pool.tsx"),
  route("ajustes", "routes/ajustes.tsx"),
  route("atualizar", "routes/atualizar.ts"),
  route("acao", "routes/acao.ts"),
  route("guia", "routes/guia.tsx"),
  route("conferencia", "routes/conferencia.tsx"),
  route("historico", "routes/historico.tsx"),
  route("avisos", "routes/avisos.tsx"),
  route("exportar", "routes/exportar.ts"),
  route("analises", "routes/analises.tsx"),
  route("laboratorio", "routes/laboratorio.tsx"),
  route("laboratorio/teste", "routes/laboratorio-teste.ts"),
  ...(["relatorios"] as const).map((t) => route(t, "routes/em-breve.tsx", { id: `em-breve-${t}` })),
  route("*", "routes/nao-encontrada.tsx"),
] satisfies RouteConfig;

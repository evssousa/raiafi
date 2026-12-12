import { Form, useLocation } from "react-router";

/** Botão que manda uma ação pequena para /acao e volta para a mesma página. */
export function Acao({ o, campos = {}, className = "b g sm", titulo, children }: { o: string; campos?: Record<string, string>; className?: string; titulo?: string; children: React.ReactNode }) {
  const loc = useLocation();
  return (
    <Form method="post" action="/acao" preventScrollReset style={{ display: "inline" }}>
      <input type="hidden" name="o" value={o} />
      <input type="hidden" name="de" value={loc.pathname + loc.search} />
      {Object.entries(campos).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <button className={className} title={titulo} aria-label={titulo}>{children}</button>
    </Form>
  );
}

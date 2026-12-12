import { Form, useLocation, useNavigation } from "react-router";
import { Ic } from "./Shell";

/** Descarta o cache do Revert (das chaves com este prefixo) e recarrega a página atual. */
export function Atualizar({ prefixo }: { prefixo: string }) {
  const loc = useLocation();
  const nav = useNavigation();
  const indo = nav.state !== "idle" && nav.formAction === "/atualizar";
  return (
    <Form method="post" action="/atualizar">
      <input type="hidden" name="de" value={loc.pathname + loc.search} />
      <input type="hidden" name="prefixo" value={prefixo} />
      <button className="b g" disabled={indo}><Ic n="sync" />{indo ? "Lendo o Revert…" : "Atualizar"}</button>
    </Form>
  );
}

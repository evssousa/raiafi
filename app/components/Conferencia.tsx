import { usd } from "~/lib/formato";
import type { Checagem } from "~/lib/revert/dados.server";

/** Lista de contas conferidas de uma pool: ✓ quando fecha, ! quando não fecha, com os dois lados da conta. */
export function ListaConferencia({ c }: { c: Checagem[] }) {
  return (
    <ul className="conf">
      {c.map((x) => (
        <li key={x.nome}>
          <span className={`i ${x.estado === "info" ? "info" : x.ok ? "ok" : "no"}`} aria-label={x.estado === "info" ? "diferença explicada" : x.ok ? "confere" : "não confere"}>{x.estado === "info" ? "≈" : x.ok ? "✓" : "!"}</span>
          <div>
            <b>{x.nome}</b>
            <p>{x.explica}</p>
            {x.a !== null && x.b !== null && (
              <div className="vals">
                {x.rotuloA} {usd(x.a)} · {x.rotuloB} {usd(x.b)}
                {x.estado !== "ok" && <span className={x.estado === "no" ? "warn" : "mut"}> · diferença {usd(Math.abs(x.a - x.b))}</span>}
              </div>
            )}
            {x.motivo && <p style={{ color: "var(--mut)" }}>{x.motivo}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

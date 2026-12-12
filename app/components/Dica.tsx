import { GLOSSARIO, type Termo } from "~/lib/glossario";

/** O "?" ao lado de um número: mostra o que ele quer dizer ao passar o mouse, tocar ou chegar pelo teclado. */
export function Dica({ t, texto }: { t?: Termo; texto?: string }) {
  const d = texto ?? (t ? GLOSSARIO[t][1] : "");
  return (
    <span className="help" tabIndex={0} role="note" aria-label={d} data-dica={d} onClick={(e) => e.preventDefault()}>
      ?
    </span>
  );
}

/** Rótulo com a dica do glossário: <Rot t="resultado" /> vira "Resultado ?". */
export function Rot({ t, children }: { t: Termo; children?: React.ReactNode }) {
  return (
    <>
      {children ?? GLOSSARIO[t][0]}
      <Dica t={t} />
    </>
  );
}

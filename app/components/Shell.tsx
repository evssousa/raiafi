import { useRef } from "react";
import { NavLink } from "react-router";
import { curto } from "~/lib/formato";

const ICONES = (
  <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
    <defs>
      <symbol id="i-painel" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></symbol>
      <symbol id="i-desc" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></symbol>
      <symbol id="i-pools" viewBox="0 0 24 24"><path d="M3 8c2 0 2-2 4.5-2S10 8 12 8s2-2 4.5-2S19 8 21 8M3 13c2 0 2-2 4.5-2s2.5 2 4.5 2 2-2 4.5-2 2.5 2 4.5 2M3 18c2 0 2-2 4.5-2s2.5 2 4.5 2 2-2 4.5-2 2.5 2 4.5 2" /></symbol>
      <symbol id="i-lab" viewBox="0 0 24 24"><path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3" /><path d="M7.5 14h9" /></symbol>
      <symbol id="i-hist" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></symbol>
      <symbol id="i-anal" viewBox="0 0 24 24"><path d="M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6" /></symbol>
      <symbol id="i-rel" viewBox="0 0 24 24"><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5M10 17v-3M13 17v-5M16 17v-2" /></symbol>
      <symbol id="i-av" viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></symbol>
      <symbol id="i-conf" viewBox="0 0 24 24"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></symbol>
      <symbol id="i-ok" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.8 2.8L16.5 9.5" /></symbol>
      <symbol id="i-guia" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M9.6 9.3a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.6M12 17.2v.1" /></symbol>
      <symbol id="i-volta" viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></symbol>
      <symbol id="i-sync" viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4h-4" /></symbol>
    </defs>
  </svg>
);

export const Ic = ({ n }: { n: string }) => (
  <svg aria-hidden="true">
    <use href={`#i-${n}`} />
  </svg>
);

const MENU = [
  ["/", "painel", "Painel"],
  ["/descobrir", "desc", "Descobrir"],
  ["/pools", "pools", "Pools"],
  ["/laboratorio", "lab", "Laboratório"],
  ["/historico", "hist", "Histórico"],
  ["/analises", "anal", "Ganhos por dia"],
  ["/relatorios", "rel", "Relatórios"],
  ["/avisos", "av", "Avisos"],
  ["/ajustes", "conf", "Ajustes e limites"],
] as const;

const AJUDA = [
  ["/conferencia", "ok", "Conferência"],
  ["/guia", "guia", "Guia para iniciantes"],
] as const;

const cls = ({ isActive }: { isActive: boolean }) => (isActive ? "on" : "");

export function Logo() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#3AA8E8" />
      <path d="M7 11h18M7 21h18" stroke="#04131D" strokeWidth="2.2" strokeDasharray="2.6 2.2" />
      <circle cx="19" cy="16" r="3.4" fill="#04131D" />
    </svg>
  );
}

export function Shell({ carteira, avisos, children }: { carteira: string | null; avisos: number; children: React.ReactNode }) {
  const mais = useRef<HTMLDetailsElement>(null);
  return (
    <>
      {ICONES}
      <div className="app">
        <aside className="side">
          <div className="logo">
            <Logo />
            <span>
              Raia<b>Fi</b>
            </span>
          </div>
          <div className="lb">Menu principal</div>
          <nav className="nav" aria-label="Menu principal">
            {MENU.map(([to, ic, nome]) => (
              <NavLink key={to} to={to} end={to === "/"} className={cls}>
                <Ic n={ic} />
                {nome}
                {to === "/avisos" && avisos > 0 && <span className="badge" aria-label={`${avisos} não lidos`}>{avisos > 99 ? "99+" : avisos}</span>}
              </NavLink>
            ))}
          </nav>
          <div className="lb">Ajuda</div>
          <nav className="nav" aria-label="Ajuda">
            {AJUDA.map(([to, ic, nome]) => (
              <NavLink key={to} to={to} className={cls}>
                <Ic n={ic} />
                {nome}
              </NavLink>
            ))}
          </nav>
          <div className="side-foot">
            <div className="wal">
              <i>M</i>
              <div>
                <b>{carteira ? curto(carteira) : "nenhuma carteira"}</b>
                {carteira ? "observada, só leitura" : "adicione em Ajustes"}
              </div>
            </div>
            <div className="robo-mini">
              <span className="d" style={{ background: "var(--dim)" }} />
              Robô desligado nesta fase (só leitura)
            </div>
          </div>
        </aside>
        <main id="conteudo">{children}</main>
      </div>
      <nav className="bnav" aria-label="Menu">
        {MENU.filter((m) => ["/", "/descobrir", "/pools", "/avisos", "/ajustes"].includes(m[0])).map(([to, ic, nome]) => (
          <NavLink key={to} to={to} end={to === "/"} className={cls}>
            <Ic n={ic} />
            {to === "/avisos" && avisos > 0 && <span className="badge">{avisos > 99 ? "99+" : avisos}</span>}
            {nome === "Ajustes e limites" ? "Ajustes" : nome}
          </NavLink>
        ))}
        <details className="mais" ref={mais}>
          <summary aria-label="Mais telas">
            <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
            Mais
          </summary>
          <div className="mais-p" onClick={() => mais.current?.removeAttribute("open")}>
            {[...MENU, ...AJUDA].filter((m) => !["/", "/descobrir", "/pools", "/avisos", "/ajustes"].includes(m[0])).map(([to, ic, nome]) => (
              <NavLink key={to} to={to} className={cls}>
                <Ic n={ic} />
                {nome}
              </NavLink>
            ))}
          </div>
        </details>
      </nav>
    </>
  );
}

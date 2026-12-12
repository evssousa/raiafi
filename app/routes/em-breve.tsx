import { Link, useLocation } from "react-router";

const TELAS: Record<string, [string, string, number]> = {
  laboratorio: ["Laboratório", "Testa regras de faixa e de remontagem com os dados reais dos últimos 30 dias e dá o selo validada.", 2],
  analises: ["Análises", "Quanto cada pool rendeu, quanto custou e por quê, separado por rede.", 3],
  relatorios: ["Relatórios", "Resultado mês a mês em PDF. Por enquanto, as pools e o histórico já saem em CSV (botão Exportar em Pools e em Histórico).", 3],
};

export const meta = () => [{ title: "Em breve · RaiaFi" }];

export default function EmBreve() {
  const t = useLocation().pathname.slice(1);
  const [nome, texto, fase] = TELAS[t] ?? ["Em breve", "", 2];
  return (
    <>
      <div className="top"><div><h1>{nome}</h1><div className="lb">Chega na fase {fase}</div></div></div>
      <div className="c" style={{ maxWidth: 640 }}>
        <p style={{ margin: "0 0 16px", color: "var(--mut)" }}>{texto}</p>
        <Link className="b g" to="/">Voltar ao Painel</Link>
      </div>
    </>
  );
}

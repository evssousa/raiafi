import { Link, useLocation } from "react-router";

const TELAS: Record<string, [string, string, number]> = {
  laboratorio: ["Laboratório", "Testa regras de faixa e de remontagem com os dados reais dos últimos 30 dias e dá o selo validada.", 2],
  historico: ["Histórico", "Todas as operações das suas pools, com gás, motivo e quem executou. Por enquanto, o histórico de cada pool aparece na página dela.", 5],
  analises: ["Análises", "Quanto cada pool rendeu, quanto custou e por quê, separado por rede.", 5],
  relatorios: ["Relatórios", "Resultado mês a mês, exportável em PDF e CSV.", 5],
  avisos: ["Avisos", "Saiu da faixa, perto da borda, remontagem, limite de perda: tudo aqui na plataforma.", 4],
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

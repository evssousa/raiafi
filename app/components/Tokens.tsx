import { useState } from "react";
import { REDES, type Rede } from "~/lib/redes";

const LOGO: Record<string, string> = { ETH: "eth", WETH: "eth", USDC: "usdc", "USDC.E": "usdc", USDT: "usdt", USDT0: "usdt", BNB: "bnb", WBNB: "bnb", POL: "matic", WPOL: "matic", MATIC: "matic", WMATIC: "matic", BTCB: "btc", WBTC: "btc", DAI: "dai", CAKE: "cake", LINK: "link", UNI: "uni" };
const COR: Record<string, string> = { USDG: "#2F8F5B", NVDA: "#76B900", TSLA: "#C8102E", AAPL: "#555", AMZN: "#FF9900" };
const ACOES = new Set(["NVDA", "TSLA", "AAPL", "AMZN", "MSFT", "GOOGL", "META", "SPCX", "COIN", "HOOD"]);

export function Tk({ s }: { s: string }) {
  const S = s.toUpperCase();
  const [falhou, setFalhou] = useState(false);
  if (LOGO[S] && !falhou)
    return <img src={`https://cdn.jsdelivr.net/gh/spothq/cryptocurrency-icons@master/svg/color/${LOGO[S]}.svg`} alt={s} width={26} height={26} onError={() => setFalhou(true)} />;
  if (ACOES.has(S))
    return (
      <span className="tk eq" style={{ background: COR[S] ?? "#33424d" }}>
        {S}
      </span>
    );
  return (
    <span className="tk" style={{ background: COR[S] ?? "#33424d" }}>
      {S[0] ?? "?"}
    </span>
  );
}

export const Tks = ({ par }: { par: readonly string[] }) => (
  <span className="tks">
    {par.map((s, i) => (
      <Tk key={i} s={s} />
    ))}
  </span>
);

export const RedeP = ({ r, curto = false }: { r: Rede | string; curto?: boolean }) => {
  const info = REDES[r as Rede];
  return (
    <span className="redep" style={{ "--c": info?.cor ?? "var(--mut)" } as React.CSSProperties}>
      {info ? (curto ? info.curto : info.nome) : r}
    </span>
  );
};

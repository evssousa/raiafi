// Redes e DEXs que o RaiaFi conhece (nomes iguais aos do Revert).
export const REDES = {
  bnb: { nome: "BNB Chain", curto: "BNB", cor: "#d28e05", explorador: "https://bscscan.com" },
  polygon: { nome: "Polygon", curto: "Polygon", cor: "#9887ef", explorador: "https://polygonscan.com" },
  robinhood: { nome: "Robinhood Chain", curto: "Robinhood", cor: "#00a888", explorador: "" }, // explorador oficial a confirmar
  arbitrum: { nome: "Arbitrum", curto: "Arbitrum", cor: "#5b8def", explorador: "https://arbiscan.io" },
  base: { nome: "Base", curto: "Base", cor: "#4f7cff", explorador: "https://basescan.org" },
  mainnet: { nome: "Ethereum", curto: "Ethereum", cor: "#8c9aa5", explorador: "https://etherscan.io" },
} as const;

export type Rede = keyof typeof REDES;

export const DEXS: Record<string, string> = {
  uniswapv3: "Uniswap v3",
  uniswapv4: "Uniswap v4",
  pancakeswapv3: "PancakeSwap v3",
  aerodrome: "Aerodrome",
  aerodromev2: "Aerodrome v2",
  aerodromev3: "Aerodrome v3",
  aero: "Aero",
};

/** DEXs em que o Revert dá velas de preço e simulação (conferido em 2026-12-12: PancakeSwap ainda não). */
export const DEX_COM_HISTORICO = new Set(["uniswapv3", "uniswapv4"]);

export const ehRede = (r: string): r is Rede => r in REDES;

/** fee_tier vem em centésimos de ponto-base: 500 = 0,05%. */
export const fee = (tier: string | number) => `${(Number(tier) / 10000).toLocaleString("pt-BR", { maximumFractionDigits: 3 })}%`;

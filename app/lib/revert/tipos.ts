// Formato das respostas do Revert que o RaiaFi usa (conferido em 2026-12-12, servidor v1.10.0).
// Números chegam como texto decimal; convertemos com `n()` em dados.server.ts.

export type Token = { address: string; symbol: string; decimals: number; price?: string };

type Medida = { pnl?: string; roi?: string; apr?: string; il?: string; fee_apr?: string; pool_pnl?: string; pool_apr?: string };
/** hodl: contra guardar as moedas depositadas; usd: contra os dólares depositados, no preço da hora (roi em %). */
export type Desempenho = { hodl?: Medida; usd?: Medida };

export type PosicaoLista = {
  nft_id: number;
  owner: string;
  network: string;
  protocol: string;
  pool: string;
  fee_tier: string;
  token0: string;
  token1: string;
  tick_lower: number;
  tick_upper: number;
  in_range: boolean;
  exited: boolean;
  underlying_value?: string;
  age_days?: number;
  performance?: Desempenho;
  tokens: Record<string, Token>;
};

export type FluxoCaixa = {
  type: string;
  timestamp: number;
  tx_hash?: string;
  amount0?: string;
  amount1?: string;
  amount_usd?: string;
  deposited_token0?: number;
  deposited_token1?: number;
};

export type PosicaoDetalhe = PosicaoLista & {
  real_owner?: string;
  og_owner?: string;
  pool_tick: number;
  pool_price: string;
  price_lower: string;
  price_upper: string;
  current_amount0: string;
  current_amount1: string;
  total_fees0: string;
  total_fees1: string;
  uncollected_fees0: string;
  uncollected_fees1: string;
  collected_fees0: string;
  collected_fees1: string;
  fees_value?: string;
  total_deposits0?: string;
  total_deposits1?: string;
  total_withdrawn0?: string;
  total_withdrawn1?: string;
  deposits_value?: string;
  withdrawals_value?: string;
  autocompounding: boolean;
  first_mint_ts: number;
  cash_flows: FluxoCaixa[];
  changes_24h?: { pnl?: string; fee_apr_change?: string };
};

export type Paginado<T> = { success: boolean; data: T[]; pagination?: { has_next?: boolean; next_cursor?: string; next_offset?: number; total_count?: number } };

export type PoolDescoberta = {
  address: string;
  network: string;
  exchange: string;
  fee_tier: string;
  token0: string;
  token1: string;
  token0_symbol: string;
  token1_symbol: string;
  tvl_usd: string;
  active_tvl_usd?: string;
  volume_usd: string;
  fees_usd: string;
  fee_apr: string;
  active_liquidity_fee_apr?: string;
  fees_to_tvl: string;
  rewards_apr?: string;
  fees_change?: string;
  tvl_change?: string;
  age_days: string;
  created_at: number;
};

export type Vela = { timestamp: number; open: string; high: string; low: string; close: string; volume_usd: string; reserves_usd?: string; tick?: number; token0_price_usd?: string; token1_price_usd?: string };

export type HistoricoPool = {
  capabilities: string[];
  reason?: string;
  periods: Vela[];
  summary: null | { price_change_pct: string; min_price: string; max_price: string; open_price: string; close_price: string };
};

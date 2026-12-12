# MCP do Revert

Consultado direto no servidor em 2026-12-12 (versão 1.10.0).

- Endpoint público (sem chave): `https://mcp.revert.finance/mcp` (Streamable HTTP). É o que o RaiaFi usa.
- Endpoint de conta: `https://mcp.revert.finance/account/mcp`, exige OAuth 2.1 com escopos
  `account:read tx:prepare`. Só se o público não bastar para listar as posições do dono.
- Página de descrição: `https://mcp.revert.finance/`.
- O servidor **nunca** pede, guarda ou recebe chave privada e **não** assina, retransmite ou envia
  transações. Só prepara transações sem assinatura e gera links do site do Revert.

## Redes com montagem de posição (`prepare_create_position`)

| Rede | chain id | Exchanges |
|---|---|---|
| BNB Chain | 56 | PancakeSwap v3, Uniswap v3 |
| Polygon | 137 | Uniswap v3 |
| Robinhood Chain | 4663 | Uniswap v3, Uniswap v4 |
| Arbitrum | 42161 | PancakeSwap v3, Uniswap v3, Uniswap v4 |
| Base | 8453 | Aerodrome (v1, v2, v3), PancakeSwap v3, Uniswap v3, Uniswap v4 |
| Ethereum | 1 | Uniswap v3, Uniswap v4, Ekubo |
| Optimism | 10 | Uniswap v3 |
| Unichain | 130 | Uniswap v3, Uniswap v4 |

Solana não é suportada.

## Ferramentas que o RaiaFi usa

| Grupo | Ferramentas |
|---|---|
| Leitura | `search_tokens`, `discover_pools` (filtros de TVL, volume, taxas, idade, `stablecoins`, `rwa`, rede, exchange, período), `get_positions`, `get_position_details`, `get_pool_state`, `get_protocol_capabilities`, `get_chain_status` |
| Laboratório | `get_pool_history` (velas de 1 h, 24 a 720 h, preço, volume, TVL), `simulate_position_range` (faixa fixa: taxas, APR, perda impermanente, resultado vs HODL, % na faixa) |
| Faixa | `normalize_position_range` (preço humano → ticks alinhados; nunca calcular tick na mão) |
| Ações (sem assinatura) | `prepare_create_position`, `prepare_increase_liquidity`, `prepare_move_range`, `prepare_withdraw_liquidity`, `prepare_collect_fees`, `prepare_compound_fees`, `confirm_transaction` |
| Automação | `get_position_automations`, `prepare_configure_auto_range`, `prepare_configure_auto_compound`, `prepare_configure_auto_exit` |
| Site do Revert | `open_position_creator`, `open_position_action` (alternativa: abrir já preenchido no site) |
| Não usadas por ora | Revert Lend (empréstimo, alavancagem), staking Aerodrome, Merkl |

## Fluxo de uma transação

1. `prepare_*` devolve primeiro as **aprovações finitas** necessárias (se houver).
2. Dono assina as aprovações na MetaMask; esperar recibo confirmado.
3. Chamar `prepare_*` de novo: devolve **uma** transação cotada na hora e simulada.
4. Dono assina; depois de minerada, `confirm_transaction` com o digest do plano e o hash.
5. Cotação de swap pela 0x; RFQ desligado por padrão (janela de 45 s se ligado). Expirou → reconstruir.

## Parâmetros das automações

- **Auto-Range**: dispara quando `tick >= tickUpper + upper_tick_limit` ou `tick < tickLower - lower_tick_limit`
  (0 = na borda); nova faixa = tick atual + `lower_tick_delta` / `upper_tick_delta`. Slippage por moeda
  (padrão 1%), `max_reward_bps` do keeper (padrão 2%), `only_fees` (paga o keeper só das taxas).
  **Não tem gatilho por tempo** e sempre centra no preço atual.
- **Auto-Compound**: só ligar/desligar. O Revert decide quando reinvestir. Taxa de 2% sobre o reinvestido (docs).
- **Auto-Exit**: gatilho de preço por baixo (`token0_trigger_tick`) e por cima (`token1_trigger_tick`);
  opção de trocar tudo para uma das moedas na saída. Usado como trava de perda máxima ou lucro alvo.

## Ações tokenizadas (ativos regulados)

Antes de montar, o Revert devolve um link de elegibilidade: o dono abre, confirma 4 declarações com uma
assinatura da carteira (EIP-191), válida por 90 dias. O site também checa a região do navegador. O agente
nunca recebe a assinatura.

## Conferido na prática (2026-12-12)

- `get_positions` com `account` funciona no endpoint público, sem OAuth.
- `get_pool_history` e `simulate_position_range` não funcionam em PancakeSwap v3 ("Backtesting isn't
  available for this exchange yet"); funcionam em Uniswap v3.
- Resultado em dólar: `performance.usd` do detalhe da posição; `deposits_value` é no preço de hoje.
- A lista padrão do `discover_pools` vem cheia de pools recém-criadas de tokens de lançamento: filtrar
  sempre por `min_age` e `min_tvl`.
Detalhes em [fase-1.md](fase-1.md).

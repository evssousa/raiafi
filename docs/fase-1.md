# Fase 1: app local, só leitura

Objetivo: o RaiaFi rodando no computador do dono, com o visual do protótipo v4, lendo dados reais
do Revert. Nada é assinado nesta fase; a MetaMask entra na fase 3.

## O que já foi conferido no MCP do Revert (2026-12-12)

- `get_positions` público aceita `account` (endereço do dono): lê as posições **sem OAuth**.
  Com `account` a paginação é por `cursor`. Cada posição traz `nft_id`, `pool`, `tick_lower/upper`,
  `in_range`, `underlying_value`, `age_days`, `performance.hodl` (pnl, roi, apr, il, fee_apr) e `tokens`.
- `get_position_details` traz `cash_flows` (depósitos, retiradas, coletas, gás com `amount_usd` e
  `tx_hash`), `fees_value`, `price_lower/upper`, `autocompounding`: base do Histórico da pool.
- `discover_pools` traz `tvl_usd`, `active_tvl_usd`, `volume_usd`, `fees_usd`, `fee_apr`,
  `active_liquidity_fee_apr`, `fees_to_tvl`, `age_days`, `exchange`, `fee_tier`. A lista padrão vem
  cheia de pools recém-criadas e de tokens de lançamento: o Descobrir **sempre** filtra por idade
  mínima, liquidez mínima e moedas aceitas (Ajustes).
- `get_pool_state`: preço e tick atuais, com orientação explícita (`quote_token units per base_token`).
- `get_pool_history` (velas de 1 h, 24 a 720 h) e `simulate_position_range` **não funcionam em
  PancakeSwap v3** ("Backtesting isn't available for this exchange yet"). Funcionam em Uniswap v3
  (testado em BNB) e, pela lista de capacidades, nas demais Uniswap. Consequência: na BNB, pools da
  PancakeSwap aparecem no Descobrir e no Painel, mas sem gráfico de velas nem "Simulado 30 dias"
  até o Revert liberar; o app mostra isso com clareza em vez de inventar número.
- **Resultado em dólar:** use `performance.usd` do `get_position_details` (`pnl` em US$, `roi` em %),
  que compara com os dólares depositados no preço da hora. `deposits_value` vem no preço de **hoje**,
  então não serve para resultado. `performance.hodl.pnl` é o "contra só guardar" (conferido: bate com
  a conta feita no RaiaFi a partir de `total_deposits0/1` e dos preços atuais).
- Segurança do app: o React Router já recusa POST de outra origem, e o RaiaFi ainda confere
  `Host` (só 127.0.0.1/localhost) e `Origin` em toda ação.
- Valores chegam como texto decimal: converter com cuidado (nunca somar APR de taxas com APR de
  recompensas, a menos que `yield_semantics.additive` seja `true`).

## Estrutura

```
raiafi/
  app/
    root.tsx, app.css, routes.ts
    routes/  painel, pools, pool, descobrir, ajustes, em-breve
    components/  Shell (menu lateral + barra do celular), Tokens, Faixa, Velas, Kpi
    lib/
      revert/cliente.server.ts   cliente MCP (Streamable HTTP), reconecta se a sessão cair
      revert/tipos.ts            tipos das respostas usadas
      revert/dados.server.ts     funções de alto nível com cache
      db.server.ts               SQLite (node:sqlite) em dados/raiafi.sqlite
      config.server.ts           ajustes e carteiras observadas
      formato.ts                 números em pt-BR (US$ 1.234,56)
  dados/   (fora do git)
```

## Segurança desta fase

- Servidor só em `127.0.0.1` (dev e produção local).
- Nenhuma chave, frase-semente ou token guardado. A carteira é só um **endereço público** validado
  por regex (`0x` + 40 hex) e guardado no SQLite local.
- Formulários com `POST` e validação no servidor; nada de HTML vindo do Revert é injetado na página.
- O endereço do dono só vai para o Revert (é o que a consulta exige); nunca para outro serviço.

## Telas desta fase

| Tela | Dados |
|---|---|
| Painel | KPIs somando as posições abertas; cartões de pool com faixa e status; onde o dinheiro está por rede |
| Pools | lista de todas as posições (abertas e encerradas) |
| Pool | cabeçalho, preço, faixa, velas (quando a DEX permite), histórico de `cash_flows`, taxas, contra só guardar |
| Descobrir | `discover_pools` nas redes ligadas, filtros, nota 0–100 calculada no RaiaFi |
| Ajustes e limites | carteiras observadas, redes ligadas, moedas aceitas, limites (guardados já, usados nas fases 3 e 4) |
| Demais itens do menu | página "chega na fase N", para o menu já ficar completo |

## Nota 0–100 (Descobrir)

Mesma ideia do protótipo, com o que o Revert dá:
- Giro (até 35): `fees_to_tvl` diário; saturando em 0,5% ao dia.
- APY sustentável (até 25): `fee_apr`, pontuando até 60% e perdendo ponto acima de 150% (vitrine).
- Profundidade (até 20): `tvl_usd` em escala log, de US$ 100 mil a US$ 20 mi.
- Segurança do par (até 20): moedas da lista aceita, idade da pool, par de dólar com dólar.

## Andamento (2026-12-12)

Feito e testado com uma carteira pública qualquer da Polygon (removida depois do teste):
- Painel com KPIs, cartões de pool com faixa e status, últimas operações, onde o dinheiro está.
- Pools (tabela), Pool (faixa, preço, velas de 30 dias com a faixa, histórico de `cash_flows`,
  composição, taxas, contra só guardar).
- Descobrir com filtros por rede, DEX, risco e "só moedas da minha lista" (padrão), sugestões por
  perfil e nota 0–100.
- Ajustes: limites, redes, moedas, carteiras observadas (recusa chave privada e frase-semente coladas
  por engano).
- Travas de segurança: só 127.0.0.1, `Host` e `Origin` conferidos.

Pedidos do dono depois do primeiro uso (feitos em 2026-12-12):
- **Ocultar pool**: tira a pool de todos os totais, do Painel e da Conferência; fica em Pools > Ocultas
  com botão Mostrar. Guardado na tabela `ocultas` (chave `rede:protocolo:id`).
- **Cartão compacto**: abas Completo/Compacto no Painel; preferência guardada em `ajustes` ('prefs').
- **Conferência** (`/conferencia`, e um cartão no Painel e na Pool): 5 contas refeitas por pool, com
  tolerância de US$ 1 ou 1%. A conta "investido + resultado = na pool + taxas + o que saiu" vira
  aviso (≈) quando há taxas coletadas ou retiradas, porque o Revert as valoriza pelo preço do dia da
  coleta e isso não dá para refazer aqui.
- **Guia para iniciantes** (`/guia`) e cartão de boas-vindas no Painel até marcar como lido.
- `RAIAFI_DADOS` muda a pasta do banco (usado para testar com uma cópia sem tocar nos dados do dono).

Com uma cópia dos dados reais do dono (6 pools em BNB, Polygon e Robinhood): 29 de 30 contas fecharam.
A única diferença era a WMATIC/OC (US$ 0,02 na pool, taxas coletadas no passado), explicada acima.

Falta na fase 1:
- Testar com a carteira real do dono (Robinhood, BNB com PancakeSwap, posições encerradas).
- Explorador de blocos da Robinhood Chain (link de transação fica escondido até confirmar o endereço).
- Nota do Descobrir: calibrar com o dono (hoje giro e APR medem quase a mesma coisa).

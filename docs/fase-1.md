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

As 8 ideias aprovadas pelo dono (feitas em 2026-12-12):
- **Avisos** (`/avisos`, contador no menu): tabelas `estados` (última situação vista) e `avisos`. A cada
  leitura nova (não a do cache velho) `registrarLeitura` compara a faixa de cada pool e o limite de perda
  por posição; o Painel vigia o limite do total. Pool oculta não gera aviso; o mesmo aviso não se repete
  em 6 h (preço indo e voltando na borda).
- **Tempo na faixa** (Pool e coluna em Pools): pelas velas de 1 h do Revert desde a montagem (precisa de
  6 velas); sem histórico (PancakeSwap, pools novas) usa a tabela `amostras`, uma leitura a cada 10 min.
- **Sugerir ocultar**: Ajustes > "Sugerir ocultar pools abaixo de" (padrão US$ 1). "Deixar como está" e
  "Mostrar" gravam em `nao_sugerir`; Ajustes tem "Voltar a sugerir".
- **Filtro no Painel** por rede e por moeda (`?rede=` / `?moeda=`); o limite de perda segue sobre o total.
- **Ver no Revert**: link para `revert.finance/account/<carteira>` (o link de posição avulsa varia por
  protocolo e não é documentado).
- **CSV** (`/exportar?o=pools|historico`): ; entre colunas, vírgula decimal, BOM; texto que começa com
  = + - @ ganha apóstrofo (nome de token pode ser uma fórmula maliciosa). Trava de Host no próprio loader.
- **Histórico** (`/historico`) deixou de ser "em breve": todas as operações, com exportação.
- **Dicas (?)** em todos os números, vindas de `app/lib/glossario.ts` (o mesmo texto do guia).
- **Celular**: menu "Mais" na barra de baixo (Histórico, Conferência, Guia etc.), KPI e linha compacta
  ajustados, menos datas no gráfico em tela estreita. Para testar: iframe de 390 px (o Chrome headless
  não abre janela tão estreita).

Ajustes para iniciante (2026-12-12): `app/components/Limites.tsx`. Perfis prontos, cada limite como
pergunta, exemplo em dólar que muda enquanto digita e usa os números do dono (quantas pools passariam do
limite hoje, quanto em dólar dispara o aviso do total). Filtros do Descobrir, slippage e keeper ficam em
"Avançado". Padrão passou a ser o perfil Equilibrado (50% por pool, −15% por pool, −10% no total).

Ganhos por dia (2026-12-12): `ganhos.server.ts` (fotos e conta dia a dia) e `ganhos-mes.server.ts`
(estimativa dos dias antes da primeira foto). Conferido com os dados do dono: a soma das taxas estimadas
por dia bate com o total do Revert (BTW 1,41 + 3,65 = 5,06; EVAA 0,48 + 1,85 = 2,33) e a soma dos
resultados fecha com o resultado atual por centavos. O Revert não lista posições encerradas, então pools
fechadas antes não entram no mês.

Com uma cópia dos dados reais do dono (6 pools em BNB, Polygon e Robinhood): 29 de 30 contas fecharam.
A única diferença era a WMATIC/OC (US$ 0,02 na pool, taxas coletadas no passado), explicada acima.

Falta na fase 1:
- Testar com a carteira real do dono (Robinhood, BNB com PancakeSwap, posições encerradas).
- Explorador de blocos da Robinhood Chain (link de transação fica escondido até confirmar o endereço).
- Nota do Descobrir: calibrar com o dono (hoje giro e APR medem quase a mesma coisa).

## Boas oportunidades (Descobrir, 2026-12-12)

- Código: `app/lib/oportunidades.server.ts` e a rota `/descobrir/oportunidades` (carrega à parte, a página abre na hora).
- Candidatas: pools Uniswap com liquidez ≥ US$ 100 mil e ≥ 30 dias (pisos fixos), maior nota, até 3 por rede, mais a melhor "dólar com dólar". Pools falsas descartadas (taxa dinâmica ou > 1%, liquidez absurda, mesma moeda dos dois lados).
- Por pool: velas de 30 dias (oscilação, pior tombo, dias com taxa, liquidez entrando/saindo) e `simulate_position_range` centrado no tick de 30 dias atrás (e de 7 dias atrás para a semana). Largura = oscilação de uma semana, e o dobro.
- Primeira análise leva ~40–65 s (cerca de 30 consultas); fica no cache 1 h (simulações) e 30 min (velas). "Atualizar" limpa tudo (prefixo `disc:`).
- Regras do veredito e do risco: ver decisoes.md.
- Simulador (2026-12-12): a pessoa digita quanto tem (começa no limite por pool de Ajustes) e escolhe 7, 14 ou 30 dias (o Revert guarda só 30).
  O valor muda os números na própria tela, sem nova consulta: o resultado de uma faixa é proporcional ao dinheiro, então o servidor manda tudo
  "para cada US$ 1.000" (nos textos, marcadores `⟦s…⟧`/`⟦u…⟧`) e a tela multiplica. O prazo refaz o teste para aquele período (`?dias=`).
  O veredito continua olhando o mês e a semana, qualquer que seja o prazo escolhido.

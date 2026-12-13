# Plano do RaiaFi

O RaiaFi é um robô que procura as melhores pools de liquidez concentrada, sugere a faixa de preço,
monta, remonta, coleta e reinveste com regras que você escolhe, e mostra se a pool está ganhando de
só guardar as moedas. Roda primeiro **só no computador do dono**. Vai para o GitHub (público, como portfólio; ver [seguranca.md](seguranca.md)) e para
a VPS só depois que o protótipo der resultado de verdade.

Inspiração: ferramentas de mercado de gestão de pools (análise em `docs/privado/`, fora do repositório). Fonte de dados
e de transações: o MCP do Revert (detalhes em [revert-mcp.md](revert-mcp.md)).

## Princípios

1. **Nenhuma chave privada, nunca.** O RaiaFi não pede, não guarda e não vê frase-semente nem chave.
   Ele lê endereços públicos e prepara transações. Quem assina é a MetaMask do dono.
2. **Automação pelos contratos do Revert.** O piloto automático usa Auto-Range, Auto-Compound e
   Auto-Exit do Revert (contratos auditados, permissão limitada à posição). O dono assina a permissão
   uma vez por posição; os robôs do Revert executam. O RaiaFi só configura e vigia.
3. **Estratégia validada antes de dinheiro.** Toda regra passa pelo Laboratório (simulação com dados
   reais dos últimos 30 dias) antes de poder ser ligada. O selo "validada" tem critério escrito.
4. **Resultado líquido sempre.** Taxas − variação de preço − gás − custo de swap − recompensa do keeper.
   Sempre comparado com "só guardar" (HODL).
5. **Risco configurável.** Limites de capital e de perda ficam na tela de Configurações; o robô respeita
   e para sozinho quando passam.
6. **Simples de ler.** Tela escura e calma, números grandes, uma cor por estado. Nada de neon.

## Redes

| Rede | Exchanges (via Revert) | Situação |
|---|---|---|
| BNB Chain | PancakeSwap v3, Uniswap v3 | fase 1 |
| Polygon | Uniswap v3 | fase 1 |
| Robinhood Chain | Uniswap v3 e v4 | fase 1 (ações tokenizadas moram aqui) |
| Arbitrum, Base, Ethereum, Optimism, Unichain | várias | liberadas nas Configurações, desligadas por padrão |
| Solana (Raydium, Orca) | não suportada pelo Revert | fase futura, outra fonte de dados e Phantom |

## Telas

| Tela | O que tem |
|---|---|
| **Painel** | Resultado líquido grande; taxas, gás, variação de preço; posições com status (na faixa, perto da borda, fora há X h); régua da faixa com o preço atual; capital por rede; últimas operações; avisos não lidos |
| **Descobrir** | Pools filtradas pelo perfil (conservador, equilibrado, agressivo) e pelas regras de risco; volume, liquidez, taxas 24h e 7d, idade; nota própria do RaiaFi (rendimento líquido simulado, não o APR bruto); filtro de ações tokenizadas |
| **Pool / posição** | Investido x valor agora, taxas geradas, dias aberta, gráfico de preço com as faixas de cada remontagem, comparação com HODL, histórico da posição, automações ligadas |
| **Montar posição** | Escolha da pool, faixa sugerida pelo Laboratório (ajustável), capital, rendimento estimado, montagem com o que tem na carteira (swap automático para a proporção), revisão da transação e assinatura |
| **Laboratório** | Simulação de faixas e de estratégias de remontagem com dados reais; comparação lado a lado; selo "validada" |
| **Piloto automático** | Por posição: regra de remontagem, reinvestimento, saída de proteção (perda máxima / lucro alvo); o que é executado pelo Revert e o que é só vigiado pelo RaiaFi |
| **Avisos** | Central de avisos na plataforma (saiu da faixa, voltou, remontou, coletou, limite atingido, pool melhor encontrada, transação pronta para assinar) |
| **Histórico e Relatórios** | Todas as operações; mês a mês; melhor pool; taxas x variação de preço |
| **Configurações** | Carteiras observadas, redes ligadas, perfil, limites de risco, intervalo do robô |

## Regras de risco (todas configuráveis)

| Regra | Padrão sugerido | Como é aplicada |
|---|---|---|
| Capital máximo no RaiaFi | definido pelo dono | bloqueia montar acima disso |
| Capital máximo por pool | 25% do total | bloqueia montar acima disso |
| Perda máxima por posição | −15% vs valor de entrada | Auto-Exit do Revert (gatilho de preço calculado) + aviso |
| Perda máxima total | −10% do capital | robô pausa sugestões e avisa; nada novo é montado |
| Redes permitidas | BNB, Polygon, Robinhood | filtro em Descobrir e em Montar |
| Liquidez mínima da pool | US$ 500 mil | filtro em Descobrir |
| Idade mínima da pool | 30 dias | filtro em Descobrir |
| Recompensa máxima do keeper | 1% (Revert usa 2% por padrão) | parâmetro do Auto-Range/Exit |
| Slippage máximo | 0,5% | parâmetro das transações |
| Só moedas que aceito segurar | lista do dono | quando a pool sai da faixa, sobra uma das moedas; só entram pools com moedas da lista |

## Estratégias

O que dá para **automatizar de verdade** (executado pelo Revert, sem o dono por perto):

- **Remontar quando o preço passa X% da borda** → Auto-Range (`lower/upper_tick_limit` = gatilho;
  `lower/upper_tick_delta` = largura da nova faixa, centrada no preço atual).
- **Reinvestir as taxas** → Auto-Compound (o Revert decide quando vale o gás; não há intervalo fixo).
- **Sair para proteger** → Auto-Exit (gatilho de preço por baixo e por cima; opção de trocar tudo para
  a moeda estável).

O que o RaiaFi **vigia e prepara para 1 clique** (o Revert não faz):

- "Ficou N horas fora da faixa" (regra por tempo).
- Remontar centrado no preço médio de entrada (o Auto-Range centra no preço atual).
- Reinvestir em intervalo fixo (3, 7, 14 dias) quando o dono preferir isso ao Auto-Compound.
- Trocar de pool quando outra rende claramente mais (com custo de saída e entrada descontado).
- Perda total passou do limite.

## Laboratório: como validar

1. **Calculadora de taxas** (pronto, 2026-12-13): a pessoa digita o valor e os dias (1 a 30) e escolhe a
   largura (automática, estreita ±5%, média ±10%, larga ±20%). Para as 12 pools de nota mais alta, o
   `simulate_position_range` do Revert monta a faixa há N dias em volta do preço daquele dia, parada até
   hoje. Mostra taxas em N dias e por dia, tempo na faixa, valor no fim e risco do par, da que mais pagou
   para a que menos pagou. Taxas acima de 500% ao ano aparecem como "conta exagerada" (pool rasa).
   Papéis: **Descobrir** diz se a pool é segura (nota, risco, veredito); **Laboratório** faz a conta.
2. **Estratégia com remontagem**: simulador próprio sobre `get_pool_history` (velas de 1 h, até 720 h).
   Regra por hora: se o preço passa o gatilho, remonta (cobra swap + gás + keeper); taxas da hora =
   volume da hora × taxa da pool × participação estimada da posição na liquidez ativa. Calibrado
   contra o `simulate_position_range` na mesma faixa sem remontagem (diferença aceitável: ±15%).
3. **Selo "validada"** (volta com o item 2, para as regras do robô): o Ganho da pool positivo no mês
   **e** em pelo menos 3 de 4 semanas, com perda dentro do limite por posição de Ajustes. Revalida toda
   semana; se perder o selo, avisa. (A 1ª versão, com 4 pontos de partida, foi retirada em 2026-12-13:
   o dono achou confusa.)
4. Limite honesto: 30 dias é pouco. Mostrar sempre "simulação, não promessa". Em fase posterior, buscar
   histórico mais longo (subgraph da exchange) se o dono quiser.

## Segurança

Modelo de ameaças completo (carteira, repositório público, serviço pago) em [seguranca.md](seguranca.md).

- Servidor escuta **só em 127.0.0.1**. Nada exposto na rede.
- Nenhum segredo no código. `.env` fora do git (por enquanto nem é necessário: o MCP público não tem chave).
- Antes de assinar, tela de revisão em português: o que a transação faz, rede, contrato, valores,
  aprovação (sempre **finita**, nunca "ilimitada"), simulação do Revert.
- **Lista de contratos permitidos** (V3Utils, V4Utils, Auto-Range, Auto-Compound, Auto-Exit e
  gerenciadores de posição das exchanges, por rede). Transação para endereço fora da lista é bloqueada.
- Confere a rede da MetaMask antes de pedir assinatura.
- Depois de minerada, `confirm_transaction` confere a transação contra o plano.
- Recomendação: **carteira separada** para o RaiaFi, com só o capital das pools.
- Ações tokenizadas: o Revert pede uma confirmação de elegibilidade assinada no site dele (válida 90
  dias) e checa a região. O RaiaFi só manda o link; a assinatura não passa por ele.
- Dependências fixadas e poucas. `npm audit` antes de cada fase.
- Na VPS (fase 6): atrás de login próprio + Cloudflare Access ou VPN; nunca aberto ao público.

## Arquitetura

| Parte | Escolha | Por quê |
|---|---|---|
| App | React Router v7 (modo framework) + TypeScript | mesmo padrão dos sites; fácil levar para a VPS (Coolify) |
| Estilo | CSS próprio com variáveis (tema escuro) | sem framework pesado; visual do protótipo |
| Banco local | SQLite (`node:sqlite`, nativo do Node 24) | um arquivo, sem instalar nada; vira Postgres na VPS se precisar |
| Revert | cliente MCP (`@modelcontextprotocol/sdk`) no servidor, `https://mcp.revert.finance/mcp` | dados, backtest e transações sem assinatura |
| Carteira | `wagmi` + `viem`, conector injetado (MetaMask) | padrão do mercado; assina só no navegador |
| Robô | processo `worker` (Node) que roda a cada N minutos | vigia posições, calcula avisos, guarda histórico |
| Gráficos | SVG próprio (régua da faixa, preço) e uma lib leve para séries | controle do visual |

Pastas previstas: `app/` (telas), `app/lib/revert/` (cliente MCP + tipos), `app/lib/estrategia/`
(simulador, regras), `app/lib/risco/`, `app/lib/carteira/`, `worker/`, `dados/` (SQLite, fora do git).

## Fases

| Fase | Entrega | Mexe em dinheiro? |
|---|---|---|
| 0 | Docs, nome, protótipo do visual | não |
| 1 | Esqueleto local; cliente do Revert; Configurações (carteiras observadas por endereço, redes); Painel e Pool com posições reais; Descobrir; cache no SQLite | não (só leitura) |
| 2 | Laboratório: faixas e estratégias; selo "validada"; sugestão de faixa em Descobrir | não |
| 3 | Análises (por pool e por rede) e Relatórios mensais; ações tokenizadas (só acompanhar) | não |
| 4 | Robô em **modo sombra**: segue as regras e anota o que faria (remontar, coletar, sair), sem assinar nada; compara o resultado imaginado com o real | não |
| 5 | Conectar MetaMask; Montar posição (com swap para a proporção); coletar, reinvestir, remontar, sacar; tela de revisão; lista de contratos | sim, cada ação assinada pelo dono |
| 6 | Piloto automático (Auto-Range, Auto-Compound, Auto-Exit); robô local com regras vigiadas; regras de risco ativas | sim, dentro dos limites |
| 7 | GitHub público (portfólio) + VPS com login; depois, serviço pago para outras pessoas | — |

Regra do dono (2026-12-12): **tudo o que dá para fazer só lendo vem antes** de qualquer coisa que acione a
MetaMask. Histórico, central de avisos e CSV já saíram na fase 1.
| depois | Solana; Telegram; histórico mais longo para o Laboratório | — |

Primeiro teste com dinheiro: valor pequeno, uma pool de moeda estável (risco baixo), uma rede.

## A conferir na fase 1

- Se `get_positions` público filtra por dono (endereço) ou se precisa do endpoint de conta
  (`/account/mcp`, OAuth com escopos `account:read tx:prepare`).
- Quanto custa o gás típico de remontar em BNB, Polygon e Robinhood (entra na nota de cada pool).
- Como o Revert mostra as ações tokenizadas no `discover_pools` (`rwa: true`) e se a checagem de
  região aceita o Brasil.

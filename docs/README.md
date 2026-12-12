# Documentação e plano do RaiaFi

Esta pasta (`docs/`) é a memória do projeto. Tudo o que for decidido ou construído entra aqui,
para que qualquer pessoa (ou o Claude, depois de perder o contexto) saiba onde estamos
e o que vem a seguir.

**Regra:** toda tarefa concluída atualiza o status abaixo e o documento da área.

O RaiaFi é um robô de pools de liquidez concentrada: procura as melhores pools, sugere a faixa,
monta, remonta, coleta e reinveste com regras validadas em simulação, e compara tudo com "só guardar".
Usa o MCP do Revert (dados, backtest, transações sem assinatura) e a MetaMask do dono para assinar.
**Nunca guarda chave privada.** Roda só no computador do dono; GitHub privado e VPS depois que der
resultado. Domínios planejados: raiafi.app (principal) e raiafi.com.br.

## Documentos

| Arquivo | Conteúdo |
|---|---|
| [plano.md](plano.md) | Princípios, redes, telas, regras de risco, estratégias, Laboratório, segurança, arquitetura, fases |
| [revert-mcp.md](revert-mcp.md) | O que o MCP do Revert oferece: redes, ferramentas, fluxo de transação, parâmetros das automações |
| [referencia-pool-desk.md](referencia-pool-desk.md) | Análise do vídeo do Pool Desk (inspiração) e onde o RaiaFi faz melhor |
| [pool-desk-transcricao.txt](pool-desk-transcricao.txt) | Transcrição do vídeo, com minutagem |
| [decisoes.md](decisoes.md) | Registro de decisões (o quê, quando e por quê) |
| [fase-1.md](fase-1.md) | Fase 1 (app local, só leitura): o que o Revert devolve de verdade, estrutura, segurança, andamento |
| [prototipo-layout.html](prototipo-layout.html) | Protótipo v4, no molde do Pool Desk com identidade RaiaFi: 10 telas navegáveis (Painel, Pools, Pool com gráfico de velas e remontagens, Descobrir com nota 0–100, Nova pool em 3 passos com as regras do robô, Histórico, Análises, Relatórios, Avisos, Laboratório, Ajustes e limites) |
| [prototipo-layout-v3.html](prototipo-layout-v3.html) | Protótipo v3 ("piscina de competição"; dono achou que perdeu informações importantes) |
| [prototipo-layout-v2.html](prototipo-layout-v2.html) | Protótipo v2 ("centro de controle"; dono achou com cara de IA) |
| [prototipo-layout-v1.html](prototipo-layout-v1.html) | Protótipo v1 (recusado pelo dono em 2026-12-12: simples demais, pouco tecnológico) |

## Status

Legenda: ✅ feito · 🔄 em andamento · ⏳ próximo · 💤 depois · ❓ esperando decisão do dono

| Fase | Item | Status |
|---|---|---|
| 0 | Alinhamento com o dono, análise do Pool Desk, pesquisa do MCP do Revert | ✅ |
| 0 | Nome RaiaFi, domínios livres conferidos (raiafi.app, raiafi.com.br) | ✅ (compra pelo dono) |
| 0 | Plano completo ([plano.md](plano.md)) | ✅ |
| 0 | Protótipo: v1 recusada (simples demais); v2 (cara de IA); v3 (perdeu informação); v4 no molde do Pool Desk, todas as telas ([prototipo-layout.html](prototipo-layout.html)) | ✅ v4 aprovada em 2026-12-12 |
| 1 | Esqueleto local (React Router + SQLite), cliente do Revert, Ajustes, Painel, Pools, Pool, Descobrir (só leitura) | 🔄 pronto e testado com carteira pública; falta testar com a carteira do dono |
| 2 | Laboratório (faixas e estratégias, selo "validada") | 💤 |
| 3 | MetaMask e ações assinadas (montar, coletar, reinvestir, remontar, sacar) | 💤 |
| 4 | Piloto automático (Auto-Range, Auto-Compound, Auto-Exit), robô local, avisos, limites de risco | 💤 |
| 5 | Histórico, Análise, Relatórios, ações tokenizadas | 💤 |
| 6 | GitHub privado + VPS com login | 💤 |

## Próximos passos

1. Fase 1: o dono reinicia o `npm run dev`, oculta as pools pequenas, testa o modo compacto e olha a
   Conferência; dizer quais das ideias novas quer (avisos de fora da faixa, tempo na faixa, CSV etc.).
2. Fase 1: ajustes que aparecerem nesse teste (Robinhood, PancakeSwap na BNB, posições encerradas);
   confirmar o explorador de blocos da Robinhood Chain.
3. Fase 2: Laboratório (simulação de faixas com `simulate_position_range`, selo "validada", coluna
   "Simulado 30 dias" no Descobrir). Só Uniswap por enquanto (PancakeSwap sem histórico no Revert).
4. Fase 3: MetaMask e ações assinadas.

## Pendências suas

- Registrar raiafi.app e raiafi.com.br quando decidir (conferidos livres em 2026-12-12).
- Reiniciar o `npm run dev` (Ctrl+C e de novo) para carregar as páginas novas; ocultar as pools que
  não fecha e dizer se a Conferência e os números batem com o site do Revert. Para a fase 3, criar uma **carteira separada** só para o RaiaFi.
- Definir o capital inicial e a perda máxima (ficam em Ajustes e limites; dá para mudar depois).

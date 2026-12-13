# Documentação e plano do RaiaFi

Esta pasta (`docs/`) é a memória do projeto. Tudo o que for decidido ou construído entra aqui,
para que qualquer pessoa (ou o Claude, depois de perder o contexto) saiba onde estamos
e o que vem a seguir.

**Regra:** toda tarefa concluída atualiza o status abaixo e o documento da área.

O RaiaFi é um robô de pools de liquidez concentrada: procura as melhores pools, sugere a faixa,
monta, remonta, coleta e reinveste com regras validadas em simulação, e compara tudo com "só guardar".
Usa o MCP do Revert (dados, backtest, transações sem assinatura) e a MetaMask do dono para assinar.
**Nunca guarda chave privada.** Roda só no computador do dono; GitHub (público, como portfólio) e VPS depois que der
resultado. Domínios planejados: raiafi.app (principal) e raiafi.com.br.

## Documentos

| Arquivo | Conteúdo |
|---|---|
| [plano.md](plano.md) | Princípios, redes, telas, regras de risco, estratégias, Laboratório, segurança, arquitetura, fases |
| [seguranca.md](seguranca.md) | Modelo de ameaças: carteira, repositório público, serviço pago; o que já está feito |
| [revert-mcp.md](revert-mcp.md) | O que o MCP do Revert oferece: redes, ferramentas, fluxo de transação, parâmetros das automações |
| `privado/` (fora do git) | Material de referência de terceiros, só neste computador |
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
| 2 | Laboratório — só leitura | 🔄 calculadora de taxas pronta (valor + dias → taxas de cada pool); falta a parte 2 (remontagem e selo "validada") |
| 3 | Análises e Relatórios mensais, ações tokenizadas (só acompanhar) — só leitura | 💤 |
| 4 | Robô em modo sombra: anota o que faria, sem assinar — só leitura | 💤 |
| 5 | MetaMask e ações assinadas (montar, coletar, reinvestir, remontar, sacar) | 💤 |
| 6 | Piloto automático (Auto-Range, Auto-Compound, Auto-Exit), limites de risco ativos | 💤 |
| 1 | Ganhos por dia (taxas e moedas, medidos pelo RaiaFi a cada leitura) | ✅ |
| 1 | Travas de segurança da página: CSP com chave, fontes e logos locais, versões exatas ([seguranca.md](seguranca.md)) | ✅ |
| 7 | GitHub público (portfólio) + VPS com login; depois, serviço pago para outras pessoas | 🟡 GitHub público desde 2026-12-12 (github.com/evssousa/raiafi); VPS e serviço pago depois |

## Próximos passos

1. Fase 1: o dono usa por uns dias com `npm run usar` (Ganhos por dia, Avisos, tempo na faixa,
   filtros, CSV, Histórico, celular). Ajustar o que aparecer.
2. Fase 1: ajustes que aparecerem nesse teste (Robinhood, PancakeSwap na BNB; posições encerradas já entram desde 2026-12-12);
   confirmar o explorador de blocos da Robinhood Chain.
3. Descobrir: calibrar as regras do veredito ("Boa oportunidade / Cuidado / Evite") com o uso; talvez
   uma página por pool com o gráfico e várias faixas testadas (vira o Laboratório).
4. Fase 2, parte 2 do Laboratório: simulador próprio sobre as velas de 1 h (`get_pool_history`), calibrado
   contra o Revert (±15%), para testar **remontagem** e semanas separadas de verdade. Depois: selo
   revalidado toda semana com aviso, e "faixa sugerida" do Laboratório aparecendo no Descobrir.
5. Fase 3: Análises e Relatórios. Fase 4: robô em modo sombra. Só depois (fase 5) a MetaMask.

## Pendências suas

- Registrar raiafi.app e raiafi.com.br quando decidir (conferidos livres em 2026-12-12).
- Parar o `npm run dev` e passar a usar `npm run usar` (versão com todas as travas) e dizer se os números
  batem com o site do Revert (botão "Ver no Revert"). As pools pequenas já foram ocultadas. Para a fase 5 (MetaMask), criar uma **carteira separada** só para o RaiaFi.
- Abrir **Descobrir** e ler as "Boas oportunidades agora": dizer se o veredito, o risco e o "se der errado"
  ficaram claros. Hoje (mercado caiu ~30% no mês) nenhuma pool sai como "Boa oportunidade": é o esperado.
- Abrir o **Descobrir** (lista curta; clique numa pool para ver gráfico e análise) e o **Laboratório**
  (valor + dias → taxas de cada pool; dá para escolher moeda 1 e moeda 2) e dizer se ficou claro.
  Conferir também o novo nome **Ganho da pool** (era "contra só guardar") no Painel, Pools e na página da pool.
- Conferir em **Ganhos por dia** que os números agora contam todas as pools do histórico (ocultas e
  encerradas também). Pools encerradas somem sozinhas de Painel e Pools e voltam se forem reabertas.
- Em **Ajustes e limites**, escolher um perfil (Cuidadoso, Equilibrado ou Ousado) e dizer se as
  explicações ficaram claras. Hoje está no Equilibrado; dá para mudar quando quiser.

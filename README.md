<div align="center">

<img src="public/favicon.svg" width="96" alt="Logo do RaiaFi" />

# RaiaFi

**Pools de liquidez com o mínimo de perda possível.**

Um painel que lê as suas pools da Uniswap, mostra quanto elas rendem de verdade (taxas, subida e
descida das moedas e gás, dia a dia) e procura pools que valem a pena, com o risco explicado em
palavras simples. Sem guardar chave privada, nunca.

</div>

> [!IMPORTANT]
> **Todos os direitos reservados.**
> O código está público apenas para leitura, como portfólio. Não é um projeto open source:
> não é permitido copiar, redistribuir, operar outra versão nem reaproveitar o código, o visual ou os
> textos, no todo ou em parte. Veja [LICENSE](LICENSE).

> [!NOTE]
> Em desenvolvimento e só local (roda em `127.0.0.1`). Nesta fase o RaiaFi **só lê**: não assina nem
> move dinheiro. Nada aqui é recomendação de investimento.

![Descobrir: boas oportunidades com teste no passado, veredito e risco](docs/screenshots/descobrir.webp)

## O que é

Montar uma pool de liquidez concentrada parece simples: escolher duas moedas, uma faixa de preço e
receber taxas. Na prática, muita gente ganha taxa e perde dinheiro, porque a moeda cai, o preço sai da
faixa ou a pool só parecia boa num dia de sorte. O RaiaFi existe para deixar isso visível antes e
depois de entrar, pensando em quem está começando.

### Destaques

- **Boas oportunidades, com o risco claro.** Pega as pools Uniswap que mais pagaram na semana (BNB
  Chain, Polygon e Robinhood Chain) e testa cada uma no passado: como se você tivesse colocado o seu
  dinheiro há 7, 14 ou 30 dias numa faixa em volta do preço daquele dia. Dá um veredito ("Boa
  oportunidade", "Cuidado" ou "Evite"), um risco (baixo, médio ou alto), os motivos em frases simples,
  quanto colocar pelos seus limites e quanto você perderia se a moeda repetir o pior tombo do mês.
- **Separa a pool do mercado.** O veredito responde duas perguntas diferentes: a pool pagou mais do que
  só guardar as moedas? E a moeda está caindo? Uma pool boa num mercado em queda aparece como
  "Cuidado", com a explicação, em vez de sumir ou de enganar.
- **Simulador com o seu dinheiro.** Digite quanto tem para investir e escolha o prazo: os números mudam
  na hora, sem nova consulta (o resultado de uma faixa é proporcional ao valor).
- **Ganhos por dia, semana e mês.** O Revert só dá o acumulado; o RaiaFi tira uma foto a cada leitura
  e separa, dia a dia, taxas geradas, taxas sacadas, o que falta sacar, a variação das moedas e o gás.
  Os dias antes da primeira medição são estimados pela matemática da faixa e pelo preço de hora em hora,
  e marcados como estimados. Pools encerradas continuam na conta. O dia segue o fuso escolhido.
- **Limites para iniciante.** Em vez de "capital máximo" e "drawdown", perfis prontos (Cuidadoso,
  Equilibrado, Ousado), cada limite como uma pergunta e um exemplo em dólar com os seus números.
- **Conferência dos números.** As contas de cada pool são refeitas e comparadas com o Revert (moedas
  somam o valor, investido + resultado = o que você tem, taxas a coletar + coletadas, e outras).
- **Avisos, histórico e CSV.** Saiu da faixa, voltou, passou do limite de perda; histórico de entradas
  e saídas; exportação para planilha, com proteção contra fórmula maliciosa.

## Telas

| Ajustes e limites | Celular | Guia para iniciantes |
|---|---|---|
| ![Limites explicados para iniciante](docs/screenshots/ajustes.webp) | ![Descobrir no celular](docs/screenshots/celular.webp) | ![Guia para iniciantes](docs/screenshots/guia.webp) |

<sub>Telas sem carteira conectada, com dados públicos de mercado do Revert.</sub>

## Segurança

O repositório é público, então a segurança **não pode depender do código ser secreto**. O modelo de
ameaças completo está em [`docs/seguranca.md`](docs/seguranca.md). O principal:

- **Nenhuma chave, nunca.** O RaiaFi só conhece o endereço público da carteira. Assinar (fase futura)
  acontece sempre dentro da MetaMask, com uma lista fixa de contratos e conferência de cada transação.
- **Só leitura antes de tudo.** Tudo o que dá para fazer lendo vem antes de qualquer coisa que acione
  a carteira.
- **Só no seu computador.** O servidor escuta em `127.0.0.1` e recusa outros nomes de host (contra DNS
  rebinding); formulários só valem vindos do próprio RaiaFi (contra CSRF).
- **Nada de fora na página.** CSP com chave por página, fontes e logos servidos localmente, nenhum
  script ou serviço de terceiros sabendo quais moedas você tem. Dependências em versão exata.
- **Seus dados ficam com você.** Ajustes, medições e cache num SQLite local, fora do git.

## Stack

| Camada | Tecnologia |
|---|---|
| App | React 19, React Router 8 (modo framework, SSR), TypeScript |
| Servidor | Node.js 24, servidor do React Router |
| Banco | SQLite nativo do Node (`node:sqlite`), local |
| Dados on-chain | MCP público do [Revert](https://revert.finance) (`@modelcontextprotocol/sdk`): posições, histórico de preço, descoberta de pools e backtest de faixas |
| Visual | CSS próprio, Geist Sans e Geist Mono (`@fontsource`), gráficos em SVG feitos à mão |

## Decisões técnicas

O registro completo está em [`docs/decisoes.md`](docs/decisoes.md). Alguns exemplos:

- **O ganho do dia é medido, não inventado.** O Revert não tem variação de 24 h; o RaiaFi guarda uma
  foto por pool a cada 10 minutos e o dia é a diferença entre a última foto do dia e a do dia anterior.
- **Estimativa marcada como estimativa.** Antes da primeira medição, os dias são reconstruídos com a
  matemática da liquidez concentrada, calibrada pelo primeiro valor medido. O que não dá para
  reconstruir entra junto, com aviso, em vez de virar um número bonito e falso.
- **Teste honesto no passado.** A faixa do backtest é centrada no preço do **começo** do período, e
  não no de hoje, para não enxergar o futuro.
- **Pools falsas fora.** Taxa dinâmica, liquidez absurda ou a mesma moeda dos dois lados são descartadas
  antes de qualquer nota. Uniswap v4 nunca sai como "Boa oportunidade" enquanto o código extra (hook)
  da pool não for conferido.
- **Página rápida, análise à parte.** A análise das oportunidades leva dezenas de consultas: a página
  abre na hora e essa parte chega depois, com cache.

## Rodar no computador

Precisa do Node 24 ou mais novo.

```
npm install
npm run usar       # versão final com todas as travas de segurança, em http://127.0.0.1:4780
npm run dev        # desenvolvimento
```

Para ver as suas pools, abra **Ajustes e limites** e cole o endereço público da carteira
(nunca a frase-semente).

## Documentação

A pasta [`docs/`](docs/README.md) tem o status e o plano por fases:
[plano](docs/plano.md) · [fase 1](docs/fase-1.md) · [segurança](docs/seguranca.md) ·
[MCP do Revert](docs/revert-mcp.md) · [decisões](docs/decisoes.md)

## Licença

© 2026 RaiaFi. **Todos os direitos reservados.** Este repositório é público só para leitura.
Nenhuma licença de uso, cópia, modificação ou distribuição é concedida. Marcas e nomes de moedas,
redes, protocolos e empresas citados pertencem aos seus donos. Detalhes em [LICENSE](LICENSE).

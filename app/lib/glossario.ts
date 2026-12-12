// O que cada número quer dizer. Usado no guia e nas dicas (?) espalhadas pelas telas.
export const GLOSSARIO = {
  naPool: ["Na pool", "Quanto valem hoje as moedas que estão aplicadas na pool, em dólar."],
  investido: ["Investido", "Quantos dólares entraram na pool, no preço do dia em que você aplicou."],
  resultado: ["Resultado", "Quanto você ganhou ou perdeu em dólar desde que aplicou, já contando as taxas. É o número principal."],
  taxas: ["Taxas geradas", "O que a pool pagou para você pelas trocas feitas com o seu dinheiro (coletadas + a coletar)."],
  aColetar: ["Taxas a coletar", "Taxas que já são suas, mas ainda estão dentro da pool. Coletar é uma transação na carteira."],
  contraGuardar: ["Contra só guardar", "Compara a pool com não fazer nada: ter só guardado as mesmas moedas. Positivo quer dizer que a pool valeu a pena."],
  gas: ["Gás", "A taxa da rede (BNB, Polygon, Robinhood) para cada transação. Na maioria das vezes são centavos."],
  faixa: ["Faixa (ou range)", "O intervalo de preço em que a sua pool trabalha. Faixa estreita rende mais por dia, mas sai da faixa com mais frequência."],
  tempoFaixa: ["Tempo na faixa", "Parte do tempo em que o preço ficou dentro da sua faixa, ou seja, em que a pool estava rendendo taxas."],
  remontar: ["Remontar", "Fechar a faixa antiga e abrir uma nova em volta do preço de agora, para voltar a render."],
  apr: ["APR", "Quanto a pool renderia em um ano se o ritmo das últimas 24 h continuasse. É uma foto do momento, não uma promessa."],
  liquidez: ["Liquidez", "Quanto dinheiro existe na pool somando todo mundo. Pool com pouca liquidez é mais arriscada."],
  perdaImpermanente: ["Perda impermanente", "Quando o preço anda muito, a pool vende a moeda que sobe e compra a que cai. As taxas precisam compensar isso, e o \"contra só guardar\" mostra se compensaram."],
  ganhoDia: ["Ganho do dia", "Quanto as pools ganharam ou perderam no dia: as taxas recebidas mais a subida ou descida das moedas, já tirando o gás. Fica em Ganhos por dia."],
  idade: ["Idade", "Há quanto tempo a posição foi montada."],
  ritmo: ["Ritmo", "Taxas geradas divididas pelos dias na pool. Em um ano, neste ritmo, é esse valor vezes 365 sobre o investido."],
} as const satisfies Record<string, readonly [string, string]>;

export type Termo = keyof typeof GLOSSARIO;

/** Termos que aparecem no glossário do guia, na ordem. */
export const NO_GUIA: Termo[] = ["naPool", "investido", "resultado", "taxas", "aColetar", "contraGuardar", "gas", "faixa", "tempoFaixa", "ganhoDia", "remontar", "apr", "liquidez", "perdaImpermanente"];

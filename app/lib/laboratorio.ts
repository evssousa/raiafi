// Opções da calculadora do Laboratório, usadas na tela e no servidor.
export const FAIXAS = {
  auto: ["Automática", "O RaiaFi escolhe a largura pelo quanto o preço de cada pool costuma andar."],
  estreita: ["Estreita (±5%)", "Rende mais enquanto o preço fica perto, mas sai da faixa mais fácil."],
  media: ["Média (±10%)", "Meio-termo entre render e continuar na faixa."],
  larga: ["Larga (±20%)", "Rende menos por dia, mas aguenta mais o preço andando."],
} as const;
export type Faixa = keyof typeof FAIXAS;
export const ehFaixa = (f: string): f is Faixa => f in FAIXAS;

/** O Revert guarda até 30 dias de história. */
export const DIAS_MAX = 30;

# Segurança do RaiaFi

Princípio que vale para tudo: **a segurança não pode depender do código ser secreto.** O repositório vai
ser público (portfólio) e, no futuro, o RaiaFi vai ser usado por outras pessoas. Quem ler o código tem que
encontrar um sistema que, mesmo conhecido de ponta a ponta, não dá caminho para mexer no dinheiro de
ninguém.

A base disso: **o RaiaFi nunca tem a chave de ninguém.** Nenhum servidor nosso consegue mover dinheiro.
Toda transação é montada, mostrada e só vale depois de assinada pela pessoa, na MetaMask (de preferência
com carteira de hardware). Invadir o RaiaFi não dá acesso a carteiras; o máximo que um atacante poderia
tentar é **enganar alguém para assinar** algo errado, e as camadas abaixo existem para impedir isso.

## 1. O que o atacante poderia tentar e a defesa

| Ataque | Defesa |
|---|---|
| Trocar o destino de uma transação (código adulterado, biblioteca contaminada, resposta falsa do Revert) | **Lista fixa de contratos permitidos por rede**, conferida nas documentações oficiais; o RaiaFi monta as transações ele mesmo a partir das ABIs oficiais; transação vinda de fora é decodificada e conferida (contrato, função, destinatário = a própria carteira, valores dentro dos limites) antes de chegar à MetaMask. Fora da lista: bloqueada. |
| Aprovação ilimitada ("gastar todo o seu USDT para sempre") | Aprovação sempre do valor exato; tela para revogar aprovações; `setApprovalForAll` só para o contrato de automação do Revert, com aviso claro. |
| Assinatura "invisível" (Permit, `eth_sign`) que dá permissão de gasto | O RaiaFi nunca pede `eth_sign`; assinatura fora de transação só em formato conhecido e explicado na tela. |
| Script injetado na página (XSS) para trocar o que é mostrado | **CSP com chave por página** (só roda script do RaiaFi), nenhum recurso de fora (fontes e logos servidos pelo próprio RaiaFi), React escapa todo texto; nomes de token vindos da rede são tratados como texto, inclusive no CSV (`'` antes de `= + - @`). |
| Outro site usando o RaiaFi pelo navegador (CSRF, DNS rebinding) | Servidor só em 127.0.0.1; `Host` e `Origin` conferidos em toda ação; página não abre dentro de outro site (`frame-ancestors 'none'`). |
| Vírus no computador da pessoa | Fora do alcance do RaiaFi; a defesa é **carteira de hardware** (Ledger/Trezor): a transação aparece na tela do aparelho e só vale com o botão físico. |
| Rede errada, preço ruim, transação pendurada | RaiaFi confere a rede antes de pedir assinatura; slippage máximo; prazo curto em toda transação. |
| Robô fazendo algo fora do combinado | Limites de Ajustes conferidos antes de montar qualquer transação; modo sombra (fase 4) antes de qualquer automação; botão de emergência (pausar tudo + revogar). |

## 2. Repositório público (portfólio)

- **Nada secreto no git**: `.env` e `dados/` (banco local com endereços e preferências) ficam fora. Conferido
  em 2026-12-12: nenhum endereço de carteira no código nem no histórico.
- GitHub com **2FA**, **secret scanning + push protection**, **Dependabot**, **CodeQL** e branch `main`
  protegida (nada entra sem revisão).
- Contribuição de fora só por pull request revisado; GitHub Actions com permissão mínima e ações fixadas
  por hash.
- Dependências poucas e com versão exata (`.npmrc` com `save-exact`, `package-lock.json` no git);
  `npm audit` antes de cada fase. Cada dependência nova é uma decisão registrada.
- Licença "todos os direitos reservados" (como o Respawnou): o código fica visível, mas não liberado para uso.
- `SECURITY.md` com o jeito de avisar uma falha em particular.

## 3. Quando virar serviço pago (fase futura)

- O servidor continua **sem chave de ninguém**. Login por "Entrar com a carteira" (SIWE) ou passkey; nunca senha guardada em texto.
- Cada pessoa só enxerga os próprios dados (filtro por conta em toda consulta, testado).
- Pagamento por um provedor (o RaiaFi nunca vê cartão).
- Página servida sempre pelo mesmo domínio, HTTPS, CSP estrita, sem script de terceiros (nem análise
  de acesso de fora); o build sai de uma máquina limpa.
- Quem invadir o servidor poderia trocar o código da página: por isso a conferência de contratos também
  aparece na tela da MetaMask/carteira de hardware, que o servidor não controla. A recomendação para todo
  usuário é carteira separada com só o capital das pools.
- Interruptor geral: desligar a montagem de transações para todos de uma vez, se algo suspeito aparecer.
- Registro das ações sem dado pessoal desnecessário (LGPD).

## 4. Já feito (fase 1, só leitura)

- Servidor só em 127.0.0.1; `Host`/`Origin` conferidos; CSRF do React Router.
- Recusa chave privada e frase-semente coladas por engano em Ajustes.
- CSP com chave por página em produção (`npm run usar`), `X-Frame-Options`, `Referrer-Policy`,
  `Permissions-Policy`, `nosniff`. No `npm run dev` a CSP fica desligada (o Vite precisa de scripts sem chave).
- Fontes (`@fontsource`) e logos das moedas (`public/tokens`) servidos pelo próprio RaiaFi: a página não
  carrega nada de fora.
- CSV protegido contra fórmula maliciosa em nome de token.
- Versões exatas de todas as dependências; `npm audit` sem vulnerabilidades.

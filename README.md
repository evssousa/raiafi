# RaiaFi

Robô de pools de liquidez concentrada: procura as melhores pools, sugere a faixa de preço, monta,
remonta, coleta e reinveste com regras validadas em simulação, e compara o resultado com só guardar
as moedas. Usa o MCP do Revert e a MetaMask do dono. Não guarda chave privada.

Em desenvolvimento, só local. Plano e status em [docs/README.md](docs/README.md).

## Rodar no computador

Precisa do Node 24 ou mais novo.

```
npm install
npm run dev        # desenvolvimento: http://127.0.0.1:4780
npm run usar       # uso do dia a dia: versão final com todas as travas de segurança (CSP), em 127.0.0.1:4780
```

O servidor só escuta no próprio computador. Os ajustes e o cache ficam em `dados/raiafi.sqlite`
(fora do git). Para ver suas pools, abra **Ajustes e limites** e cole o endereço público da carteira.

Todos os direitos reservados.

import { Link } from "react-router";
import type { Route } from "./+types/guia";
import { Acao } from "~/components/Acao";
import { Trilho } from "~/components/PoolCartao";
import { lerPrefs } from "~/lib/config.server";

export const meta = () => [{ title: "Guia para iniciantes · RaiaFi" }];

export function loader() {
  return { visto: lerPrefs().guiaVisto };
}

const EXEMPLOS = [
  { titulo: "Dentro da faixa", texto: "O preço está entre o mínimo e o máximo. A pool está rendendo taxas.", p: { min: 2300, max: 2600, agora: 2480, status: "in" as const } },
  { titulo: "Perto da borda", texto: "Ainda rende, mas se o preço passar da borda, para. Bom momento para prestar atenção.", p: { min: 2300, max: 2600, agora: 2590, status: "borda" as const } },
  { titulo: "Fora da faixa", texto: "Parou de render. Você ficou com uma moeda só, até o preço voltar ou a faixa ser remontada.", p: { min: 2300, max: 2600, agora: 2700, status: "out" as const } },
];

const GLOSSARIO: [string, string][] = [
  ["Na pool", "Quanto valem hoje as moedas que estão aplicadas na pool, em dólar."],
  ["Investido", "Quantos dólares entraram na pool, no preço do dia em que você aplicou."],
  ["Resultado", "Quanto você ganhou ou perdeu em dólar desde que aplicou, já contando as taxas. É o número principal."],
  ["Taxas geradas", "O que a pool pagou para você pelas trocas feitas com o seu dinheiro."],
  ["Taxas a coletar", "Taxas que já são suas, mas ainda estão dentro da pool. Coletar é uma transação na carteira."],
  ["Contra só guardar", "Compara a pool com a alternativa de não fazer nada: ter só guardado as mesmas moedas. Se estiver positivo, a pool valeu a pena."],
  ["Gás", "A taxa da rede (BNB, Polygon, Robinhood) para cada transação. Na maioria das vezes são centavos."],
  ["Faixa (ou range)", "O intervalo de preço em que a sua pool trabalha. Faixa estreita rende mais por dia, mas sai da faixa com mais frequência."],
  ["Remontar", "Fechar a faixa antiga e abrir uma nova em volta do preço de agora, para voltar a render."],
  ["APR", "Quanto a pool renderia em um ano se o ritmo das últimas 24 h continuasse. É uma foto do momento, não uma promessa."],
  ["Liquidez", "Quanto dinheiro existe na pool somando todo mundo. Pool com pouca liquidez é mais arriscada."],
  ["Perda impermanente", "Quando o preço anda muito, a pool vende a moeda que sobe e compra a que cai. As taxas precisam compensar isso, e o \"contra só guardar\" mostra se compensaram."],
];

export default function Guia({ loaderData }: Route.ComponentProps) {
  return (
    <div className="guia">
      <div className="top">
        <div>
          <h1>Guia para iniciantes</h1>
          <div className="lb">Leitura de uns 5 minutos</div>
        </div>
      </div>

      <h2>O que é uma pool de liquidez</h2>
      <p>
        Uma pool é um caixa coletivo de duas moedas, por exemplo <b>ETH e dólar</b>. Quem quer trocar uma pela outra usa esse caixa e paga uma pequena taxa a cada troca.
        Ao colocar suas moedas na pool, você vira um dos donos do caixa e <b>recebe parte dessas taxas</b>.
      </p>
      <p>
        Em troca, a pool vai rebalanceando as suas moedas conforme o preço anda: quando o ETH sobe, ela vende um pouco de ETH; quando cai, compra. Por isso o RaiaFi sempre mostra se a pool está ganhando de <b>só guardar as moedas</b>.
      </p>

      <h2>A faixa de preço</h2>
      <p>Nas pools que o RaiaFi acompanha, você escolhe uma faixa de preço. A pool só rende enquanto o preço está dentro dela. A barrinha abaixo aparece em todo o sistema: a parte verde é a sua faixa e o tracinho branco é o preço de agora.</p>
      <div className="g3" style={{ marginTop: 14 }}>
        {EXEMPLOS.map((e) => (
          <div key={e.titulo} className="c">
            <h3 style={{ marginBottom: 6 }}>{e.titulo}</h3>
            <Trilho p={e.p} />
            <p style={{ fontSize: 13, margin: "10px 0 0" }}>{e.texto}</p>
          </div>
        ))}
      </div>

      <h2>Usando o RaiaFi, passo a passo</h2>
      <ol className="passos">
        <li><div><b>Cole o endereço da sua carteira em Ajustes</b>É o endereço público, que começa com 0x. Com ele o RaiaFi lê suas pools no Revert. Nunca cole a frase-semente (as 12 ou 24 palavras): o RaiaFi recusa e ninguém legítimo pede isso.</div></li>
        <li><div><b>Veja o Painel</b>No topo ficam os totais. Embaixo, um cartão por pool com a faixa e a situação. Se tiver muitas pools, use o modo <b>Compacto</b>: uma linha por pool.</div></li>
        <li><div><b>Abra uma pool para ver os detalhes</b>Gráfico de preço com a sua faixa, histórico de entradas e saídas, quanto de cada moeda você tem e quanto de taxa já rendeu.</div></li>
        <li><div><b>Oculte as pools que não quer contar</b>Pools pequenas que não compensa fechar podem ser ocultadas: saem dos totais e do Painel, mas continuam na carteira. Para trazer de volta, vá em Pools e escolha "Ocultas".</div></li>
        <li><div><b>Confira os números</b>Em <Link to="/conferencia" className="up">Conferência</Link> o RaiaFi refaz as contas de cada pool e compara com o Revert. Tudo com ✓ quer dizer que os números fecham.</div></li>
        <li><div><b>Procure pools novas em Descobrir</b>Lista as pools das suas redes com uma nota de 0 a 100. Por padrão mostra só pools com moedas da sua lista (em Ajustes), para fugir de tokens desconhecidos.</div></li>
      </ol>

      <h2>O que cada número quer dizer</h2>
      <div className="gloss">
        {GLOSSARIO.map(([t, d]) => (
          <div key={t}><b>{t}</b><p>{d}</p></div>
        ))}
      </div>

      <h2>Cuidados</h2>
      <ul>
        <li><b>Frase-semente e chave privada não saem da MetaMask.</b> O RaiaFi nunca pede, vê nem guarda. Quando as ações chegarem (fase 3), você vai aprovar cada uma dentro da própria MetaMask.</li>
        <li><b>Nota, APR e simulação são leituras do passado</b>, não promessa. Comece com valor pequeno e em pools de moedas que você aceitaria segurar.</li>
        <li><b>Pool fora da faixa não perde o dinheiro</b>, mas para de render e fica com uma moeda só.</li>
      </ul>

      <div style={{ display: "flex", gap: 10, margin: "28px 0 10px", flexWrap: "wrap" }}>
        <Link className="b" to="/">Ir para o Painel</Link>
        {!loaderData.visto && <Acao o="guia" className="b g">Marcar como lido</Acao>}
        {loaderData.visto && <Acao o="guia" campos={{ visto: "nao" }} className="b g">Mostrar o aviso do guia de novo</Acao>}
      </div>
    </div>
  );
}

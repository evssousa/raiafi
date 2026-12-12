// Cliente do MCP público do Revert (Streamable HTTP). Só leitura nesta fase.
// O Revert nunca assina nada e nunca pede chave: aqui também não existe chave nenhuma.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const URL_REVERT = new URL("https://mcp.revert.finance/mcp");

let atual: Promise<Client> | null = null;

function conectar(): Promise<Client> {
  const c = new Client({ name: "raiafi-local", version: "0.1.0" });
  return c.connect(new StreamableHTTPClientTransport(URL_REVERT)).then(() => c);
}

function cliente(): Promise<Client> {
  if (!atual) {
    atual = conectar().catch((e) => {
      atual = null;
      throw e;
    });
  }
  return atual;
}

export class ErroRevert extends Error {}

/** Chama uma ferramenta do Revert e devolve o resultado estruturado. Reconecta uma vez se a sessão caiu. */
export async function chamar<T>(nome: string, args: Record<string, unknown>): Promise<T> {
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    try {
      const c = await cliente();
      const r = await c.callTool({ name: nome, arguments: args }, undefined, { timeout: 45_000 });
      if (r.isError) {
        const txt = Array.isArray(r.content) ? r.content.map((x) => ("text" in x ? x.text : "")).join(" ") : "";
        throw new ErroRevert(`O Revert recusou ${nome}: ${txt.slice(0, 300)}`);
      }
      const est = (r.structuredContent as { result?: unknown } | undefined)?.result;
      if (est !== undefined) return est as T;
      const txt = Array.isArray(r.content) ? r.content.find((x) => x.type === "text") : undefined;
      if (txt && "text" in txt) return JSON.parse(txt.text) as T;
      throw new ErroRevert(`Resposta vazia do Revert em ${nome}`);
    } catch (e) {
      if (e instanceof ErroRevert || tentativa === 1) throw e;
      // sessão expirada ou rede instável: descarta o cliente e tenta de novo
      const velho = atual;
      atual = null;
      velho?.then((c) => c.close()).catch(() => {});
    }
  }
  throw new ErroRevert("inalcançável");
}

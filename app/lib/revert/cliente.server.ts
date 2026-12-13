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

// O MCP público do Revert recusa rajadas ("MCP server capacity reached", HTTP 503).
// Por isso: no máximo 4 consultas ao mesmo tempo, e as recusadas por lotação esperam e tentam de novo.
const MAX_JUNTAS = 4;
let emAndamento = 0;
const fila: (() => void)[] = [];
async function vez() {
  if (emAndamento < MAX_JUNTAS) {
    emAndamento++;
    return;
  }
  await new Promise<void>((ok) => fila.push(ok));
}
function liberar() {
  const proximo = fila.shift();
  if (proximo) proximo();
  else emAndamento--;
}
const lotado = (e: unknown) => /capacity|503|too many|429/i.test(String((e as { message?: string })?.message ?? e)) || (e as { code?: number })?.code === 503 || (e as { code?: number })?.code === 429;
const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** Chama uma ferramenta do Revert e devolve o resultado estruturado (com fila e nova tentativa se estiver lotado). */
export async function chamar<T>(nome: string, args: Record<string, unknown>): Promise<T> {
  await vez();
  try {
    for (let i = 0; ; i++) {
      try {
        return await chamarUmaVez<T>(nome, args);
      } catch (e) {
        if (!lotado(e) || i >= 3) throw e;
        await esperar(1500 * 2 ** i + Math.random() * 500); // 1,5 s, 3 s, 6 s
      }
    }
  } finally {
    liberar();
  }
}

/** Uma chamada; reconecta uma vez se a sessão caiu. */
async function chamarUmaVez<T>(nome: string, args: Record<string, unknown>): Promise<T> {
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
      if (e instanceof ErroRevert || tentativa === 1 || lotado(e)) throw e;
      // sessão expirada ou rede instável: descarta o cliente e tenta de novo
      const velho = atual;
      atual = null;
      velho?.then((c) => c.close()).catch(() => {});
    }
  }
  throw new ErroRevert("inalcançável");
}

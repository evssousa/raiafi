// Banco local (um arquivo em dados/, fora do git). Guarda ajustes, carteiras observadas e cache do Revert.
import { mkdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

let db: DatabaseSync | null = null;

export function banco(): DatabaseSync {
  if (db) return db;
  // RAIAFI_DADOS permite outra pasta (ex.: testes sem mexer nos dados de verdade)
  const pasta = process.env.RAIAFI_DADOS || "dados";
  mkdirSync(pasta, { recursive: true });
  db = new DatabaseSync(`${pasta}/raiafi.sqlite`);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS ajustes (chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS carteiras (
      endereco TEXT PRIMARY KEY,
      apelido TEXT NOT NULL DEFAULT '',
      criada_em INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ocultas (chave TEXT PRIMARY KEY, em INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS cache (
      chave TEXT PRIMARY KEY,
      json TEXT NOT NULL,
      guardado_em INTEGER NOT NULL
    );
  `);
  return db;
}

/** Lê do cache se for mais novo que `validadeS`; senão busca e guarda. Se a busca falhar, usa o cache velho. */
export async function comCache<T>(chave: string, validadeS: number, buscar: () => Promise<T>): Promise<{ dados: T; em: number; velho: boolean }> {
  const d = banco();
  const linha = d.prepare("SELECT json, guardado_em FROM cache WHERE chave = ?").get(chave) as { json: string; guardado_em: number } | undefined;
  const agora = Date.now();
  if (linha && agora - linha.guardado_em < validadeS * 1000) return { dados: JSON.parse(linha.json) as T, em: linha.guardado_em, velho: false };
  try {
    const dados = await buscar();
    d.prepare("INSERT INTO cache (chave, json, guardado_em) VALUES (?, ?, ?) ON CONFLICT(chave) DO UPDATE SET json = excluded.json, guardado_em = excluded.guardado_em").run(chave, JSON.stringify(dados), agora);
    return { dados, em: agora, velho: false };
  } catch (e) {
    if (linha) return { dados: JSON.parse(linha.json) as T, em: linha.guardado_em, velho: true };
    throw e;
  }
}

export function limparCache(prefixo = "") {
  banco().prepare("DELETE FROM cache WHERE chave LIKE ?").run(prefixo + "%");
}

import { createContext } from "react";

/** Chave única por página (CSP): só os scripts com ela rodam. No navegador fica vazia, e tudo bem. */
export const NonceContext = createContext("");

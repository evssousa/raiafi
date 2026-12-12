import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [reactRouter()],
  resolve: { tsconfigPaths: true },
  // Só no computador do dono: nunca escutar fora do 127.0.0.1.
  server: { host: "127.0.0.1", port: 4780, strictPort: true },
});

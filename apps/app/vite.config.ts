import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";
import { canduraLogo } from "./logo.ts";
import { linkOrigins } from "./src/link-origins.ts";

// O app vive em `/app/` na origem do serviço (`CANDURA_A2UI_WEB_URL` = `CANDURA_PUBLIC_URL` + `/app`): o build sai com
// essa base, o `index.html` e a pasta `assets/` na raiz (o que o `A2uiWebApp` do SDK exige). Nada inline no
// `index.html` (a CSP do serviço é `default-src 'self'`): as fontes e o estilo da página vão pela folha do build.
// Em desenvolvimento, `/candura` vai ao servidor do SDK (CANDURA_PUBLIC_URL, padrão http://localhost:8000).
// As origens de fora dos links (`VITE_CANDURA_LINK_ORIGINS`) são conferidas aqui e lidas no app (`src/link-origins.ts`).
// O logo do cabeçalho é o arquivo do `VITE_CANDURA_LOGO` (`logo.ts`), lido no build, como o `VITE_CANDURA_PRODUCT`.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname);
  linkOrigins(env.VITE_CANDURA_LINK_ORIGINS);
  return {
    base: "/app/",
    plugins: [react(), tailwindcss(), canduraLogo(env.VITE_CANDURA_LOGO)],
    build: { assetsDir: "assets", assetsInlineLimit: 0 },
    server: { port: 5173, proxy: { "/candura": process.env.CANDURA_PUBLIC_URL ?? "http://localhost:8000" } },
    preview: { port: 5173, proxy: { "/candura": process.env.CANDURA_PUBLIC_URL ?? "http://localhost:8000" } },
  };
});

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";

// Ponta a ponta, contra dois servidores do `candura-core` (o SDK vem de `CANDURA_CORE_REPO`, padrão o `candura-core`
// ao lado deste repositório; o Python de `CANDURA_PYTHON`, padrão o `.venv` do workspace):
// - REQ-BS-11-14: o BodyStrength real com a semente do painel (§4.2) no `EmbeddedAsgiServer` (8811) e o app web
//   (`vite preview`, 4174, base `/app/`) levando `/candura` a ele;
// - CA-A2UI-24-06: o servidor de identidade (`identity_e2e_server`, 8812), com `identity=` e o build do app servido
//   **na mesma origem** (`http://localhost:8812/app/`), que grava os links de entrada em `.identidade.json`.
// Os servidores sobem em ordem: o primeiro constrói o app, e o de identidade confere o build na subida. O health vai a
// `127.0.0.1` (o `localhost` do Node pode ir ao `::1`); o navegador, sempre a `localhost`.
// **Sem `retries`:** os links de entrada são de uso único, e a repetição de um teste usaria um link já consumido.
const AQUI = dirname(fileURLToPath(import.meta.url));
const CORE = process.env.CANDURA_CORE_REPO ?? resolve(AQUI, "../../../candura-core");
const PYTHON = process.env.CANDURA_PYTHON ?? resolve(CORE, "../.venv/bin/python");
const APP_DIST = resolve(AQUI, "../../apps/app/dist");
export const PRODUTO = "Produto Exemplo";
const API_PORT = 8811;
const APP_PORT = 4174;
const IDENTITY_PORT = 8812;
export const SERVIDOR_JSON = resolve(AQUI, ".servidor.json");
export const IDENTIDADE_JSON = resolve(AQUI, ".identidade.json");

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  timeout: 30_000,
  retries: 0,
  workers: 1,
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.02, animations: "disabled" } },
  use: { reducedMotion: "reduce", baseURL: `http://localhost:${APP_PORT}`, viewport: { width: 1100, height: 900 } },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1100, height: 1000 } } }],
  webServer: [
    {
      command: `pnpm --filter "@candura/a2ui-app..." build && pnpm --filter @candura/a2ui-app exec vite preview --port ${APP_PORT} --strictPort`,
      url: `http://localhost:${APP_PORT}/app/`,
      // O build leva o nome e o logo de um produto, como o de uma aplicação: o cabeçalho dele passa pela CSP do serviço.
      env: { CANDURA_PUBLIC_URL: `http://127.0.0.1:${API_PORT}`, VITE_CANDURA_PRODUCT: PRODUTO, VITE_CANDURA_LOGO: resolve(AQUI, "logo.png") },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command:
        `"${PYTHON}" -m candura.examples.bodystrength.tests.fixtures.admin_e2e_server --port ${API_PORT} ` +
        `--web-url http://localhost:${APP_PORT}/app --out "${SERVIDOR_JSON}"`,
      cwd: CORE,
      url: `http://127.0.0.1:${API_PORT}/candura/health`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command:
        `"${PYTHON}" -m candura.core.tests.fixtures.identity_e2e_server --port ${IDENTITY_PORT} ` +
        `--app-dir "${APP_DIST}" --out "${IDENTIDADE_JSON}"`,
      cwd: CORE,
      env: { CANDURA_DOTENV: "0" },
      url: `http://127.0.0.1:${IDENTITY_PORT}/candura/health`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});

/**
 * A tela que espera os dados e a que falha, no app servido pelo core, sob a CSP do serviço (`default-src 'self'`). Só as
 * respostas da API de view são simuladas (`page.route`), e o relógio é o do Playwright: nada espera de verdade. O contrato:
 * 503 com `Retry-After` em segundos é uma espera; sem ele, uma falha comum. As regras da repetição estão nos unitários
 * (`packages/render/test/view-wait.test.tsx`); aqui, os textos do app e a CSP.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page, type Route } from "@playwright/test";
import { IDENTIDADE_JSON } from "./playwright.config";

const AQUI = dirname(fileURLToPath(import.meta.url));
const BADGE = JSON.parse(readFileSync(resolve(AQUI, "../../catalog/candura/v1/examples/Badge.json"), "utf-8")) as unknown[];
const AVISO = "Estamos preparando os dados desta tela.";
const SOZINHA = "Pode levar de alguns segundos a alguns minutos. Deixe a página aberta: a tela vai abrir sozinha.";
const FALHA = "Não foi possível abrir esta tela agora. Tente de novo em instantes.";
const DETALHE = "detalhe interno do servidor";

const recusa = (headers: Record<string, string> = {}) => (route: Route) =>
  route.fulfill({ status: 503, contentType: "application/problem+json", headers, body: JSON.stringify({ status: 503, detail: DETALHE }) });
const espera = recusa({ "retry-after": "5" });
const pronta = (route: Route) => route.fulfill({ json: { protocol: "v0.9", surfaceId: "example-badge", state: "ready", messages: BADGE } });

/** Abre o app com as respostas da API na ordem (a última vale para as seguintes); devolve os pedidos feitos. */
async function abrir(page: Page, ...respostas: ((route: Route) => Promise<void>)[]): Promise<string[]> {
  const pedidos: string[] = [];
  await page.addInitScript(() => {
    (window as unknown as { violacoes: string[] }).violacoes = [];
    document.addEventListener("securitypolicyviolation", (e) =>
      (window as unknown as { violacoes: string[] }).violacoes.push(`${e.effectiveDirective} ${e.blockedURI}`),
    );
  });
  await page.clock.install();
  await page.route("**/candura/v1/views?*", (route) => {
    pedidos.push(route.request().url());
    return respostas[Math.min(pedidos.length, respostas.length) - 1]!(route);
  });
  const { origin, app } = JSON.parse(readFileSync(IDENTIDADE_JSON, "utf-8")) as { origin: string; app: string };
  const pagina = await page.goto(`${origin}${app}`);
  expect(pagina?.headers()["content-security-policy"]).toContain("default-src 'self'");
  return pedidos;
}

test.afterEach(async ({ page }) => {
  expect(await page.evaluate(() => (window as unknown as { violacoes: string[] }).violacoes)).toEqual([]);
  await expect(page.getByText(DETALHE)).toHaveCount(0);
});

test("os dados em preparo: a tela avisa e abre sozinha", async ({ page }) => {
  const pedidos = await abrir(page, espera, espera, pronta);
  await expect(page.getByRole("status")).toContainText(AVISO);
  await expect(page.getByRole("status")).toContainText(SOZINHA);
  await expect(page.getByRole("button")).toHaveCount(0);
  await page.clock.runFor(5_000);
  await expect.poll(() => pedidos.length).toBe(2);
  await expect(page.getByRole("status")).toContainText(AVISO);
  await page.clock.runFor(5_000);
  await expect(page.locator(".cd-surface")).toContainText("Em foco");
  await expect(page.getByText(AVISO)).toHaveCount(0);
  expect(new Set(pedidos).size).toBe(1); // o mesmo GET
});

test("a falha comum: o erro com o botão em foco, e só ele repete", async ({ page }) => {
  const pedidos = await abrir(page, recusa(), pronta);
  await expect(page.getByRole("alert")).toHaveText(FALHA);
  const botao = page.getByRole("button", { name: "Tentar de novo" });
  await expect(botao).toBeFocused();
  await page.clock.runFor(120_000);
  expect(pedidos).toHaveLength(1);
  await page.keyboard.press("Enter");
  await expect(page.locator(".cd-surface")).toContainText("Em foco");
  expect(pedidos).toHaveLength(2);
});

test("a falha de rede: o mesmo erro, com o botão", async ({ page }) => {
  await abrir(page, (route) => route.abort());
  await expect(page.getByRole("alert")).toHaveText(FALHA);
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeFocused();
});

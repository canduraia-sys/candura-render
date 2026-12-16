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
const exemplo = (nome: string) => JSON.parse(readFileSync(resolve(AQUI, `../../catalog/candura/v1/examples/${nome}.json`), "utf-8")) as unknown[];
const BADGE = exemplo("Badge");
const AVISO = "Estamos preparando os dados desta tela.";
const SOZINHA = "Pode levar de alguns segundos a alguns minutos. Deixe a página aberta: a tela vai abrir sozinha.";
const FALHA = "Não foi possível abrir esta tela agora. Tente de novo em instantes.";
const DETALHE = "detalhe interno do servidor";

const recusa = (headers: Record<string, string> = {}) => (route: Route) =>
  route.fulfill({ status: 503, contentType: "application/problem+json", headers, body: JSON.stringify({ status: 503, detail: DETALHE }) });
const espera = recusa({ "retry-after": "5" });
const surface = (messages: unknown[]) => (route: Route) =>
  route.fulfill({ json: { protocol: "v0.9", surfaceId: "s", state: "ready", messages } });
const pronta = surface(BADGE);
const semRede = (route: Route) => route.abort();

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
  await expect(page.getByRole("status")).toHaveText("A tela abriu.");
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
  await abrir(page, semRede);
  await expect(page.getByRole("alert")).toHaveText(FALHA);
  await expect(page.getByRole("button", { name: "Tentar de novo" })).toBeFocused();
});

test("a rede que cai no meio da espera: a tela continua à espera e abre", async ({ page }) => {
  const pedidos = await abrir(page, espera, semRede, pronta);
  await expect(page.getByRole("status")).toContainText(AVISO);
  await page.clock.runFor(5_000);
  await expect.poll(() => pedidos.length).toBe(2);
  await expect(page.getByRole("status")).toContainText(AVISO);
  await page.clock.runFor(5_000);
  await expect(page.locator(".cd-surface")).toContainText("Em foco");
});

test("a surface que não se desenha: o botão recarrega a página, e ela abre", async ({ page }) => {
  const quebrada = [{ version: "v0.9.1", createSurface: { surfaceId: "s", catalogId: "https://candura.dev/a2ui/catalogs/candura/v1/catalog.json", theme: { radius: "enorme" } } }];
  await abrir(page, surface(quebrada), pronta);
  await expect(page.getByRole("alert")).toHaveText("Não foi possível mostrar esta tela. Atualize a página para abri-la de novo.");
  const botao = page.getByRole("button", { name: "Atualizar a página" });
  await expect(botao).toBeFocused();
  await Promise.all([page.waitForEvent("load"), botao.click()]);
  await expect(page.locator(".cd-surface")).toContainText("Em foco");
});

test("o valor recusado (400): a barra continua na tela, e ajustar resolve", async ({ page }) => {
  const recusado = (route: Route) => route.fulfill({ status: 400, contentType: "application/problem+json", body: JSON.stringify({ status: 400, detail: DETALHE }) });
  const pedidos = await abrir(page, surface(exemplo("ParamBar")), recusado, pronta);
  const periodo = page.getByLabel("Período").first();
  await periodo.selectOption("12");
  await expect(page.getByRole("alert")).toHaveText("Os valores escolhidos não valem nesta tela. Ajuste e tente de novo.");
  await expect(periodo).toHaveValue("12");
  await periodo.selectOption("4");
  await expect(page.locator(".cd-surface")).toContainText("Em foco");
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(pedidos.map((url) => new URL(url).searchParams.get("semanas"))).toEqual([null, "12", "4"]);
});

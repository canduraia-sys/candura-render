/**
 * Ponta a ponta da tela com identidade (CA-A2UI-24-06), contra o servidor de teste do core
 * (`candura.core.tests.fixtures.identity_e2e_server`): `identity=` e o build do app servido **na mesma origem**, em
 * `localhost`. O link de entrada abre a página do `enter` (o `GET` não consome), que se envia sozinha (o `POST`):
 * consome o link, grava o cookie `candura_session` e leva a `/app/views?uri=…`, que desenha a view com o
 * `GET /candura/v1/views?uri=…` e o cookie; a `ParamBar` refaz o GET com a query alterada e o cookie; sem a sessão, o
 * 404 indistinto vira a página fixa. Nada fica em `localStorage` nem em `sessionStorage`, e a CSP do serviço
 * (`default-src 'self'`) não recusa nada: cada documento recolhe os eventos `securitypolicyviolation` (por um
 * `addInitScript`), e o teste falha com qualquer um; o console fica sem erro. Os exemplos do catálogo
 * (`/app/example/<Nome>`, rota pública, sem a API) desenham sob a mesma CSP.
 *
 * Os links são de uso único (`--out`, `.identidade.json`): cada teste usa o seu, e a configuração não repete testes.
 */
import { readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { IDENTIDADE_JSON, PRODUTO } from "./playwright.config";

const EXEMPLOS = readdirSync(resolve(dirname(fileURLToPath(import.meta.url)), "../../catalog/candura/v1/examples"))
  .filter((arquivo) => arquivo.endsWith(".json"))
  .map((arquivo) => arquivo.slice(0, -".json".length))
  .sort();

declare global {
  interface Window {
    __violacoesCsp?: string[];
  }
}

/** Antes de cada documento da página, a lista das violações da CSP (`securitypolicyviolation`). */
async function vigiarCsp(alvo: Page): Promise<void> {
  await alvo.addInitScript(() => {
    window.__violacoesCsp = [];
    document.addEventListener("securitypolicyviolation", (evento) =>
      window.__violacoesCsp!.push(`${evento.effectiveDirective} ${evento.blockedURI} ${evento.sourceFile}:${evento.lineNumber} ${evento.sample}`),
    );
  });
}

test.beforeEach(async ({ page }) => vigiarCsp(page));

/** Nenhuma violação da CSP no documento atual. */
async function semViolacoes(page: Page): Promise<void> {
  expect(await page.evaluate(() => window.__violacoesCsp ?? ["o addInitScript não rodou"])).toEqual([]);
}

interface Identidade {
  origin: string;
  links: string[];
  view: string;
  app: string;
  tenant: string;
}

const TITULO_FIXO = "Esta tela não está disponível.";
const SUBTITULO_FIXO = "Peça o link de novo na conversa.";

/** A página fixa do 404 (o título e o subtítulo, centrados, sem estilo inline). */
async function paginaFixaVisivel(page: Page): Promise<void> {
  await expect(page.getByRole("heading", { name: TITULO_FIXO })).toBeVisible();
  await expect(page.getByText(SUBTITULO_FIXO)).toBeVisible();
}
const SESSAO = "candura_session";

function identidade(): Identidade {
  const dados = JSON.parse(readFileSync(IDENTIDADE_JSON, "utf-8")) as Identidade;
  expect(dados.origin).toMatch(/^http:\/\/localhost:\d+$/); // uma origem só, em localhost
  return dados;
}

function link(indice: number): string {
  const entrada = identidade().links[indice];
  expect(entrada, `o link de entrada ${indice} (o servidor emite 3)`).toBeTruthy();
  return entrada!;
}

/** Os erros da página: os de JavaScript e os do console (a violação da CSP inclusive). */
function semErros(page: Page): string[] {
  const erros: string[] = [];
  page.on("pageerror", (erro) => erros.push(erro.message));
  page.on("console", (mensagem) => mensagem.type() === "error" && erros.push(mensagem.text()));
  return erros;
}

async function armazenamentoVazio(page: Page): Promise<void> {
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
}

/** Abre o link de entrada, cuja página se envia sozinha, sem toque; volta quando o app está na URL. */
async function entrar(page: Page, entrada: string): Promise<void> {
  await page.goto(entrada);
  await page.waitForURL((url) => url.pathname === "/app/views");
}

test("o link do enter grava o cookie sem toque, e /app/views?uri= desenha a view", async ({ page }) => {
  const { origin, app, tenant } = identidade();
  const erros = semErros(page);
  const api = page.waitForRequest((r) => r.url().startsWith(`${origin}/candura/v1/views?uri=`));

  await entrar(page, link(0));

  expect(page.url()).toBe(`${origin}${app}`);
  const [cookie] = (await page.context().cookies()).filter((c) => c.name === SESSAO);
  expect(cookie?.httpOnly).toBe(true);
  const pedido = await api;
  expect(new URL(pedido.url()).search).toBe(new URL(`${origin}${app}`).search); // os mesmos parâmetros
  expect((await pedido.allHeaders()).cookie).toContain(`${SESSAO}=`);
  await expect(page.getByText(`Ficha s1 (4 semanas) em ${tenant}`)).toBeVisible();

  // A Inter vem do build (a CSP recusaria a folha de terceiros) e nada fica no armazenamento do navegador.
  expect(await page.evaluate(async () => (await document.fonts.load("400 16px Inter")).map((f) => f.status))).toEqual(["loaded"]);
  await armazenamentoVazio(page);
  await semViolacoes(page);
  expect(erros).toEqual([]);
});

// A `FichaSessao` do servidor de teste declara `semanas` com opções (log da 3A.4c, L169): o SDK põe a `ParamBar` na
// surface (`needs_bar`), e ela refaz o GET com a query alterada e o cookie.
test("a ParamBar refaz o GET com a query alterada e o cookie", async ({ page }) => {
  const { origin, tenant } = identidade();
  const erros = semErros(page);
  await entrar(page, link(1));
  await expect(page.getByText(`Ficha s1 (4 semanas) em ${tenant}`)).toBeVisible();

  const pedido = page.waitForRequest((r) => r.url().startsWith(`${origin}/candura/v1/views?uri=`) && r.url().includes("semanas=8"));
  await page.locator("#cd-param-semanas").selectOption("8");
  const refeito = await pedido;

  const query = new URL(refeito.url()).searchParams;
  expect([query.get("uri"), query.get("sessao_id")]).toEqual([identidade().view, "s1"]);
  expect((await refeito.allHeaders()).cookie).toContain(`${SESSAO}=`);
  await expect(page.getByText(`Ficha s1 (8 semanas) em ${tenant}`)).toBeVisible();
  await armazenamentoVazio(page);
  await semViolacoes(page);
  expect(erros).toEqual([]);
});

test("o 404 mostra a página fixa: sem a sessão e com o link já usado (pelo botão, num navegador sem script)", async ({ page, browser }) => {
  const { origin, app } = identidade();
  const erros = semErros(page);

  // Sem a sessão: o app abre (público, com a CSP do serviço) e a API responde o 404 indistinto.
  const resposta = await page.goto(`${origin}${app}`);
  expect(resposta?.headers()["content-security-policy"]).toContain("default-src 'self'");
  await paginaFixaVisivel(page);
  await expect(page.getByText("Ficha s1")).toHaveCount(0);
  await semViolacoes(page);

  // O link já usado: o dono entra noutro navegador, que não roda script, pelo botão; aqui, o mesmo link redireciona ao
  // app sem cookie.
  const entrada = link(2);
  const dono = await browser.newContext({ javaScriptEnabled: false });
  try {
    const paginaDoDono = await dono.newPage();
    await paginaDoDono.goto(entrada);
    const botao = paginaDoDono.getByRole("button", { name: "Entrar", exact: true });
    await expect(botao).toBeVisible();
    expect(await dono.cookies()).toEqual([]); // o GET não consome nem grava sessão
    await botao.click();
    await paginaDoDono.waitForURL(`${origin}${app}`);
    expect((await dono.cookies()).map((c) => c.name)).toContain(SESSAO);
  } finally {
    await dono.close();
  }
  await entrar(page, entrada);
  expect((await page.context().cookies()).filter((c) => c.name === SESSAO)).toEqual([]);
  await paginaFixaVisivel(page);

  await armazenamentoVazio(page);
  await semViolacoes(page);
  // O Chromium registra no console o 404 do `fetch` ("Failed to load resource: … status of 404"); fora ele, nenhum
  // erro. As violações da CSP vêm pelo evento (acima), e não por este filtro.
  expect(erros.filter((erro) => !/status of 404/.test(erro))).toEqual([]);
});

// Os exemplos do catálogo sob a CSP real do serviço: a rota é pública e não pede a API, e cada componente desenha sem
// violação nem erro no console (o Basic e os componentes de dados, o Recharts inclusive).
for (const nome of EXEMPLOS) {
  test(`o exemplo ${nome} desenha sob a CSP do serviço`, async ({ page }) => {
    const { origin } = identidade();
    const erros = semErros(page);
    const resposta = await page.goto(`${origin}/app/example/${nome}`);
    expect(resposta?.headers()["content-security-policy"]).toContain("default-src 'self'");
    await expect(page.locator(".cd-surface")).toBeVisible();
    await expect(page.locator(".cd-surface")).not.toBeEmpty();
    await page.waitForLoadState("networkidle");
    await semViolacoes(page);
    expect(erros).toEqual([]);
  });
}

test("o cabeçalho mostra o logo e o nome do produto do build, servidos da própria origem", async ({ page }) => {
  const { origin } = identidade();
  await page.goto(`${origin}/app/example/Badge`);
  const marca = page.getByRole("link", { name: `${PRODUTO}, início` });
  await expect(marca).toBeVisible();
  const logo = marca.locator("img");
  expect(await logo.evaluate((img: HTMLImageElement) => img.decode().then(() => [img.naturalWidth, new URL(img.src).origin]))).toEqual([96, origin]);
  await semViolacoes(page);
  await expect(page.locator(".cd-app-header")).toHaveScreenshot("cabecalho-do-produto.png");
});

test("controle: o vigia acusa o estilo inline que a CSP recusa", async ({ page }) => {
  const { origin } = identidade();
  await page.goto(`${origin}/app/example/Stat`);
  await expect(page.locator(".cd-surface")).toBeVisible();
  await page.evaluate(() => document.body.setAttribute("style", "outline: 1px solid red"));
  await expect.poll(() => page.evaluate(() => window.__violacoesCsp ?? [])).toEqual([expect.stringMatching(/^style-src-attr /)]);
});

/**
 * As telas inteiras com `Hero`, `Panel`, `Stat`, `Link` e a `Table` em lista (`telas.ts`), no app: a imagem, a leitura
 * (contraste de 4,5:1, 12 px), as formas sem texto por cima, nada cortado na borda e o toque no item inteiro. E, fora
 * delas, a leitura do link no texto e a `List` do Basic dentro do `Panel`.
 */
import { expect, test, type Page } from "@playwright/test";
import { conteudoCortado, rolagemLateral, textosIlegiveis, textosSobreFormas } from "./auditoria";
import { CAPA, DOCUMENTO, LARGA, LINKS, LISTAS, PAINEL, PERIODO, TITULOS } from "./telas";

const TELAS = { painel: PAINEL, documento: DOCUMENTO, periodo: PERIODO(), capa: CAPA };
const LARGURAS = [320, 390, 480, 768, 1023, 1024, 1440];

async function abrir(page: Page, messages: unknown, espera = ".cd-hero"): Promise<void> {
  await page.route("**/candura/v1/views/*", (rota) => rota.fulfill({ json: { protocol: "v0.9.1", surfaceId: "tela", state: "ready", messages } }));
  await page.goto("/app/views/tela");
  await expect(page.locator(espera).first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

test.beforeEach(async ({ page }, { project }) => {
  if (project.name === "celular") await page.setViewportSize({ width: 390, height: 844 });
});

for (const [nome, messages] of Object.entries(TELAS)) {
  test(`${nome}: a tela inteira`, async ({ page }) => {
    const erros: string[] = [];
    page.on("pageerror", (erro) => erros.push(erro.message));
    page.on("console", (mensagem) => mensagem.type() === "error" && erros.push(mensagem.text()));
    await abrir(page, messages);
    expect(await textosIlegiveis(page, ".cd-surface")).toEqual([]);
    await expect(page).toHaveScreenshot(`tela-${nome}.png`, { fullPage: true });
    expect(erros).toEqual([]);
  });

  test(`${nome}: as formas sem texto por cima e sem rolagem lateral, em toda largura`, async ({ page }, { project }) => {
    test.skip(project.name !== "desktop", "as larguras são do próprio teste");
    await abrir(page, messages);
    for (const width of LARGURAS) {
      await page.setViewportSize({ width, height: 900 });
      expect(await textosSobreFormas(page, ".cd-page"), `${width} px`).toEqual([]);
      // `poll`: o gráfico se mede de novo depois de mudar a largura.
      await expect.poll(() => conteudoCortado(page, ".cd-page"), `${width} px`).toEqual([]); // com o `clip`, a rolagem seria sempre 0
    }
    // Num hospedeiro sem a `.cd-page`, as formas ficam dentro do `Hero`.
    await page.evaluate(() => document.querySelector(".cd-page")!.classList.remove("cd-page"));
    for (const width of LARGURAS) {
      await page.setViewportSize({ width, height: 900 });
      expect(await textosSobreFormas(page, ".cd-hero"), `${width} px, sem a página do app`).toEqual([]);
      await expect.poll(() => rolagemLateral(page), `${width} px, sem a página do app`).toBe(0);
    }
  });
}

test("o conteúdo mais largo que a tela quebra ou rola no próprio bloco, e o teclado chega nele", async ({ page }, { project }) => {
  test.skip(project.name !== "desktop", "as larguras são do próprio teste");
  await abrir(page, LARGA);
  for (const width of LARGURAS) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => conteudoCortado(page, ".cd-page"), `${width} px`).toEqual([]);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [bloco, texto] of [[".cd-markdown", "doze minutos"], [".cd-table-wrap", "doze minutos"]] as const) {
    const area = page.locator(bloco).filter({ hasText: texto });
    for (let toques = 0; toques < 20 && !(await area.evaluate((e) => e === document.activeElement)); toques++) await page.keyboard.press("Tab");
    await expect(area).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => area.evaluate((e) => e.scrollLeft)).toBeGreaterThan(0);
  }
});

test("a Table com papéis: lista no celular, tabela no desktop, e de volta ao girar a tela", async ({ page }, { project }) => {
  await abrir(page, PAINEL);
  const lista = page.getByRole("list");
  const tabela = page.getByRole("table");
  await expect(project.name === "celular" ? lista : tabela).toHaveCount(2);
  await expect(project.name === "celular" ? tabela : lista).toHaveCount(0);
  await page.setViewportSize({ width: project.name === "celular" ? 844 : 390, height: 900 });
  await expect(project.name === "celular" ? tabela : lista).toHaveCount(2);
  await expect(project.name === "celular" ? lista : tabela).toHaveCount(0);
});

test("o item inteiro é o alvo do toque e do teclado; o sem destino não abre nada", async ({ page }, { project }) => {
  test.skip(project.name !== "celular", "a lista é do contêiner estreito");
  await abrir(page, PAINEL);
  const bruno = page.getByRole("listitem").filter({ hasText: "Bruno Abrir rascunho" });
  const maria = page.getByRole("listitem").filter({ hasText: "Maria Aparecida" });
  await maria.click({ position: { x: 5, y: 5 } });
  expect(page.url()).toContain("/app/views/tela");
  expect(await maria.evaluate((item) => getComputedStyle(item).cursor)).toBe("auto");

  const link = bruno.getByRole("link", { name: "Bruno Abrir rascunho" });
  await link.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  expect(await link.evaluate((a) => getComputedStyle(a, "::after").outlineStyle)).toBe("solid");

  const caixa = (await bruno.boundingBox())!;
  expect(caixa.height).toBeGreaterThanOrEqual(44);
  await bruno.click({ position: { x: caixa.width - 10, y: caixa.height - 10 } }); // o canto, longe do título
  await expect(page).toHaveURL(/\/app\/views\/b$/);
});

test("os botões do período: o toque, o teclado, o formulário das datas e o aviso, sem rolagem lateral", async ({ page }, { project }) => {
  const pedidos: string[] = [];
  let soltar: (() => void) | undefined;
  await page.route("**/candura/v1/views/*", async (rota) => {
    const query = new URL(rota.request().url()).searchParams;
    pedidos.push(query.toString());
    if (pedidos.length > 1) await new Promise<void>((pronto) => (soltar = pronto));
    await rota.fulfill({ json: { protocol: "v0.9.1", surfaceId: "tela", state: "ready", messages: PERIODO(query.has("de")) } });
  });
  await page.goto("/app/views/tela");
  const outro = page.getByRole("button", { name: "Outro período" });
  for (const botao of await page.locator(".cd-chip").all()) expect((await botao.boundingBox())!.height).toBeGreaterThanOrEqual(44);

  await outro.click();
  expect(await textosIlegiveis(page, ".cd-hero")).toEqual([]);
  if (project.name === "desktop") {
    for (const width of LARGURAS) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => conteudoCortado(page, ".cd-page"), `${width} px`).toEqual([]);
      expect(await textosSobreFormas(page, ".cd-page"), `${width} px`).toEqual([]);
    }
  }
  await page.getByRole("button", { name: "Aplicar" }).click(); // sem as datas, o navegador não envia
  expect(pedidos).toHaveLength(1);
  await page.getByLabel("De", { exact: true }).fill("2026-10-19");
  await page.getByLabel("Até", { exact: true }).fill("2026-12-18");
  await page.getByRole("button", { name: "Aplicar" }).press("Enter");

  await expect(page.locator(".cd-updating")).toBeVisible();
  await expect(page.locator(".cd-surface")).toHaveAttribute("aria-busy", "true");
  await expect.poll(() => page.locator(".recharts-wrapper").first().evaluate((g) => getComputedStyle(g).opacity)).toBe("0.45");
  expect(await textosIlegiveis(page, "[role=status]")).toEqual([]);
  soltar!();
  await expect(page.locator(".cd-updating")).toHaveCount(0);
  expect(pedidos[1]).toBe("bloco=0&de=2026-10-19&ate=2026-12-18");
  await expect(outro).toHaveAttribute("aria-pressed", "true");
  await expect(outro).toBeFocused();

  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Space");
  await expect.poll(() => pedidos[2]).toBe("bloco=3"); // as datas saíram da query
  soltar!();
  await expect(page.getByRole("button", { name: "Três atrás" })).toBeFocused();
});

test("o item da linha do tempo com destino é um alvo só", async ({ page }) => {
  await abrir(page, PERIODO());
  const aula = page.locator(".cd-timeline-item").first();
  const caixa = (await aula.boundingBox())!;
  expect(caixa.height).toBeGreaterThanOrEqual(44);
  await expect(page.locator(".cd-timeline a")).toHaveCount(3);
  await aula.click({ position: { x: caixa.width - 6, y: caixa.height - 6 } });
  await expect(page).toHaveURL(/\/app\/views\/a1$/);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`o link no texto tem contraste com qualquer cor do tema (sistema em ${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    for (const theme of [{}, { primaryColor: "#ff7f6e" }, { primaryColor: "#facc15" }, { primaryColor: "#0f7c7a", accentColor: "#ff7f6e" }] as Record<string, string>[]) {
      await abrir(page, LINKS(theme), "a.cd-link");
      await expect(page.locator("a.cd-link")).toHaveCount(3);
      expect(await textosIlegiveis(page, ".cd-surface"), JSON.stringify(theme)).toEqual([]);
    }
  });
}

test("a List no Panel: alinhada ao título, com marcador nos textos; fora dele, a do Basic", async ({ page }) => {
  await abrir(page, LISTAS, ".cd-panel");
  const listas = await page.locator(".a2ui-list").evaluateAll((todas) =>
    todas.map((lista) => {
      const item = lista.firstElementChild!;
      const { display, listStyleType } = getComputedStyle(item);
      const esquerda = (e: Element) => Math.round(e.getBoundingClientRect().left);
      const titulo = lista.closest(".cd-panel")?.querySelector(".cd-panel-title");
      const recuoDaLista = Number.parseFloat(getComputedStyle(lista).paddingLeft) + esquerda(lista) - (titulo ? esquerda(titulo) : esquerda(lista));
      return { marcador: display === "list-item" && listStyleType, recuoDaLista, recuoDoItem: esquerda(item) - esquerda(lista) };
    }),
  );
  expect(listas).toEqual([
    { marcador: "disc", recuoDaLista: 0, recuoDoItem: 18 },
    { marcador: false, recuoDaLista: 0, recuoDoItem: 0 },
    { marcador: false, recuoDaLista: 16, recuoDoItem: 16 },
  ]);
  await expect(page.locator(".cd-surface")).toHaveScreenshot("listas.png");
});

test("no Markdown, a lista mostra o marcador, e o título do texto não passa do título do cartão", async ({ page }) => {
  await abrir(page, TITULOS);
  const estilo = (seletor: string, propriedade: "listStyleType" | "fontSize" | "fontWeight") => page.locator(seletor).first().evaluate((e, p) => getComputedStyle(e)[p], propriedade);
  expect(await estilo(".cd-markdown ul", "listStyleType")).toBe("disc");
  expect(await estilo(".cd-markdown ol", "listStyleType")).toBe("decimal");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  const tamanho = async (seletor: string) => Number.parseFloat(await estilo(seletor, "fontSize"));
  expect(await tamanho(".cd-markdown h3")).toBeLessThan(await tamanho(".cd-panel-title"));
  for (const titulo of ["h3", "h4"]) expect(Number(await estilo(`.cd-markdown ${titulo}`, "fontWeight"))).toBeGreaterThanOrEqual(600);
});

test("na rota por URI, o período escolhido fica no endereço, e o voltar da ficha reabre nele; no link assinado, não", async ({ page }, { project }) => {
  test.skip(project.name !== "desktop", "não depende da largura");
  const pedidos: string[] = [];
  await page.route(/\/candura\/v1\/views/, async (rota) => {
    const query = new URL(rota.request().url()).searchParams;
    pedidos.push(query.toString());
    await rota.fulfill({ json: { protocol: "v0.9.1", surfaceId: "tela", state: "ready", messages: PERIODO(query.has("de")) } });
  });
  await page.goto("/app/views?uri=tela&aluno=b1&de=2026-10-19&ate=2026-12-18");
  await page.getByRole("button", { name: "Anterior" }).click();
  await expect(page).toHaveURL(/\/app\/views\?uri=tela&aluno=b1&bloco=1$/);
  await page.getByRole("link", { name: "Ficha" }).first().click();
  await expect(page).toHaveURL(/\/app\/views\/a1$/);
  await page.goBack();
  await expect(page).toHaveURL(/&bloco=1$/);
  await expect.poll(() => pedidos.at(-1)).toBe("uri=tela&aluno=b1&bloco=1");

  await page.goto("/app/views/token?uri=tela");
  await page.getByRole("button", { name: "Anterior" }).click();
  await expect.poll(() => pedidos.at(-1)).toBe("uri=tela&bloco=1");
  await expect(page.getByText("Tela atualizada.")).toBeAttached();
  await expect(page).toHaveURL(/\/app\/views\/token\?uri=tela$/);
});

test("a lista sem item não deixa o espaço de uma seção", async ({ page }) => {
  await abrir(page, PERIODO(false, []));
  const [kpis, barras] = [(await page.locator(".cd-stat").last().boundingBox())!, (await page.locator(".cd-panel").first().boundingBox())!];
  expect(barras.y - (kpis.y + kpis.height)).toBeCloseTo(16, 0);
});

test("a apresentação guiada: um passo por vez sob a CSP do serviço, pelo teclado e pelo Voltar do navegador", async ({ page }, { project }) => {
  test.skip(project.name !== "desktop", "as larguras são do próprio teste");
  const erros: string[] = [];
  page.on("pageerror", (erro) => erros.push(erro.message));
  page.on("console", (mensagem) => mensagem.type() === "error" && erros.push(mensagem.text()));
  await page.route("**/app/example/Steps", async (rota) => {
    const resposta = await rota.fetch();
    await rota.fulfill({ response: resposta, headers: { ...resposta.headers(), "content-security-policy": "default-src 'self'" } });
  });
  await page.goto("/app/example/Steps");
  const passo = page.getByRole("group", { name: /^Passo \d de 3/ });
  for (const [numero, botao] of [["1", "Ver um exemplo"], ["2", "Próximo"], ["3", undefined]] as const) {
    await expect(passo).toHaveAccessibleName(new RegExp(`^Passo ${numero} de 3`));
    for (const width of LARGURAS) {
      await page.setViewportSize({ width, height: 700 });
      expect(await textosIlegiveis(page, ".cd-surface"), `passo ${numero}, ${width} px`).toEqual([]);
      await expect.poll(() => conteudoCortado(page, ".cd-page"), `passo ${numero}, ${width} px`).toEqual([]);
    }
    if (!botao) break;
    await page.getByRole("button", { name: botao }).focus();
    await page.keyboard.press("Enter");
  }
  await expect(passo).toBeFocused();
  await page.goBack();
  await expect(passo).toHaveAccessibleName("Passo 2 de 3: Um exemplo");
  await page.reload();
  await expect(passo).toHaveAccessibleName("Passo 2 de 3: Um exemplo");
  await page.emulateMedia({ media: "print" });
  await expect(page.getByText("Tudo pronto.")).toBeVisible(); // o papel mostra todos os passos
  expect(erros).toEqual([]);
});

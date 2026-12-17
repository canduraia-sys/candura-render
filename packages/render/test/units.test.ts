// Utilitários: origens permitidas, Markdown sanitizado, query, cliente, formatos e séries.
import { describe, expect, it } from "vitest";
import { ViewRequestError, fetchSurface, formatDate, formatValue, safeHref, toneOf, withQuery } from "../src";
import { seriesOf } from "../src/components/Chart";
import { sortRows } from "../src/components/Table";
import { renderMarkdown } from "../src/components/Markdown";

describe("origens e Markdown", () => {
  const origens = ["https://app.acme.io"];
  it("só relativos e origens permitidas abrem", () => {
    expect(safeHref("/p/x", origens)).toBe("/p/x");
    expect(safeHref("https://app.acme.io/views/t", origens)).toBe("https://app.acme.io/views/t");
    for (const recusado of ["//evil.io/x", "https://evil.io/x", "javascript:alert(1)", "mailto:a@b", "", 3, "nada"]) {
      expect(safeHref(recusado, origens)).toBeUndefined();
    }
  });
  it("o relativo que o parser leva a outra origem não abre", () => {
    for (const recusado of ["/\\evil.example", "/\t/evil.example", "/\n/evil.example", "\\\\evil.example", "/\\\\evil.example/x", "\t/evil.example"]) {
      expect(safeHref(recusado, origens), JSON.stringify(recusado)).toBeUndefined();
    }
    expect(safeHref("/p/x?semanas=4#topo", origens)).toBe("/p/x?semanas=4#topo"); // normalizado, na própria origem
    expect(safeHref("/p/a\tb", origens)).toBe("/p/ab"); // o TAB sai, como no navegador
  });
  it("Markdown alinha as colunas por classe, sem style", () => {
    const html = renderMarkdown("| a | b | c | d |\n| :-- | :-: | --: | --- |\n| 1 | 2 | 3 | 4 |", origens);
    expect(html).not.toContain("style");
    for (const lado of ["left", "center", "right"]) expect(html.match(new RegExp(`class="cd-align-${lado}"`, "g"))).toHaveLength(2);
    expect(html).toContain("<th>d</th>");
  });
  it("os títulos do Markdown começam em h3, abaixo do h1 da página e do h2 do cartão, e mantêm a ordem entre si", () => {
    const niveis = (fonte: string) => [...renderMarkdown(fonte, origens).matchAll(/<(h\d)>(.*?)<\/\1>/g)].map(([, nivel, titulo]) => `${nivel} ${titulo}`);
    expect(niveis("# A\n\n## B\n\n### C\n\n#### D\n\n##### E\n\n# F")).toEqual(["h3 A", "h4 B", "h5 C", "h6 D", "h6 E", "h3 F"]);
    expect(niveis("## A\n\n### B")).toEqual(["h3 A", "h4 B"]);
    expect(niveis("### A")).toEqual(["h3 A"]);
    expect(niveis("#### A\n\n##### B")).toEqual(["h3 A", "h4 B"]);
  });
  it("Markdown escapa HTML e corta links e imagens de fora", () => {
    const html = renderMarkdown('**ok** <script>x</script> [a](https://evil.io) [b](https://app.acme.io/p) ![i](https://app.acme.io/i.png)', origens);
    expect(html).toContain("<strong>ok</strong>");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain('href="https://evil.io');
    expect(html).toContain('href="https://app.acme.io/p"');
    expect(html).not.toContain("<img");
  });
});

describe("cliente das rotas", () => {
  it("query nova sobre a da URL", () => {
    expect(withQuery("/candura/v1/views/t?semanas=4&x=1", { semanas: 12, aluno_id: "a1", x: null })).toBe("/candura/v1/views/t?semanas=12&aluno_id=a1");
    expect(withQuery("https://api.acme.io/v?a=1", { a: "" })).toBe("https://api.acme.io/v");
    const porUri = "/candura/v1/views?uri=view%3A%2F%2F%2Fglobal%3Aneurodiv%2FFichaSessao&sessao_id=s1";
    expect(withQuery(porUri, { semanas: 8 })).toBe(`${porUri}&semanas=8`); // o `uri` e os fixados ficam
  });
  it("declara os catálogos e traduz o erro", async () => {
    const vistos: RequestInit[] = [];
    const ok = (async (_: string, init: RequestInit) => (vistos.push(init), new Response('{"state":"ready","messages":[]}'))) as typeof fetch;
    expect((await fetchSurface("/v", { fetch: ok })).state).toBe("ready");
    expect((vistos[0]!.headers as Record<string, string>)["x-a2ui-catalogs"]).toContain("candura/v1");
    expect(vistos[0]!.credentials).toBe("same-origin"); // o cookie da sessão, só na mesma origem
    const nao = (async () => new Response('{"detail":"View não encontrada: view"}', { status: 404 })) as typeof fetch;
    await expect(fetchSurface("/v", { fetch: nao })).rejects.toThrow(new ViewRequestError(404, "View não encontrada: view"));
    const texto = (async () => new Response("x", { status: 406, statusText: "Not Acceptable" })) as typeof fetch;
    await expect(fetchSurface("/v", { fetch: texto })).rejects.toThrow("406");
  });
});

describe("formatos e séries", () => {
  it("formata em pt-BR", () => {
    expect(formatValue(1234.5)).toBe("1.234,5");
    expect(formatValue(87, "percent")).toBe("87%");
    expect(formatValue(10, "currency")).toContain("R$");
    expect(formatValue(5, "number", "kg")).toBe("5 kg");
    expect(formatValue(null)).toBe("—");
    expect(formatValue("x", "number", "kg")).toBe("x kg");
    expect(formatDate("2026-10-27")).toBe("27/10/2026");
    expect(formatDate("ontem")).toBe("ontem");
    expect(formatDate(undefined)).toBe("—");
    expect(toneOf("success")).toBe("success");
    expect(toneOf("vermelho")).toBe("neutral");
  });
  it("séries de y: chave, lista, specs ou todas as numéricas", () => {
    const rows = [{ s: "S1", carga: 40, volume: 900, nome: "a" }];
    expect(seriesOf("carga", rows, "s").map((x) => x.key)).toEqual(["carga"]);
    expect(seriesOf([{ key: "carga", label: "Carga", tone: "success" }, "volume"], rows, "s").map((x) => [x.key, x.label])).toEqual([
      ["carga", "Carga"],
      ["volume", "volume"],
    ]);
    expect(seriesOf(undefined, rows, "s").map((x) => x.key)).toEqual(["carga", "volume"]);
  });
  it("rótulo da série: o y declarado, senão o seriesLabels, senão a chave", () => {
    const rows = [{ s: "S1", "pedido:v1": 3, "pedido:v2": 1, outra: 2 }];
    const rotulos = { "pedido:v1": "Pedidos (v1)", "pedido:v2": "Pedidos (v2)", outra: 7 };
    expect(seriesOf(undefined, rows, "s", rotulos).map((x) => x.label)).toEqual(["Pedidos (v1)", "Pedidos (v2)", "outra"]);
    expect(seriesOf([{ key: "pedido:v1", label: "Declarado" }, "pedido:v2"], rows, "s", rotulos).map((x) => x.label)).toEqual([
      "Declarado",
      "Pedidos (v2)",
    ]);
    for (const invalido of [undefined, null, "texto", ["a"]]) {
      expect(seriesOf("pedido:v1", rows, "s", invalido).map((x) => x.label)).toEqual(["pedido:v1"]);
    }
  });
  it("sort da Table: número nas colunas de número, locale no texto, ausente por último", () => {
    const colunas = [{ key: "numero", label: "N", format: "number" as const }, { key: "nome", label: "Nome" }];
    const linhas = [
      { numero: 102, nome: "Zé" },
      { numero: 98, nome: "Ágata" },
      { numero: null, nome: "" },
      { numero: 9, nome: "bia" },
    ];
    const chaves = (rows: Record<string, unknown>[], chave: string) => rows.map((row) => row[chave]);
    expect(chaves(sortRows(linhas, { key: "numero" }, colunas), "numero")).toEqual([9, 98, 102, null]);
    expect(chaves(sortRows(linhas, { key: "numero", descending: true }, colunas), "numero")).toEqual([102, 98, 9, null]);
    expect(chaves(sortRows(linhas, { key: "nome" }, colunas), "nome")).toEqual(["Ágata", "bia", "Zé", ""]);
    expect(chaves(sortRows(linhas, { key: "nome", descending: true }, colunas), "nome")).toEqual(["Zé", "bia", "Ágata", ""]);
    expect(chaves(sortRows(linhas, { key: "numero" }, [{ key: "numero", label: "N", format: "percent" as const }]), "numero")).toEqual([9, 98, 102, null]);
    // o não numérico (texto, "1.234,5", espaço) conta como ausente: por último, sem quebrar a ordem dos demais
    const sujas = [{ numero: 3 }, { numero: "x" }, { numero: 1 }, { numero: "1.234,5" }, { numero: " " }, { numero: "2" }];
    expect(chaves(sortRows(sujas, { key: "numero" }, colunas), "numero").slice(0, 3)).toEqual([1, "2", 3]);
    expect(chaves(sortRows(sujas, { key: "numero", descending: true }, colunas), "numero").slice(0, 3)).toEqual([3, "2", 1]);
    expect(chaves(sortRows(sujas, { key: "numero" }, colunas), "numero").slice(3)).toEqual(["x", "1.234,5", " "]);
  });
  it("sort da Table: texto com número dentro, badge pelo texto e link pelo rótulo", () => {
    const colunas = [{ key: "s", label: "S" }, { key: "b", label: "B", format: "badge" as const }, { key: "l", label: "L", format: "link" as const }];
    const ordem = (chave: string, rows: Record<string, unknown>[]) => sortRows(rows, { key: chave }, colunas).map((row) => row[chave]);
    expect(ordem("s", [{ s: "S10" }, { s: "S2" }, { s: "S1" }])).toEqual(["S1", "S2", "S10"]);
    expect(ordem("b", [{ b: { text: "B", tone: "info" } }, { b: "A" }, { b: null }])).toEqual(["A", { text: "B", tone: "info" }, null]);
    expect(ordem("l", [{ l: { label: "Zé", href: "x" } }, { l: { label: "Ana", href: "y" } }]).map((v) => (v as { label: string }).label)).toEqual(["Ana", "Zé"]);
  });
});

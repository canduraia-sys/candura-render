// Os dois campos opcionais do tema (`accentColor`, `displayFont`) e as cores derivadas: o texto branco sobre a cor cheia e
// o texto na própria cor têm contraste de 4,5:1, qualquer que seja a cor que o servidor mandou.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CanduraSurface, ThemeSchema, themeStyle } from "../src";
import { contrast, inkOf, mix, solidOf } from "../src/contrast";
import { surface } from "./surface";

const CORES = ["#ff7f6e", "#14595c", "#0f7c7a", "#b5432f", "#ffff00", "#ffffff", "#000000", "#7FB0FF"];
const CSS = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), "../src/styles.css"), "utf-8");
const estilo = (tema: Record<string, unknown>) => themeStyle(tema) as Record<string, string | undefined>;

describe("as cores derivadas", () => {
  it.each(CORES)("%s: branco sobre a cor cheia, e a cor como texto sobre a tinta dela, têm 4,5:1", (cor) => {
    expect(contrast("#ffffff", solidOf(cor))).toBeGreaterThanOrEqual(4.5);
    const tinta = inkOf(cor);
    for (const fundo of ["#ffffff", "#fff9f8", mix(tinta, "#ffffff", 0.12)]) expect(contrast(tinta, fundo)).toBeGreaterThanOrEqual(4.5);
  });

  it("escurece sem perder o matiz nem a saturação", () => {
    expect([solidOf("#ff7f6e"), inkOf("#ff7f6e")]).toEqual(["#c74c3f", "#b93f33"]); // coral, e não marrom
  });

  it("a cor que já tem contraste fica como veio", () => {
    expect([solidOf("#0f7c7a"), inkOf("#14595c")]).toEqual(["#0f7c7a", "#14595c"]);
  });

  it("escurece só o necessário", () => {
    expect(contrast("#ffffff", solidOf("#ff7f6e"))).toBeLessThan(4.7);
    expect(solidOf("#ff7f6e")).not.toBe(inkOf("#ff7f6e")); // como texto sobre a tinta, precisa de mais
  });

  it("o contraste é o da WCAG", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#ffffff", "#767676")).toBeCloseTo(4.54, 2);
  });
});

describe("o tema na surface", () => {
  it("o padrão do CSS é o derivado da cor padrão", () => {
    expect(CSS).toContain(`--cd-primary-solid: ${solidOf("#ff7f6e")};`);
    expect(CSS).toContain(`--cd-primary-ink: ${inkOf("#ff7f6e")};`);
  });

  it("sem os campos novos, o destaque é a primaryColor e o tom primary não muda", () => {
    const style = estilo({ primaryColor: "#14595c" });
    expect(style["--cd-primary"]).toBe("#14595c");
    expect(style["--cd-primary-solid"]).toBe("#14595c");
    expect(style["--cd-accent"]).toBeUndefined();
    expect(style["--cd-tone-primary"]).toBeUndefined();
    const { container } = render(<CanduraSurface messages={surface([{ id: "root", component: "Badge", text: "x" }])} />);
    expect(container.querySelector(".cd-surface")!.hasAttribute("data-display")).toBe(false);
  });

  it("accentColor vira o destaque, e o tom primary acompanha a primaryColor", () => {
    const style = estilo({ primaryColor: "#14595c", accentColor: "#e66a5c" });
    expect(style["--cd-accent"]).toBe("#e66a5c");
    expect(style["--cd-accent-ink"]).toBe(inkOf("#e66a5c"));
    expect(style["--cd-tone-primary"]).toBe("#14595c");
    expect(estilo({ accentColor: "#e66a5c" })["--cd-tone-primary"]).toBeUndefined(); // sem a primaryColor, a do CSS
  });

  it.each(["sans", "serif"])("displayFont %s vai para a surface", (displayFont) => {
    const { container } = render(<CanduraSurface messages={surface([{ id: "root", component: "Badge", text: "x" }], {}, { displayFont })} />);
    expect(container.querySelector(".cd-surface")!.getAttribute("data-display")).toBe(displayFont);
  });

  it("o esquema aceita os campos novos, recusa o valor inválido e ignora o campo desconhecido", () => {
    expect(ThemeSchema.parse({ accentColor: "#b5432f", displayFont: "serif", density: "x" })).toEqual({ accentColor: "#b5432f", displayFont: "serif" });
    expect(ThemeSchema.safeParse({ accentColor: "red" }).success).toBe(false);
    expect(ThemeSchema.safeParse({ displayFont: "mono" }).success).toBe(false);
  });
});

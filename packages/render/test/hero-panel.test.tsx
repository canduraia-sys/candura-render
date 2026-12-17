// `Hero` (o topo da view) e `Panel` (a seção em cartão, que some com o `showWhen`).
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CanduraSurface } from "../src";
import { surface, type Component } from "./surface";

afterEach(cleanup);

async function desenhar(components: Component[], data: unknown = {}) {
  const { container } = render(<CanduraSurface messages={surface(components, data)} />);
  await waitFor(() => expect(container.textContent).not.toBe("[Loading root...]"));
  return container;
}

describe("Hero", () => {
  const hero = (extra: Record<string, unknown>, data?: unknown, outros: Component[] = []) => desenhar([{ id: "root", component: "Hero", title: "Sua", ...extra }, ...outros], data);

  it("o destaque vem depois do título, no mesmo h1, separado por um espaço", async () => {
    const container = await hero({ title: { path: "/a" }, titleAccent: { path: "/b" } }, { a: "Olá,", b: "Ana" });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Olá, Ana");
    expect(container.querySelector("h1 em")!.textContent).toBe("Ana");
  });

  it("sem destaque, o título sozinho, e o subtítulo na fonte de destaque", async () => {
    const container = await hero({ subtitle: "Hoje", titleAccent: { path: "/nada" } });
    expect(container.querySelector("h1")!.innerHTML).toBe("Sua");
    expect(container.querySelector(".cd-hero-subtitle")!.className).toContain("cd-display");
  });

  it("com destaque, o subtítulo é texto comum no topo diário, e de destaque na capa", async () => {
    expect((await hero({ titleAccent: "semana", subtitle: "Hoje" })).querySelector(".cd-hero-subtitle")!.className).not.toContain("cd-display");
    cleanup();
    expect((await hero({ titleAccent: "semana", subtitle: "Hoje", size: "cover" })).querySelector(".cd-hero-subtitle")!.className).toContain("cd-display");
  });

  it("size: page é o padrão, também para o que o app não conhece", async () => {
    for (const [size, esperado] of [[undefined, "page"], ["cover", "cover"], ["enorme", "page"]]) {
      expect((await hero(size ? { size } : {})).querySelector(".cd-hero")!.getAttribute("data-size")).toBe(esperado);
      cleanup();
    }
  });

  it("eyebrow com texto e tom do modelo; sem texto, nada", async () => {
    const eyebrow = { text: { path: "/e/texto" }, tone: { path: "/e/tom" } };
    const container = await hero({ eyebrow }, { e: { texto: "Rascunho 3", tom: "warning" } });
    expect(container.querySelector(".cd-hero-eyebrow")!.textContent).toBe("Rascunho 3");
    expect(container.querySelector(".cd-hero-eyebrow")!.getAttribute("data-tone")).toBe("warning");
    cleanup();
    expect((await hero({ eyebrow }, { e: { texto: null } })).querySelector(".cd-hero-eyebrow")).toBeNull();
  });

  it("os filhos: a lista de ids e o modelo por item", async () => {
    const etiqueta = (id: string, text: unknown): Component => ({ id, component: "Badge", text });
    let container = await hero({ children: ["b1", "b2"] }, {}, [etiqueta("b1", "Um"), etiqueta("b2", "Dois")]);
    expect([...container.querySelectorAll(".cd-hero-children .cd-badge")].map((b) => b.textContent)).toEqual(["Um", "Dois"]);
    cleanup();
    container = await hero({ children: { path: "/chips", componentId: "b" } }, { chips: [{ t: "A" }, { t: "B" }] }, [etiqueta("b", { path: "t" })]);
    expect([...container.querySelectorAll(".cd-hero-children .cd-badge")].map((b) => b.textContent)).toEqual(["A", "B"]);
    cleanup();
    expect((await hero({})).querySelector(".cd-hero-children")).toBeNull();
  });

  it("as formas só com decorated, fora da leitura de tela", async () => {
    expect((await hero({})).querySelector(".cd-shapes, [data-decorated]")).toBeNull();
    cleanup();
    expect((await hero({ decorated: true })).querySelector(".cd-shapes")!.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("Panel", () => {
  const painel = (extra: Record<string, unknown>, data?: unknown) =>
    desenhar([{ id: "root", component: "Column", children: ["p", "fim"] }, { id: "p", component: "Panel", child: "b", title: "Avisos", ...extra }, { id: "b", component: "Badge", text: "Dentro" }, { id: "fim", component: "Badge", text: "Fim" }], data);

  it("a seção tem o nome do título e o tom", async () => {
    await painel({ tone: { path: "/tom" } }, { tom: "warning" });
    const secao = screen.getByRole("region", { name: "Avisos" });
    expect(secao.getAttribute("data-tone")).toBe("warning");
    expect(secao.textContent).toBe("AvisosDentro");
    expect(screen.getByRole("heading", { level: 2, name: "Avisos" })).toBeTruthy();
  });

  it("sem título, nem cabeçalho nem nome; sem tom, o cartão comum", async () => {
    const container = await painel({ title: { path: "/nada" } });
    expect(screen.queryByRole("heading")).toBeNull();
    const secao = container.querySelector(".cd-panel")!;
    expect([secao.hasAttribute("aria-labelledby"), secao.getAttribute("data-tone"), secao.querySelector(".cd-shapes")]).toEqual([false, "neutral", null]);
  });

  it("as formas com decorated", async () => {
    expect((await painel({ decorated: true })).querySelector(".cd-shapes")!.getAttribute("aria-hidden")).toBe("true");
  });

  describe("showWhen", () => {
    const aparece = async (extra: Record<string, unknown>, data?: unknown) => {
      const container = await painel(extra, data);
      await waitFor(() => expect(container.textContent).toContain("Fim"));
      const texto = container.textContent!.trim();
      expect(["AvisosDentroFim", "Fim"]).toContain(texto); // o título e o filho saem juntos
      return texto === "AvisosDentroFim";
    };

    it("não declarado, mostra", async () => {
      expect(await aparece({})).toBe(true);
    });

    it.each([["ausente do modelo", {}], ["nulo", { v: null }], ["false", { v: false }], ["texto vazio", { v: "" }], ["lista vazia", { v: [] }]])(
      "%s, esconde o título e o filho",
      async (_caso, data) => {
        expect(await aparece({ showWhen: { path: "/v" } }, data)).toBe(false);
      },
    );

    it("o caminho dentro do que é nulo também esconde", async () => {
      expect(await aparece({ showWhen: { path: "/v/itens" } }, { v: null })).toBe(false);
    });

    it.each([[0], [true], ["x"], [[0]], [{}]])("%j, mostra", async (v) => {
      expect(await aparece({ showWhen: { path: "/v" } }, { v })).toBe(true);
    });

    it("o caminho relativo, no item de um List", async () => {
      const container = await desenhar(
        [{ id: "root", component: "List", children: { path: "/itens", componentId: "p" } }, { id: "p", component: "Panel", child: "b", showWhen: { path: "nota" } }, { id: "b", component: "Badge", text: { path: "nota" } }],
        { itens: [{ nota: "A" }, { nota: "" }, {}, { nota: "D" }] },
      );
      await waitFor(() => expect(container.querySelectorAll(".cd-panel")).toHaveLength(2));
      expect([...container.querySelectorAll(".cd-panel")].map((p) => p.textContent)).toEqual(["A", "D"]);
    });
  });
});

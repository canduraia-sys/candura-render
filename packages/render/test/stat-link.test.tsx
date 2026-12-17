// O `Stat` com `emphasis` e `progress`, e as formas do `Link`: só quem declara muda.
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CanduraSurface } from "../src";
import { surface } from "./surface";

afterEach(cleanup);

async function desenhar(component: Record<string, unknown>, data: unknown = {}, allowedOrigins: string[] = []) {
  const { container } = render(<CanduraSurface messages={surface([{ id: "root", ...component } as never], data)} allowedOrigins={allowedOrigins} />);
  await waitFor(() => expect(container.textContent).not.toBe("[Loading root...]"));
  return container;
}

describe("Stat", () => {
  const stat = (extra: Record<string, unknown>, data?: unknown) => desenhar({ component: "Stat", label: "Cota do mês", value: 32, ...extra }, data);

  it("sem os campos novos, o DOM é o de sempre", async () => {
    const container = await stat({ tone: "success", caption: "Meta" });
    expect(container.querySelector(".cd-stat")!.outerHTML).toBe(
      '<div class="cd-card cd-stat" data-tone="success"><span class="cd-stat-label">Cota do mês</span><strong class="cd-stat-value">32</strong><span class="cd-caption">Meta</span></div>',
    );
    cleanup();
    expect((await stat({ emphasis: "plain" })).querySelector("[data-emphasis]")).toBeNull();
  });

  it("solid preenche o cartão", async () => {
    expect((await stat({ emphasis: "solid" })).querySelector(".cd-stat")!.getAttribute("data-emphasis")).toBe("solid");
  });

  it.each([
    [0.64, "64", "64%"],
    [0, "0", "0%"], // zero é medida: a barra vazia aparece
    [1, "100", "100%"],
    [1.7, "100", "100%"], // passou do limite
    [-0.2, "0", "0%"],
    [0.005, "1", "0.5%"],
  ])("progress %s é a medida de %s%%, com o nome do rótulo", async (fracao, agora, largura) => {
    await stat({ progress: { path: "/f" } }, { f: fracao });
    const medida = screen.getByRole("meter", { name: "Cota do mês" });
    expect([medida.getAttribute("aria-valuemin"), medida.getAttribute("aria-valuenow"), medida.getAttribute("aria-valuemax")]).toEqual(["0", agora, "100"]);
    expect(medida.getAttribute("aria-valuetext")).toBe(`${agora}%`);
    expect((medida.firstElementChild as HTMLElement).style.width).toBe(largura);
  });

  it("progress literal também vale", async () => {
    await stat({ progress: 0.5 });
    expect(screen.getByRole("meter").getAttribute("aria-valuenow")).toBe("50");
  });

  it.each([[null], ["0.5"], [true]])("progress %s não desenha a barra", async (valor) => {
    await stat({ progress: { path: "/f" } }, { f: valor });
    expect(screen.queryByRole("meter")).toBeNull();
  });

  it("progress ausente do modelo não desenha a barra", async () => {
    await stat({ progress: { path: "/nao/existe" } });
    expect(screen.queryByRole("meter")).toBeNull();
  });
});

describe("Link", () => {
  const link = (extra: Record<string, unknown>, data?: unknown) => desenhar({ component: "Link", label: "Abrir", href: "/p/x", ...extra }, data);

  it("sem variant, com inline ou com um que o app não conhece, é o link no texto de sempre", async () => {
    for (const extra of [{}, { variant: "inline" }, { variant: "banner" }]) {
      expect((await link(extra)).querySelector("a")!.outerHTML).toBe('<a class="cd-link" href="/p/x">Abrir</a>');
      cleanup();
    }
  });

  it("button é um link com a forma de botão", async () => {
    await link({ variant: "button" });
    expect(screen.getByRole("link", { name: "Abrir" }).className).toBe("cd-link-button");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("card é um link só, com a descrição no nome", async () => {
    const container = await link({ variant: "card", description: { path: "/d" } }, { d: "O que cada número diz" });
    expect(screen.getByRole("link", { name: "Abrir O que cada número diz" }).className).toBe("cd-link-card");
    expect(container.querySelector("svg")!.getAttribute("aria-hidden")).toBe("true");
  });

  it("card sem descrição não deixa a linha vazia", async () => {
    expect((await link({ variant: "card" })).querySelector(".cd-link-card-description")).toBeNull();
  });

  it.each(["button", "card"])("%s sem destino permitido não é link nem tem a seta", async (variant) => {
    const container = await link({ variant, href: "https://evil.example/x" });
    expect(screen.queryByRole("link")).toBeNull();
    expect(container.querySelector(`.cd-link-${variant}.cd-link-disabled`)!.textContent).toBe("Abrir");
    expect(container.querySelector("svg")).toBeNull();
  });
});

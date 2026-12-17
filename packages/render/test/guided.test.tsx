// `Steps`, `Message`, `RichText` e as etapas no `Timeline`: a apresentação guiada. E as origens de fora do app.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { linkOrigins } from "../../../apps/app/src/link-origins";
import { CanduraSurface } from "../src";
import { surface, type Component } from "./surface";

afterEach(cleanup);
beforeEach(() => window.history.replaceState(null, "", "/"));

async function desenhar(components: Component[], data: unknown = {}, stepHistory?: boolean) {
  const { container } = render(<CanduraSurface messages={surface(components, data)} stepHistory={stepHistory} />);
  await waitFor(() => expect(container.textContent).not.toBe("[Loading root...]"));
  return container;
}

describe("Steps", () => {
  const passos = (stepHistory?: boolean, extra: Record<string, unknown> = {}) =>
    desenhar(
      [
        {
          id: "root", component: "Steps", skippable: true, ...extra,
          steps: [{ title: "Capa", child: "a", next: { path: "/ir" } }, { title: { path: "/nome" }, child: "b" }, { title: "Meio", child: "c" }, { title: "Fim", child: "d" }],
        },
        ...["a", "b", "c", "d"].map((id) => ({ id, component: "Badge", text: `conteúdo ${id}` })),
      ],
      { nome: "Segundo", ir: "Começar" },
      stepHistory,
    );
  const corrente = () => screen.getByRole("group").getAttribute("aria-label");
  const clicar = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

  it("um passo à vista e acessível por vez, e os outros já no documento", async () => {
    const container = await passos();
    expect(corrente()).toBe("Passo 1 de 4: Capa");
    expect(container.textContent).toContain("conteúdo d");
    expect(container.querySelectorAll(".cd-step[hidden]")).toHaveLength(3);
    expect(document.activeElement).toBe(document.body); // ao abrir, o foco não é tomado
  });

  it("avança, volta e pula, com o foco no passo e os botões que cabem em cada um", async () => {
    const container = await passos();
    expect(screen.queryByRole("button", { name: "Voltar um passo" })).toBeNull();
    clicar("Começar");
    expect(corrente()).toBe("Passo 2 de 4: Segundo");
    expect(document.activeElement).toBe(screen.getByRole("group"));
    expect(container.querySelectorAll(".cd-steps-bars [data-done]")).toHaveLength(2);
    clicar("Próximo");
    clicar("Voltar um passo");
    expect(corrente()).toBe("Passo 2 de 4: Segundo");
    clicar("Pular");
    expect(corrente()).toBe("Passo 4 de 4: Fim");
    expect(screen.queryByRole("button", { name: "Próximo" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Pular" })).toBeNull();
  });

  it("sem skippable, não há Pular", async () => {
    await passos(false, { skippable: false });
    expect(screen.queryByRole("button", { name: "Pular" })).toBeNull();
  });

  it("sem stepHistory, o histórico da página não é tocado", async () => {
    const antes = window.history.length;
    await passos();
    clicar("Começar");
    expect([window.history.length, window.history.state]).toEqual([antes, null]);
  });

  it("com stepHistory, o Voltar do navegador volta um passo, sem mudar a URL nem perder o estado da página", async () => {
    window.history.replaceState({ dela: 1 }, "", "/app/views?uri=x");
    await passos(true);
    clicar("Começar");
    clicar("Próximo");
    expect(window.location.search).toBe("?uri=x");
    expect(window.history.state).toMatchObject({ dela: 1 });
    window.history.back();
    await waitFor(() => expect(corrente()).toBe("Passo 2 de 4: Segundo"));
    const entradas = window.history.length;
    clicar("Voltar um passo"); // é o mesmo Voltar do navegador: não empilha
    await waitFor(() => expect(corrente()).toBe("Passo 1 de 4: Capa"));
    expect(window.history.length).toBe(entradas);
  });

  it("dois toques seguidos no Voltar voltam um passo só, sem sair da tela", async () => {
    await passos(true);
    clicar("Começar");
    const voltas = vi.spyOn(window.history, "back");
    clicar("Voltar um passo");
    clicar("Voltar um passo");
    expect(voltas).toHaveBeenCalledTimes(1);
    voltas.mockRestore();
    await waitFor(() => expect(corrente()).toBe("Passo 1 de 4: Capa"));
    clicar("Começar");
    clicar("Voltar um passo"); // depois do popstate, o botão volta a valer
    await waitFor(() => expect(corrente()).toBe("Passo 1 de 4: Capa"));
  });

  it("depois do Pular, o Voltar da tela vai ao passo anterior, e o do navegador, a onde se pulou", async () => {
    await passos(true);
    clicar("Pular");
    clicar("Voltar um passo");
    expect(corrente()).toBe("Passo 3 de 4: Meio");
    window.history.back();
    await waitFor(() => expect(corrente()).toBe("Passo 1 de 4: Capa"));
  });

  it("recarregar mantém o passo, e o estado que não vale abre no começo", async () => {
    await passos(true);
    clicar("Começar");
    cleanup();
    await passos(true);
    expect(corrente()).toBe("Passo 2 de 4: Segundo");
    for (const [at, esperado] of [["x", "1"], [99, "4"], [-3, "1"], [1.5, "1"]]) {
      cleanup();
      window.history.replaceState({ canduraSteps: { root: { at } } }, "");
      await passos(true);
      expect(corrente()).toContain(`Passo ${esperado} de 4`);
    }
  });
});

describe("RichText", () => {
  const texto = async (spans: unknown, extra: Record<string, unknown> = {}) =>
    desenhar([{ id: "root", component: "Column", children: ["r", "fim"] }, { id: "r", component: "RichText", spans: { path: "/t" }, ...extra }, { id: "fim", component: "Badge", text: "fim" }], { t: spans });

  it("o HTML e o endereço de script aparecem escritos, em qualquer marca", async () => {
    const mau = '<img src=x onerror="alert(1)"><a href="javascript:alert(1)">x</a>';
    for (const mark of [undefined, "accent", "strong", "placeholder", "added", "removed", "code", "blink", "__proto__"]) {
      const container = await texto([{ text: mau, mark, href: "javascript:alert(1)", html: mau }]);
      expect(container.querySelector(".cd-rich")!.textContent).toContain(mau);
      expect(container.querySelector("img, a, script, [href], [onerror]")).toBeNull();
      cleanup();
    }
  });

  it("cada marca tem o seu elemento, e a desconhecida é texto comum", async () => {
    const container = await texto([{ text: "a", mark: "accent" }, { text: "b", mark: "strong" }, { text: "c", mark: "code" }, { text: "d", mark: "added" }, { text: "e", mark: "removed" }, { text: "f", mark: "placeholder" }, { text: "g", mark: "blink" }]);
    const rich = container.querySelector(".cd-rich")!;
    expect([...rich.children].map((e) => e.tagName)).toEqual(["EM", "STRONG", "CODE", "INS", "DEL", "SPAN"]);
    expect(rich.textContent).toBe("abcentrou: dsaiu: efg");
  });

  it("o que não é trecho não aparece, e sem trecho nenhum não há elemento vazio", async () => {
    expect((await texto([null, "solto", { text: 3 }, { mark: "strong" }, { text: "fica" }])).querySelector(".cd-rich")!.textContent).toBe("fica");
    for (const nada of [null, "texto corrido", [], [{}]]) {
      cleanup();
      expect((await texto(nada)).querySelector(".cd-rich")).toBeNull();
    }
  });

  it("variant: o nível do título; o desconhecido é parágrafo", async () => {
    for (const [variant, tag] of [["h2", "H2"], ["h3", "H3"], ["caption", "P"], ["constructor", "P"], [undefined, "P"]]) {
      expect((await texto([{ text: "Oi" }], variant ? { variant } : {})).querySelector(".cd-rich")!.tagName).toBe(tag);
      cleanup();
    }
  });
});

describe("Message e Timeline", () => {
  it("o balão leva o nome de quem fala; a voz é um desenho com a duração, sem tocador", async () => {
    const container = await desenhar([{ id: "root", component: "Message", side: "sent", label: "Você diz", voice: { path: "/v" }, child: "b" }, { id: "b", component: "Badge", text: "Oi" }], { v: "2:14" });
    expect(screen.getByRole("group", { name: "Você diz" }).getAttribute("data-side")).toBe("sent");
    expect(container.querySelector(".cd-message-voice")!.textContent).toBe("Mensagem de voz, 2:14");
    expect(container.querySelector("audio, button, a")).toBeNull();
  });

  it("sem voice, só o conteúdo; o lado desconhecido é o recebido", async () => {
    const container = await desenhar([{ id: "root", component: "Message", side: "left", label: "X", child: "b" }, { id: "b", component: "Badge", text: "Oi" }]);
    expect(container.querySelector(".cd-message-voice")).toBeNull();
    expect(container.querySelector(".cd-message")!.getAttribute("data-side")).toBe("received");
  });

  it("a etapa sem data mostra o marcador e a etiqueta, e não um <time> vazio", async () => {
    const items = [{ title: "Narre", marker: "1", badge: { text: "Você", tone: "info" }, description: "Por voz" }, { title: "Aula", at: "2026-12-01" }];
    const container = await desenhar([{ id: "root", component: "Timeline", items }]);
    const [etapa, evento] = [...container.querySelectorAll("li")];
    expect(etapa!.querySelector("time")).toBeNull();
    expect(etapa!.querySelector(".cd-timeline-marker")!.getAttribute("aria-hidden")).toBe("true");
    expect(etapa!.textContent).toBe("1Narre VocêPor voz");
    expect([evento!.textContent, evento!.dataset.marker]).toEqual(["01/12/2026Aula", undefined]);
  });
});

describe("VITE_CANDURA_LINK_ORIGINS", () => {
  it("as origens https declaradas, e nenhuma sem a variável", () => {
    expect(linkOrigins(undefined)).toEqual([]);
    expect(linkOrigins("")).toEqual([]);
    expect(linkOrigins(" https://t.me , https://a.b:8443")).toEqual(["https://t.me", "https://a.b:8443"]);
  });

  it.each(["http://t.me", "https://t.me/", "https://t.me/bot", "t.me", "*", "javascript:alert(1)", "https://t.me https://x.y"])("recusa %s", (valor) => {
    expect(() => linkOrigins(valor)).toThrow("VITE_CANDURA_LINK_ORIGINS");
  });
});

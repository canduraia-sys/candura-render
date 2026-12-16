// O cliente diante de um servidor mais novo: o campo do tema que ele não conhece é ignorado, e a surface que não se
// desenha mostra a falha com o botão, e nunca a tela em branco.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CANDURA_V1, CanduraSurface, CanduraView, CanduraViewError, ThemeSchema } from "../src";

const FALHA = "Não foi possível abrir esta tela agora.";
const mensagens = (theme: Record<string, unknown>, text = "Painel aberto") => [
  { version: "v0.9.1", createSurface: { surfaceId: "s", catalogId: CANDURA_V1, theme } },
  { version: "v0.9.1", updateComponents: { surfaceId: "s", components: [{ id: "root", component: "Badge", text }] } },
];
const resposta = (messages: unknown) => new Response(JSON.stringify({ protocol: "v0.9.1", surfaceId: "s", state: "ready", messages }));
const QUEBRADA = mensagens({ radius: "enorme" }, "Nunca"); // o valor que o tema não admite: a surface não se monta

function abrir(url: string, ...respostas: unknown[][]) {
  const fetch = vi.fn(async (_url: string) => resposta(respostas[Math.min(fetch.mock.calls.length, respostas.length) - 1]));
  const tela = (rota: string) => (
    <CanduraView url={rota} fetch={fetch as never} renderError={(_erro, retry) => <CanduraViewError onRetry={retry}>{FALHA}</CanduraViewError>} />
  );
  const { container, rerender } = render(tela(url));
  return { container, fetch, ir: (rota: string) => rerender(tela(rota)) };
}

beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => undefined)); // o React registra o erro contido
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("o tema de um servidor mais novo", () => {
  it("o campo desconhecido é ignorado, e os conhecidos valem", async () => {
    const { container } = render(<CanduraSurface messages={mensagens({ primaryColor: "#123456", density: "compact", "--cd-page": "red" })} />);
    await waitFor(() => expect(container.textContent).toContain("Painel aberto"));
    const style = container.querySelector<HTMLElement>(".cd-surface")!.style;
    expect([...style]).toEqual(["--cd-primary"]);
    expect(ThemeSchema.parse({ radius: "md", density: "compact" })).toEqual({ radius: "md" });
  });

  it("o valor inválido de um campo conhecido continua recusado", () => {
    expect(ThemeSchema.safeParse({ primaryColor: "red" }).success).toBe(false);
  });
});

describe("a surface que não se desenha", () => {
  it("mostra a falha com o botão em foco, e o botão pede a view de novo", async () => {
    const { container, fetch } = abrir("/v/1", QUEBRADA, mensagens({}));
    const botao = await screen.findByRole("button", { name: "Tentar de novo" });
    expect(screen.getByRole("alert").textContent).toBe(FALHA);
    expect(document.activeElement).toBe(botao);
    fireEvent.click(botao);
    await waitFor(() => expect(container.textContent).toContain("Painel aberto"));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("quebrada de novo, mostra a falha de novo", async () => {
    const { fetch } = abrir("/v/1", QUEBRADA);
    fireEvent.click(await screen.findByRole("button", { name: "Tentar de novo" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole("button", { name: "Tentar de novo" })).toBeTruthy();
  });

  it("a view seguinte não herda a falha", async () => {
    const { container, ir } = abrir("/v/1", QUEBRADA, mensagens({}));
    await screen.findByRole("alert");
    ir("/v/2");
    await waitFor(() => expect(container.textContent).toContain("Painel aberto"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("sem o renderError, o botão também vem", async () => {
    const fetch = vi.fn(async () => resposta(QUEBRADA));
    render(<CanduraView url="/v/1" fetch={fetch as never} />);
    expect(await screen.findByRole("button", { name: "Tentar de novo" })).toBeTruthy();
  });
});

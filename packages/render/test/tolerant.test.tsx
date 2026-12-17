// O cliente diante de um servidor mais novo: o campo do tema que ele não conhece é ignorado, e a surface que não se
// desenha mostra a falha com o botão que recarrega a página, e nunca a tela em branco.
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CANDURA_V1, CanduraSurface, CanduraView, CanduraViewError, ThemeSchema } from "../src";

const FALHA = "Não foi possível abrir esta tela agora.";
const NAO_DESENHADA = "Não foi possível mostrar esta tela. Atualize a página para abri-la de novo.";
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
    expect(style.getPropertyValue("--cd-primary")).toBe("#123456");
    expect([...style].filter((name) => !name.startsWith("--cd-primary"))).toEqual([]); // só a cor e as derivadas dela
    expect(ThemeSchema.parse({ radius: "md", density: "compact" })).toEqual({ radius: "md" });
  });

  it("o valor inválido de um campo conhecido continua recusado", () => {
    expect(ThemeSchema.safeParse({ primaryColor: "red" }).success).toBe(false);
  });
});

describe("a surface que não se desenha", () => {
  const RECARREGAR = "Atualizar a página";
  const recarregar = vi.fn();
  beforeEach(() => void vi.stubGlobal("location", { href: "http://localhost/", reload: recarregar }));
  afterEach(() => {
    vi.unstubAllGlobals();
    recarregar.mockReset();
  });

  it("oferece recarregar a página, que traz o app novo, e não o mesmo pedido", async () => {
    const { fetch } = abrir("/v/1", QUEBRADA);
    const botao = await screen.findByRole("button");
    expect(botao.textContent).toBe(RECARREGAR);
    expect(document.activeElement).toBe(botao);
    expect(screen.getByRole("alert").textContent).toBe(NAO_DESENHADA);
    expect(recarregar).not.toHaveBeenCalled(); // só a pessoa recarrega: sozinha, seria um laço
    fireEvent.click(botao);
    expect(recarregar).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("o componente que o app não conhece conta como falha, esteja onde estiver, e não some em silêncio", async () => {
    const [criar, atualizar] = mensagens({});
    const novo = { version: "v0.9.1", updateComponents: { surfaceId: "s", components: [{ id: "x", component: "Novidade" }] } };
    for (const messages of [[criar, novo, atualizar], [criar, atualizar, novo]]) {
      abrir("/v/1", messages as unknown[]);
      expect((await screen.findByRole("alert")).textContent).toBe(NAO_DESENHADA);
      expect(screen.getByRole("button").textContent).toBe(RECARREGAR);
      cleanup();
    }
  });

  it("a view seguinte não herda a falha", async () => {
    const { container, ir } = abrir("/v/1", QUEBRADA, mensagens({}));
    await screen.findByRole("alert");
    ir("/v/2");
    await waitFor(() => expect(container.textContent).toContain("Painel aberto"));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("depois de uma espera, não diz que a tela abriu", async () => {
    const espera = () => new Response("{}", { status: 503, headers: { "retry-after": "2" } });
    const fetch = vi.fn(async () => (fetch.mock.calls.length === 1 ? espera() : resposta(QUEBRADA)));
    vi.useFakeTimers();
    try {
      render(<CanduraView url="/v/1" fetch={fetch as never} />);
      await act(() => vi.advanceTimersByTimeAsync(2_000));
    } finally {
      vi.useRealTimers();
    }
    expect(screen.getByRole("alert").textContent).toBe(NAO_DESENHADA);
    expect(screen.getByRole("status").textContent).toBe("");
  });
});

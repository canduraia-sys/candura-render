// A espera do `CanduraView`: o 503 com `Retry-After` é uma espera (o aviso e a repetição sozinha, com piso, teto e
// limite); o 503 sem ele, o 5xx e a falha de rede são falhas (o botão "Tentar de novo", sem repetição). O relógio é o
// falso do Vitest: nenhum teste espera de verdade.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CanduraView, CanduraViewError, ViewRequestError, fetchSurface } from "../src";
import { WAIT_LIMIT_S, WAIT_MAX_S, WAIT_MIN_S, waitBeforeRetry } from "../src/view-request";

const AVISO = "Estamos preparando os dados desta tela.";
const FALHA = "Não foi possível abrir esta tela agora.";
const DETALHE = "segredo do servidor";

const espera = (retryAfter = "5") => new Response(`{"detail":"${DETALHE}"}`, { status: 503, headers: { "retry-after": retryAfter } });
const erro = (status: number) => new Response(`{"detail":"${DETALHE}"}`, { status });
const pronta = (texto = "Painel aberto") =>
  new Response(
    JSON.stringify({
      protocol: "v0.9.1",
      surfaceId: "s",
      state: "ready",
      messages: [
        { version: "v0.9.1", createSurface: { surfaceId: "s", catalogId: "https://candura.dev/a2ui/catalogs/candura/v1/catalog.json" } },
        { version: "v0.9.1", updateComponents: { surfaceId: "s", components: [{ id: "root", component: "Badge", text: texto }] } },
      ],
    }),
  );

/** O `fetch` com as respostas na ordem; a última vale para os pedidos seguintes. */
function servidor(...respostas: (() => Response | Promise<Response>)[]) {
  return vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => {
    const i = Math.min(chamadas++, respostas.length - 1);
    return respostas[i]!();
  });
}
let chamadas = 0;

/** A página visível ou oculta, com o evento do navegador. */
function visivel(sim: boolean) {
  Object.defineProperty(document, "hidden", { configurable: true, get: () => !sim });
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
}

const passar = (segundos: number) => act(() => vi.advanceTimersByTimeAsync(segundos * 1000));
const falha = (_: Error, tentar: () => void) => <CanduraViewError onRetry={tentar}>{FALHA}</CanduraViewError>;
const abrir = (fetch: ReturnType<typeof servidor>, url = "/v") => render(<CanduraView url={url} fetch={fetch} renderError={falha} />);

beforeEach(() => {
  chamadas = 0;
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  Reflect.deleteProperty(document, "hidden");
});

describe("o erro que é uma espera", () => {
  it.each([
    [503, "5", 5],
    [503, "0", 0],
    [503, null, undefined],
    [503, "", undefined],
    [503, "Wed, 16 Dec 2026 18:26:00 GMT", undefined],
    [503, "-1", undefined],
    [503, "1.5", undefined],
    [500, "5", undefined],
    [429, "5", undefined],
  ])("%s com Retry-After %j: %s s", async (status, cabecalho, segundos) => {
    const resposta = new Response("{}", { status, headers: cabecalho === null ? {} : { "retry-after": cabecalho } });
    const recusa = await fetchSurface("/v", { fetch: async () => resposta }).catch((e: unknown) => e);
    expect(recusa).toBeInstanceOf(ViewRequestError);
    expect((recusa as ViewRequestError).retryAfterS).toBe(segundos);
  });

  it("o tempo pedido, entre o piso e o teto, enquanto couber no limite", () => {
    const de = (segundos?: number) => new ViewRequestError(503, "", segundos);
    expect(waitBeforeRetry(de(5), 0)).toBe(5_000);
    expect(waitBeforeRetry(de(0), 0)).toBe(WAIT_MIN_S * 1000);
    expect(waitBeforeRetry(de(86_400), 0)).toBe(WAIT_MAX_S * 1000);
    expect(waitBeforeRetry(de(5), (WAIT_LIMIT_S - 5) * 1000)).toBe(5_000); // cabe na conta certa
    expect(waitBeforeRetry(de(5), (WAIT_LIMIT_S - 5) * 1000 + 1)).toBeUndefined();
    expect(waitBeforeRetry(de(undefined), 0)).toBeUndefined();
    expect(waitBeforeRetry(new TypeError("Failed to fetch"), 0)).toBeUndefined();
  });
});

describe("CanduraView à espera dos dados", () => {
  it("avisa, repete no tempo pedido e abre sozinha", async () => {
    const fetch = servidor(() => espera(), () => espera(), () => pronta());
    const { container } = abrir(fetch);
    expect(screen.getByRole("status").textContent).toBe("Carregando…");
    await passar(0);
    expect(screen.getByRole("status").textContent).toContain(AVISO);
    expect(container.textContent).not.toContain(DETALHE);
    expect(screen.queryByRole("button")).toBeNull();

    await passar(4.9);
    expect(fetch).toHaveBeenCalledTimes(1);
    await passar(0.1);
    expect(fetch).toHaveBeenCalledTimes(2);
    await passar(5);
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(container.querySelector(".cd-surface")?.textContent).toContain("Painel aberto");
    expect(screen.getByRole("status").textContent).toBe("");
    await passar(WAIT_LIMIT_S);
    expect(fetch).toHaveBeenCalledTimes(3); // aberta, não repete mais
  });

  it("o leitor de tela ouve o aviso uma vez: a região é a mesma, e as tentativas não mexem nela", async () => {
    abrir(servidor(() => espera()));
    const regiao = screen.getByRole("status"); // já está na página quando o aviso entra
    await passar(0);
    expect(screen.getByRole("status")).toBe(regiao);
    const mudancas = vi.fn();
    const vigia = new MutationObserver(mudancas);
    vigia.observe(regiao, { childList: true, characterData: true, attributes: true, subtree: true });
    await passar(60);
    vigia.disconnect();
    expect(chamadas).toBeGreaterThan(5);
    expect(mudancas).not.toHaveBeenCalled();
  });

  it("esgotado o limite, mostra o erro com o botão, e o botão recomeça do zero", async () => {
    const fetch = servidor(() => espera());
    const { container } = abrir(fetch);
    await passar(WAIT_LIMIT_S - 1);
    expect(screen.getByRole("status").textContent).toContain(AVISO);
    await passar(6);
    expect(screen.getByRole("alert").textContent).toBe(FALHA);
    expect(container.textContent).not.toContain(AVISO);
    const pedidos = fetch.mock.calls.length;
    expect(pedidos).toBe(WAIT_LIMIT_S / 5 + 1);
    await passar(WAIT_LIMIT_S);
    expect(fetch).toHaveBeenCalledTimes(pedidos);

    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(screen.getByRole("status").textContent).toBe("Carregando…");
    await passar(0);
    expect(screen.getByRole("status").textContent).toContain(AVISO);
    await passar(5);
    expect(fetch).toHaveBeenCalledTimes(pedidos + 2);
  });

  it("o tempo que o servidor leva para responder também conta no limite", async () => {
    const lenta = () => new Promise<Response>((pronto) => setTimeout(() => pronto(espera()), 5_000));
    const fetch = servidor(lenta);
    abrir(fetch);
    await passar(WAIT_LIMIT_S + 10);
    expect(screen.getByRole("alert").textContent).toBe(FALHA);
    expect(fetch).toHaveBeenCalledTimes(WAIT_LIMIT_S / 10 + 1);
  });

  it("a falha comum no meio da espera encerra a repetição", async () => {
    const fetch = servidor(() => espera(), () => erro(500));
    abrir(fetch);
    await passar(5);
    expect(screen.getByRole("alert").textContent).toBe(FALHA);
    await passar(WAIT_LIMIT_S);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("sair da tela cancela a repetição", async () => {
    const fetch = servidor(() => espera());
    const { unmount } = abrir(fetch);
    await passar(0);
    unmount();
    await passar(WAIT_LIMIT_S);
    visivel(true);
    await passar(60);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("trocar de view cancela a repetição da anterior, e a resposta atrasada dela não aparece", async () => {
    let soltar: (r: Response) => void = () => {};
    const fetch = vi.fn((url: string | URL | Request) =>
      url === "/a" ? (fetch.mock.calls.length === 1 ? Promise.resolve(espera()) : new Promise<Response>((r) => (soltar = r))) : Promise.resolve(pronta("A outra")),
    );
    const { container, rerender } = render(<CanduraView url="/a" fetch={fetch as typeof globalThis.fetch} renderError={falha} />);
    await passar(5); // a segunda tentativa de /a fica no ar
    rerender(<CanduraView url="/b" fetch={fetch as typeof globalThis.fetch} renderError={falha} />);
    await passar(0);
    expect(container.textContent).toContain("A outra");
    soltar(espera());
    await passar(WAIT_LIMIT_S);
    expect(container.textContent).toContain("A outra");
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(["/a", "/a", "/b"]);
  });

  it("trocar de view tira da tela o aviso da anterior", async () => {
    const fetch = vi.fn((url: string | URL | Request) => (url === "/a" ? Promise.resolve(espera()) : new Promise<Response>(() => {})));
    const { rerender } = render(<CanduraView url="/a" fetch={fetch as typeof globalThis.fetch} />);
    await passar(0);
    expect(screen.getByRole("status").textContent).toContain(AVISO);
    rerender(<CanduraView url="/b" fetch={fetch as typeof globalThis.fetch} />);
    expect(screen.getByRole("status").textContent).toBe("Carregando…");
  });

  it("a view aberta que é refeita espera e falha como a primeira, e o botão não volta ao dado antigo", async () => {
    const fetch = servidor(() => pronta("A antiga"), () => espera(), () => erro(500), () => new Promise<Response>(() => {}));
    const { container, rerender } = abrir(fetch);
    await passar(0);
    rerender(<CanduraView url="/v?semanas=8" fetch={fetch} renderError={falha} />);
    expect(container.textContent).toContain("A antiga"); // enquanto a nova carrega
    await passar(0);
    expect(container.textContent).toContain(AVISO);
    expect(container.textContent).not.toContain("A antiga");
    await passar(5);
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(screen.getByRole("status").textContent).toBe("Carregando…");
    expect(container.textContent).not.toContain("A antiga");
  });

  it("a página oculta não repete; ao voltar, repete na hora se o tempo já passou, e o oculto não gasta o limite", async () => {
    const fetch = servidor(() => espera());
    abrir(fetch);
    await passar(0);
    visivel(false);
    await passar(WAIT_LIMIT_S * 2);
    expect(fetch).toHaveBeenCalledTimes(1);
    visivel(true);
    await passar(0);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("status").textContent).toContain(AVISO);
    await passar(5);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("esconder e mostrar a página não apressa a repetição", async () => {
    const fetch = servidor(() => espera());
    abrir(fetch);
    await passar(0);
    for (let vez = 0; vez < 5; vez++) (visivel(false), visivel(true));
    await passar(4.9);
    expect(fetch).toHaveBeenCalledTimes(1);
    await passar(0.1);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("esconder e mostrar com a tentativa no ar não abre outra", async () => {
    const fetch = servidor(() => espera(), () => new Promise<Response>(() => {}));
    abrir(fetch);
    await passar(5);
    expect(fetch).toHaveBeenCalledTimes(2);
    visivel(false);
    visivel(true);
    await passar(60);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("escondida com a tentativa no ar, a seguinte espera a página voltar", async () => {
    const fetch = servidor(() => new Promise<Response>((pronto) => setTimeout(() => pronto(espera()), 1_000)));
    abrir(fetch);
    visivel(false);
    await passar(60);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe("CanduraView com falha comum", () => {
  const falhas: [string, () => Response | Promise<Response>][] = [
    ["503 sem o cabeçalho", () => erro(503)],
    ["500", () => erro(500)],
    ["rede", () => Promise.reject(new TypeError("Failed to fetch"))],
  ];

  it.each(falhas)("%s: o botão, com o foco e o texto do erro, sem repetição", async (_, resposta) => {
    const fetch = servidor(resposta, () => pronta());
    const { container } = abrir(fetch);
    await passar(WAIT_LIMIT_S);
    expect(fetch).toHaveBeenCalledTimes(1);
    const botao = screen.getByRole("button", { name: "Tentar de novo" });
    expect(document.activeElement).toBe(botao);
    expect(document.getElementById(botao.getAttribute("aria-describedby")!)?.textContent).toBe(FALHA);
    expect(container.textContent).not.toContain(DETALHE);

    fireEvent.click(botao);
    await passar(0);
    expect(container.querySelector(".cd-surface")?.textContent).toContain("Painel aberto");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("sem o renderError, a mensagem do erro também vem com o botão", async () => {
    const fetch = servidor(() => erro(500), () => pronta());
    const { container } = render(<CanduraView url="/v" fetch={fetch} />);
    await passar(0);
    expect(screen.getByRole("alert").textContent).toContain("(500)");
    fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
    await passar(0);
    expect(container.textContent).toContain("Painel aberto");
  });
});

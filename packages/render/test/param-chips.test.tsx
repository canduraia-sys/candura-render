// O campo em botões da `ParamBar` (`display: "chips"`, `clears`), o link do item do `Timeline` e o sinal ao trocar o
// parâmetro com a tela aberta: a tela anterior esmaecida, "Atualizando…" e o foco de volta ao botão.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CanduraSurface, CanduraView } from "../src";
import { surface } from "./surface";

afterEach(cleanup);

const BLOCOS = ["Em curso", "Anterior"].map((label, value) => ({ label, value }));
const bloco = { name: "bloco", label: "Período", type: "integer", display: "chips", clears: ["inicio", "fim"], value: 0, options: BLOCOS };
const data = (name: string, label: string, value: string | null = null) => ({ name, label, type: "date", value });
const barra = (params: object[], extra = {}) => surface([{ id: "root", component: "ParamBar", params, ...extra }]);
const PERIODO = [bloco, data("inicio", "De"), data("fim", "Até")];
const COM_DATAS = [bloco, data("inicio", "De", "2026-10-01"), data("fim", "Até", "2026-10-31")];

const botao = (name: string) => screen.getByRole("button", { name });
const marcados = () => screen.getAllByRole("button", { pressed: true }).map((b) => b.textContent);
const digitar = (rotulo: string, value: string) => fireEvent.change(screen.getByLabelText(rotulo), { target: { value } });

function abrir(params: object[], extra = {}) {
  const pedidos: unknown[] = [];
  render(<CanduraSurface messages={barra(params, extra)} onParams={(p) => pedidos.push(p)} />);
  return pedidos;
}

describe("ParamBar em botões", () => {
  it("as opções num grupo com o nome do campo, a atual marcada, e a escolha pede o valor com o tipo dele", () => {
    const pedidos = abrir(PERIODO);
    const grupo = screen.getByRole("group", { name: "Período" });
    expect(within(grupo).getAllByRole("button").map((b) => b.textContent)).toEqual(["Em curso", "Anterior", "Outro período"]);
    expect(marcados()).toEqual(["Em curso"]);
    expect(screen.queryByLabelText("De")).toBeNull(); // as datas só no formulário
    fireEvent.click(botao("Anterior"));
    expect(pedidos).toEqual([{ bloco: 1, inicio: null, fim: null }]);
    expect(marcados()).toEqual(["Anterior"]);
  });

  it("com as datas valendo, só 'Outro período' fica marcado, e escolher um botão as limpa", () => {
    const pedidos = abrir(COM_DATAS);
    expect(marcados()).toEqual(["Outro período"]);
    fireEvent.click(botao("Em curso"));
    expect(pedidos).toEqual([{ bloco: 0, inicio: null, fim: null }]);
    expect(marcados()).toEqual(["Em curso"]);
  });

  it("o formulário parte das datas atuais e só vale ao ser aplicado, com as duas", () => {
    const pedidos = abrir(COM_DATAS);
    const outro = botao("Outro período");
    expect(outro.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(outro);
    expect(outro.getAttribute("aria-expanded")).toBe("true");
    expect(document.getElementById(outro.getAttribute("aria-controls")!)?.contains(screen.getByLabelText("De"))).toBe(true);
    expect(screen.getByLabelText<HTMLInputElement>("De").value).toBe("2026-10-01");
    digitar("De", "2026-09-01");
    digitar("Até", "");
    expect(pedidos).toEqual([]);
    expect(screen.getByLabelText<HTMLInputElement>("Até").validity.valid).toBe(false); // o navegador não o envia
    digitar("Até", "2026-09-30");
    fireEvent.click(botao("Aplicar"));
    expect(pedidos).toEqual([{ bloco: 0, inicio: "2026-09-01", fim: "2026-09-30" }]);
  });

  it("fechar o formulário, ou escolher outro campo, não manda o rascunho", () => {
    const tipo = { name: "tipo", label: "Tipo", type: "string", value: "a", options: ["a", "b"].map((v) => ({ label: v, value: v })) };
    const pedidos = abrir([...PERIODO, tipo]);
    fireEvent.click(botao("Outro período"));
    digitar("De", "2026-09-01");
    digitar("Tipo", "b");
    fireEvent.click(botao("Outro período"));
    expect(screen.queryByLabelText("De")).toBeNull();
    expect(pedidos).toEqual([{ bloco: 0, inicio: null, fim: null, tipo: "b" }]);
  });

  it("com o botão da barra, as escolhas esperam por ele, e o formulário não tem o dele", () => {
    const pedidos = abrir(PERIODO, { submit: "Ver" });
    fireEvent.click(botao("Anterior"));
    expect(pedidos).toEqual([]);
    fireEvent.click(botao("Outro período"));
    expect(screen.queryByRole("button", { name: "Aplicar" })).toBeNull();
    digitar("De", "2026-09-01");
    digitar("Até", "2026-09-30");
    fireEvent.click(botao("Ver"));
    expect(pedidos).toEqual([{ bloco: 1, inicio: "2026-09-01", fim: "2026-09-30" }]);
  });

  it("o que não é data sai como 'Outros valores'; sem opções, o campo comum; a barra desabilitada não escolhe", () => {
    abrir([{ ...bloco, clears: ["n"] }, { name: "n", label: "Nº", type: "integer", value: null }]);
    expect(botao("Outros valores")).toBeTruthy();
    cleanup();
    abrir([{ ...bloco, options: [] }]);
    expect(screen.getByLabelText("Período").tagName).toBe("INPUT");
    cleanup();
    const pedidos = abrir(PERIODO, { disabled: true });
    for (const b of screen.getAllByRole<HTMLButtonElement>("button")) (expect(b.disabled).toBe(true), fireEvent.click(b));
    expect(pedidos).toEqual([]);
  });

  it("na lista comum, escolher também limpa os citados", () => {
    const pedidos = abrir([{ ...bloco, display: "field" }, ...COM_DATAS.slice(1)]);
    expect(screen.getByLabelText<HTMLInputElement>("De").value).toBe("2026-10-01");
    digitar("Período", "1");
    expect(pedidos).toEqual([{ bloco: 1, inicio: null, fim: null }]);
  });
});

describe("o link do item do Timeline", () => {
  const item = (link: unknown) => ({ at: "2026-10-08", title: "Aula dada", description: "Às 14:00", bullets: ["Corrida"], link });
  const tempo = (links: unknown[]) => render(<CanduraSurface messages={surface([{ id: "root", component: "Timeline", items: links.map(item) }])} />);

  it("um link só, com a data, o título e o rótulo no nome; sem destino que abra, o item de sempre", () => {
    tempo([{ label: "Ficha", href: "/p/1" }, null, { label: "Ficha", href: "javascript:alert(1)" }, { label: "Ficha", href: "https://fora.example/x" }]);
    const links = screen.getAllByRole<HTMLAnchorElement>("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/p/1"]);
    expect(screen.getByRole("link", { name: "08/10/2026 Aula dada Ficha" })).toBe(links[0]);
    const [com, ...sem] = [...document.querySelectorAll(".cd-timeline-item")];
    expect(com!.textContent).toContain("Às 14:00");
    expect(com!.textContent).toContain("Corrida");
    for (const outro of sem) {
      expect(outro.hasAttribute("data-link")).toBe(false);
      expect(outro.textContent).toBe("08/10/2026Aula dadaÀs 14:00Corrida");
    }
  });
});

describe("trocar o parâmetro com a tela aberta", () => {
  const resposta = (params: object[]) => new Response(JSON.stringify({ protocol: "v0.9.1", surfaceId: "s", state: "ready", messages: barra(params) }));

  it("a tela anterior fica, ocupada, com o aviso; a nova chega com o foco no botão escolhido", async () => {
    let chegar: (r: Response) => void = () => {};
    const fetch = vi.fn((_: unknown) => (fetch.mock.calls.length === 1 ? Promise.resolve(resposta(COM_DATAS)) : new Promise<Response>((r) => (chegar = r))));
    const { container } = render(<CanduraView url="/v?inicio=2026-10-01&fim=2026-10-31" fetch={fetch as typeof globalThis.fetch} />);
    const tela = () => container.querySelector(".cd-surface")!;
    await act(async () => {});
    expect(screen.getByRole("status").textContent).toBe("");
    expect(tela().hasAttribute("aria-busy")).toBe(false);

    const antes = botao("Anterior");
    antes.focus();
    fireEvent.click(antes);
    expect(fetch.mock.calls[1]![0]).toBe("/v?bloco=1");
    expect(screen.getByRole("status").textContent).toBe("Atualizando…");
    expect(tela().getAttribute("aria-busy")).toBe("true");
    expect(botao("Anterior")).toBe(antes);

    await act(async () => chegar(resposta([{ ...bloco, value: 1 }, ...PERIODO.slice(1)])));
    expect(screen.getByRole("status").textContent).toBe("Tela atualizada.");
    expect(screen.getByText("Tela atualizada.").className).toBe("cd-visually-hidden");
    expect(tela().hasAttribute("aria-busy")).toBe(false);
    expect(botao("Anterior")).not.toBe(antes); // a surface nova monta outra barra
    expect(document.activeElement).toBe(botao("Anterior"));
  });

  it("os dados ainda em preparo (503) na troca: a tela anterior fica esmaecida até a nova, com o foco de volta", async () => {
    vi.useFakeTimers();
    try {
      const espera = () => new Response("{}", { status: 503, headers: { "retry-after": "5" } });
      const respostas = [() => resposta(PERIODO), espera, espera, () => resposta(PERIODO)];
      const fetch = vi.fn(async () => respostas.shift()!());
      const { container } = render(<CanduraView url="/v" fetch={fetch as typeof globalThis.fetch} />);
      await act(() => vi.advanceTimersByTimeAsync(0));
      botao("Anterior").focus();
      fireEvent.click(botao("Anterior"));
      for (const segundos of [0, 5]) {
        await act(() => vi.advanceTimersByTimeAsync(segundos * 1000));
        expect(screen.getByRole("status").textContent).toBe("Atualizando…");
        expect(container.querySelector(".cd-surface")!.getAttribute("aria-busy")).toBe("true");
        expect(document.activeElement).toBe(botao("Anterior"));
      }
      const antes = botao("Anterior");
      await act(() => vi.advanceTimersByTimeAsync(5000));
      expect(fetch).toHaveBeenCalledTimes(4);
      expect(screen.getByRole("status").textContent).toBe("Tela atualizada.");
      expect(container.querySelector(".cd-surface")!.hasAttribute("aria-busy")).toBe(false);
      expect(botao("Anterior")).not.toBe(antes);
      expect(document.activeElement).toBe(botao("Anterior"));
    } finally {
      vi.useRealTimers();
    }
  });

  it("duas trocas rápidas: só a última vale, mesmo que a resposta da primeira chegue depois", async () => {
    const com = (value: number) => resposta([{ ...bloco, value }, ...PERIODO.slice(1)]);
    const chegadas: ((r: Response) => void)[] = [];
    const fetch = vi.fn((_: unknown) => (fetch.mock.calls.length === 1 ? Promise.resolve(com(0)) : new Promise<Response>((r) => chegadas.push(r))));
    const queries: string[] = [];
    render(<CanduraView url="/v" fetch={fetch as typeof globalThis.fetch} onQuery={(q) => queries.push(q)} />);
    await act(async () => {});
    fireEvent.click(botao("Anterior"));
    fireEvent.click(botao("Em curso"));
    await act(async () => chegadas[0]!(com(1))); // a cancelada, com a outra ainda no ar
    expect(screen.getByRole("status").textContent).toBe("Atualizando…");
    expect(marcados()).toEqual(["Em curso"]);
    await act(async () => chegadas[1]!(com(0)));
    expect(screen.getByRole("status").textContent).toBe("Tela atualizada.");
    expect(marcados()).toEqual(["Em curso"]);
    expect(queries).toEqual(["", "?bloco=0"]);
  });

  it("a query só é avisada quando a tela dela chega: com o valor escolhido, sem os limpos, e nunca a recusada", async () => {
    const recusa = () => new Response("{}", { status: 400 });
    const respostas = [() => resposta(COM_DATAS), recusa, () => resposta(PERIODO)];
    const fetch = vi.fn(async () => respostas.shift()!());
    const queries: string[] = [];
    const { container } = render(
      <CanduraView url="/v?uri=view&paciente=p1&inicio=2026-10-01&fim=2026-10-31" fetch={fetch as typeof globalThis.fetch} onQuery={(q) => queries.push(q)} />,
    );
    await act(async () => {});
    const primeira = "?uri=view&paciente=p1&inicio=2026-10-01&fim=2026-10-31";
    expect(queries).toEqual([primeira]);
    await act(async () => void fireEvent.click(botao("Anterior")));
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(container.querySelector(".cd-surface")!.hasAttribute("aria-busy")).toBe(false); // a recusa não é espera
    expect(screen.getByRole("status").textContent).toBe("");
    expect(queries).toEqual([primeira]);
    await act(async () => void fireEvent.click(botao("Em curso")));
    expect(queries).toEqual([primeira, "?uri=view&paciente=p1&bloco=0"]);
  });

  it("aplicadas as datas, o foco volta ao botão que abre o formulário; quem já foi para outro lugar não é puxado", async () => {
    const fetch = vi.fn(async (_: unknown) => resposta(fetch.mock.calls.length === 1 ? PERIODO : COM_DATAS));
    render(<><button>fora</button><CanduraView url="/v" fetch={fetch as typeof globalThis.fetch} /></>);
    await act(async () => {});
    fireEvent.click(botao("Outro período"));
    digitar("De", "2026-10-01");
    digitar("Até", "2026-10-31");
    botao("Aplicar").focus();
    await act(async () => void fireEvent.click(botao("Aplicar")));
    expect(fetch.mock.calls[1]![0]).toBe("/v?bloco=0&inicio=2026-10-01&fim=2026-10-31");
    expect(document.activeElement).toBe(botao("Outro período"));

    fireEvent.click(botao("Anterior"));
    botao("fora").focus();
    await act(async () => {});
    expect(document.activeElement).toBe(botao("fora"));
  });
});

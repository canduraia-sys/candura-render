// A `Table` com `role` nas colunas: lista no contêiner estreito, tabela no largo, uma forma só no DOM; o item com destino
// tem um link só. Sem `role`, a tabela de sempre em toda largura.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CanduraSurface } from "../src";
import { surface } from "./surface";

let largura = 0;
let medidores: { medir: () => void; alvo?: Element; ligado: boolean }[] = [];

beforeEach(() => {
  medidores = [];
  vi.stubGlobal("ResizeObserver", class {
    medidor: (typeof medidores)[number];
    constructor(medir: () => void) {
      medidores.push((this.medidor = { medir, ligado: false }));
    }
    observe(alvo: Element) {
      Object.assign(this.medidor, { alvo, ligado: true });
    }
    unobserve() {}
    disconnect() {
      this.medidor.ligado = false;
    }
  });
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({ width: largura }) as DOMRect);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const COLUNAS = [
  { key: "dia", label: "Dia", format: "date", role: "leading" },
  { key: "nome", label: "Nome", role: "title" },
  { key: "tipo", label: "Tipo", role: "detail" },
  { key: "ref", label: "Referência", role: "detail" },
  { key: "estado", label: "Estado", format: "badge", role: "badge" },
  { key: "nota", label: "Nota", role: "quote" },
  { key: "horas", label: "Horas", format: "number" },
  { key: "abrir", label: "", format: "link", role: "action" },
];
const LINHAS = [
  { dia: "2026-10-08", nome: "Bruno", tipo: "Sessão", ref: "outubro", estado: { text: "A revisar", tone: "warning" }, nota: "Senti o ombro.", horas: 1.5, abrir: { label: "Abrir ficha", href: "/p/b" } },
  { dia: "2026-10-07", nome: "Carla", tipo: "Sessão", ref: null, estado: null, nota: null, horas: null, abrir: null },
];
type Coluna = Record<string, unknown>;

async function desenhar(px: number, columns: Coluna[] = COLUNAS, rows: unknown = LINHAS, extra: Record<string, unknown> = {}) {
  largura = px;
  const { container } = render(
    <CanduraSurface messages={surface([{ id: "root", component: "Table", rows: { path: "/linhas" }, columns, ...extra }], { linhas: rows })} />,
  );
  await waitFor(() => expect(container.textContent).not.toBe("[Loading root...]"));
  return container;
}
const sem = (...papeis: string[]) => COLUNAS.filter((coluna) => !papeis.includes(coluna.role ?? ""));

describe("a forma pela largura do contêiner", () => {
  it.each([
    [390, true],
    [639, true],
    [640, false],
    [1100, false],
  ])("%s px: lista %s, e nunca as duas", async (px, lista) => {
    const container = await desenhar(px);
    expect(container.querySelectorAll("table")).toHaveLength(lista ? 0 : 1);
    expect(screen.queryAllByRole("list")).toHaveLength(lista ? 1 : 0);
  });

  it("acompanha a mudança da largura, e a medida sem layout não troca a forma", async () => {
    const container = await desenhar(390);
    const medir = (px: number) => act(() => ((largura = px), medidores.filter((m) => m.ligado).forEach((m) => m.medir())));
    medir(900);
    expect(container.querySelector("table")).not.toBeNull();
    medir(0); // a aba escondida
    expect(container.querySelector("table")).not.toBeNull();
    medir(400);
    expect(container.querySelector("table")).toBeNull();
    medir(0);
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("deixa de medir ao sair da tela", async () => {
    await desenhar(390);
    expect(medidores.some((m) => m.ligado)).toBe(true);
    cleanup();
    expect(medidores.some((m) => m.ligado)).toBe(false);
  });

  it("sem role, é a tabela de sempre, sem medir", async () => {
    const container = await desenhar(390, COLUNAS.map(({ role: _role, ...coluna }) => coluna));
    expect(container.querySelector(".cd-card.cd-table-wrap > table")).not.toBeNull();
    expect(container.querySelector(".cd-adaptive, [data-role]")).toBeNull();
    expect(medidores).toHaveLength(0);
  });
});

describe("o item da lista", () => {
  const itens = () => screen.getAllByRole("listitem");

  it("cada papel no lugar dele", async () => {
    await desenhar(390);
    const [bruno] = itens();
    const parte = (classe: string) => bruno!.querySelector(`.cd-item-${classe}`)?.textContent;
    expect(parte("leading")).toBe("08/10/2026");
    expect(parte("title")).toBe("Bruno Abrir ficha");
    expect(parte("detail")).toBe("Sessão · outubro");
    expect(parte("quote")).toBe("Senti o ombro.");
    expect(parte("fields")).toBe("Horas1,5"); // sem papel: rótulo e valor
    expect(bruno!.querySelector(".cd-badge")!.getAttribute("data-tone")).toBe("warning");
  });

  it("o vazio não ocupa lugar, e o campo com rótulo mostra o traço", async () => {
    await desenhar(390);
    const carla = itens()[1]!;
    expect(carla.querySelector(".cd-badge, .cd-item-quote, .cd-item-action")).toBeNull();
    expect(carla.querySelector(".cd-item-detail")!.textContent).toBe("Sessão");
    expect(carla.querySelector(".cd-item-fields")!.textContent).toBe("Horas—");
  });

  it("com destino, o item tem um link só, e o nome junta o título ao rótulo", async () => {
    await desenhar(390);
    const links = within(itens()[0]!).getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Bruno Abrir ficha" })).toBe(links[0]);
    expect(links[0]!.getAttribute("href")).toBe("/p/b");
    expect(itens()[0]!.getAttribute("data-link")).toBe("true");
  });

  it("sem destino, o item não parece clicável", async () => {
    await desenhar(390);
    const carla = itens()[1]!;
    expect(within(carla).queryByRole("link")).toBeNull();
    expect(carla.hasAttribute("data-link")).toBe(false);
    expect(carla.querySelector("svg")).toBeNull();
  });

  it("o destino de origem não permitida não abre, e o rótulo fica", async () => {
    await desenhar(390, COLUNAS, [{ ...LINHAS[0], abrir: { label: "Abrir fora", href: "https://evil.example" } }]);
    expect(screen.queryByRole("link")).toBeNull();
    expect(itens()[0]!.querySelector("svg")).toBeNull();
    expect(itens()[0]!.querySelector(".cd-item-action")!.textContent).toBe("Abrir fora");
  });

  it("o rótulo da ação aparece quando não há etiqueta; com ela, só a seta", async () => {
    await desenhar(390, sem("badge"));
    expect(itens()[0]!.querySelector(".cd-item-action")!.textContent).toBe("Abrir ficha");
    cleanup();
    await desenhar(390);
    expect(itens()[0]!.querySelector(".cd-item-action")!.textContent).toBe("");
    expect(itens()[0]!.querySelector(".cd-item-action")!.getAttribute("aria-hidden")).toBe("true");
  });

  it.each([
    ["sem coluna de título", sem("title"), LINHAS[0]],
    ["com o título vazio", COLUNAS, { ...LINHAS[0], nome: null }],
  ])("%s, o link é o rótulo, escrito", async (_caso, colunas, linha) => {
    await desenhar(390, colunas as Coluna[], [linha]);
    expect(within(itens()[0]!).getAllByRole("link")).toEqual([screen.getByRole("link", { name: "Abrir ficha" })]);
    expect(itens()[0]!.querySelector("a")!.textContent).toBe("Abrir ficha");
  });

  it("o link de outra coluna vira texto no item tocável, e continua link no que não é", async () => {
    const colunas = [...COLUNAS, { key: "pdf", label: "PDF", format: "link" }];
    const pdf = { label: "Baixar", href: "/p/pdf" };
    await desenhar(390, colunas, LINHAS.map((linha) => ({ ...linha, pdf })));
    expect(within(itens()[0]!).getAllByRole("link")).toHaveLength(1);
    expect(itens()[0]!.querySelector(".cd-item-fields")!.textContent).toContain("Baixar");
    expect(within(itens()[1]!).getByRole("link", { name: "Baixar" }).getAttribute("href")).toBe("/p/pdf");
  });

  it("o papel que este app não conhece sai como rótulo e valor", async () => {
    await desenhar(390, [{ key: "nome", label: "Nome", role: "title" }, { key: "tipo", label: "Tipo", role: "avatar" }]);
    expect(itens()[0]!.querySelector(".cd-item-fields")!.textContent).toBe("TipoSessão");
  });

  it("a data que não é data sai como veio", async () => {
    await desenhar(390, COLUNAS, [{ ...LINHAS[0], dia: "hoje" }]);
    expect(itens()[0]!.querySelector(".cd-item-leading")!.textContent).toBe("hoje");
  });
});

describe("a ordenação e a paginação na lista", () => {
  const linhas = [5, 3, 1, 4, 2].map((n) => ({ nome: `Item ${n}`, horas: n }));
  const colunas = [{ key: "nome", label: "Nome", role: "title" }, { key: "horas", label: "Horas", format: "number" }];
  const nomes = () => screen.getAllByRole("listitem").map((item) => item.querySelector(".cd-item-title")!.textContent);

  it("ordena e pagina como a tabela, e a página sobrevive à troca de forma", async () => {
    const container = await desenhar(390, colunas, linhas, { pageSize: 2, sort: { key: "horas" } });
    expect(nomes()).toEqual(["Item 1", "Item 2"]);
    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    expect(nomes()).toEqual(["Item 3", "Item 4"]);
    act(() => ((largura = 900), medidores.filter((m) => m.ligado).forEach((m) => m.medir())));
    expect([...container.querySelectorAll("tbody tr")].map((tr) => tr.firstElementChild!.textContent)).toEqual(["Item 3", "Item 4"]);
    expect(screen.getAllByRole("navigation")).toHaveLength(1);
  });

  it("vazia, mostra o emptyText", async () => {
    const container = await desenhar(390, COLUNAS, [], { emptyText: "Nada esperando." });
    expect(container.textContent).toBe("Nada esperando.");
  });
});

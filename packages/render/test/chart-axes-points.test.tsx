// Os pontos, o eixo e a legenda do Chart de linha e de área. O traço liga dois pontos: o que está sozinho (a versão do
// sinal que durou uma sessão) não apareceria. Na série curta, todos têm a marca; na longa, só o sozinho. O
// ResponsiveContainer não mede no jsdom: tamanho fixo.
import { cloneElement, type ReactElement } from "react";
import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CANDURA_V1, CanduraSurface } from "../src";
import { MAX_DOTTED_ROWS } from "../src/components/Chart";
import { seriesColor } from "../src/tones";

vi.mock("recharts", async (original) => ({
  ...(await original<typeof import("recharts")>()),
  ResponsiveContainer: ({ children }: { children: ReactElement }) => cloneElement(children, { width: 600, height: 300 } as object),
}));

type Valor = number | null | undefined;
const LONGA = MAX_DOTTED_ROWS + 1;

async function desenhar(series: Record<string, Valor[]>, props: Record<string, unknown> = {}) {
  const dias = Math.max(...Object.values(series).map((valores) => valores.length));
  const rows = Array.from({ length: dias }, (_, i) => ({ dia: `d${i}`, ...Object.fromEntries(Object.entries(series).map(([k, v]) => [k, v[i]])) }));
  const chart = { id: "root", component: "Chart", variant: "line", x: "dia", y: Object.keys(series), rows, ...props };
  const { container } = render(
    <CanduraSurface
      messages={[
        { version: "v0.9.1", createSurface: { surfaceId: "s", catalogId: CANDURA_V1 } },
        { version: "v0.9.1", updateComponents: { surfaceId: "s", components: [chart] } },
      ]}
    />,
  );
  await waitFor(() => expect(container.querySelector(".recharts-yAxis .recharts-cartesian-axis-tick-value, .recharts-yAxis-tick-labels text")).not.toBeNull());
  return container;
}

/** Quantos pontos têm a marca em cada série, pela cor do contorno. */
async function marcados(series: Record<string, Valor[]>, props: Record<string, unknown> = {}): Promise<Record<string, number>> {
  const circulos = [...(await desenhar(series, props)).querySelectorAll("circle")].filter((c) => c.getAttribute("cy") !== null);
  return Object.fromEntries(Object.keys(series).map((chave, i) => [chave, circulos.filter((c) => c.getAttribute("stroke") === seriesColor(i)).length]));
}

/** Os rótulos do eixo dos valores. */
const eixo = (container: HTMLElement) =>
  [...container.querySelectorAll(".recharts-yAxis-tick-labels text, .recharts-yAxis .recharts-cartesian-axis-tick text")].map((t) => t.textContent);

/** A série com `valores` no começo e nulos até passar do limite dos pontos marcados. */
const longa = (...valores: Valor[]): Valor[] => [...valores, ...Array<Valor>(LONGA - valores.length).fill(null)];

afterEach(cleanup);

describe.each(["line", "area"])("Chart %s: os pontos", (variant) => {
  it("na série curta, todos os que têm valor, também o sozinho e o único", async () => {
    expect(await marcados({ v1: [3, 4, null, null], v2: [null, null, 5, null] }, { variant })).toEqual({ v1: 2, v2: 1 });
    cleanup();
    expect(await marcados({ v1: [0] }, { variant })).toEqual({ v1: 1 });
    cleanup();
    expect(await marcados({ v1: Array<Valor>(MAX_DOTTED_ROWS).fill(2) }, { variant })).toEqual({ v1: MAX_DOTTED_ROWS });
  });

  it("na longa, só o que o traço não liga a nenhum outro", async () => {
    const series = { v1: longa(3, 4, 5), v2: longa(null, 0, null, 2, undefined, 7, 8) };
    expect(await marcados(series, { variant })).toEqual({ v1: 0, v2: 2 });
  });

  it("na longa com connectNulls, o traço atravessa os nulos: só o ponto único da série", async () => {
    expect(await marcados({ v1: longa(3, null, 4), v2: longa(null, 5) }, { variant, connectNulls: true })).toEqual({ v1: 0, v2: 1 });
  });
});

describe("Chart: o eixo e a legenda", () => {
  it("só com inteiros, o eixo não mostra fração; com um valor fracionado, mostra", async () => {
    expect(eixo(await desenhar({ v1: [1, 2, null] }, { variant: "area" }))).toEqual(["0", "1", "2"]);
    cleanup();
    expect(eixo(await desenhar({ v1: [1, 2], v2: [2, 1] }, { variant: "bar", stacked: true }))).toEqual(["0", "1", "2", "3"]);
    cleanup();
    expect(eixo(await desenhar({ v1: [4, 5] }, { variant: "line" }))).toEqual(["4", "5"]);
    cleanup();
    expect(eixo(await desenhar({ v1: [0, 0] }, { variant: "area" }))).toEqual(["0", "1"]);
    cleanup();
    expect(eixo(await desenhar({ v1: [0.5, 2] }, { variant: "area" })).join()).toContain(",5");
  });

  it("a legenda da série única que repete o título não sai; a que diz outra coisa, ou tem duas séries, sai", async () => {
    const legenda = async (y: object[], title: string) => {
      const { textContent } = (await desenhar({ v1: [1, 2], v2: [2, 3] }, { y, title, legend: true })).querySelector(".recharts-legend-wrapper") ?? {};
      cleanup();
      return textContent;
    };
    const v1 = { key: "v1", label: "Pedidos" };
    expect(await legenda([v1], "Pedidos")).toBeUndefined();
    expect(await legenda([v1], "Da semana")).toBe("Pedidos");
    expect(await legenda([v1, { key: "v2", label: "versão 2" }], "Pedidos")).toBe("Pedidosversão 2");
  });
});

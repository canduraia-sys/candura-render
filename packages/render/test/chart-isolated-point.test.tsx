// O ponto sem vizinho na série do Chart de linha: o traço liga dois pontos, e o que está sozinho (a versão do sinal que
// durou uma sessão) não aparecia. Os demais continuam sem marca. O ResponsiveContainer não mede no jsdom: tamanho fixo.
import { cloneElement, type ReactElement } from "react";
import { render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CANDURA_V1, CanduraSurface } from "../src";
import { seriesColor } from "../src/tones";

vi.mock("recharts", async (original) => ({
  ...(await original<typeof import("recharts")>()),
  ResponsiveContainer: ({ children }: { children: ReactElement }) => cloneElement(children, { width: 600, height: 300 } as object),
}));

type Valor = number | null | undefined;

/** Os pontos marcados em cada série, pelas posições no eixo (0 é o primeiro dia). */
async function marcados(series: Record<string, Valor[]>, props: Record<string, unknown> = {}): Promise<Record<string, number[]>> {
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
  await waitFor(() => expect(container.querySelectorAll(".recharts-cartesian-axis-tick-value").length).toBeGreaterThan(dias));
  const eixo = [...container.querySelectorAll(".recharts-xAxis-tick-labels text, .recharts-xAxis .recharts-cartesian-axis-tick text")];
  const x = eixo.map((texto) => Number(texto.getAttribute("x")));
  const pontos = [...container.querySelectorAll("circle")]; // o Recharts os desenha fora do grupo da linha: a cor diz a série
  return Object.fromEntries(
    Object.keys(series).map((chave, i) => [
      chave,
      pontos
        .filter((ponto) => ponto.getAttribute("stroke") === seriesColor(i))
        .map((ponto) => x.findIndex((v) => Math.abs(v - Number(ponto.getAttribute("cx"))) < 1)),
    ]),
  );
}

describe("Chart de linha: o ponto isolado", () => {
  it("o ponto entre dois nulos é desenhado, e os do traço não", async () => {
    expect(await marcados({ v1: [3, 4, null, null, null], v2: [null, null, 5, null, 2], v3: [1, null, 2, 3, null] })).toEqual({
      v1: [],
      v2: [2, 4], // o do meio, entre dois nulos, e o do fim, sem ninguém depois
      v3: [0],
    });
  });

  it("a chave ausente vale como o nulo, e o zero é um ponto", async () => {
    expect(await marcados({ v1: [undefined, 0, undefined], v2: [1, 0, 2] })).toEqual({ v1: [1], v2: [] });
  });

  it("com connectNulls, o traço atravessa os nulos: só o ponto único da série é marcado", async () => {
    expect(await marcados({ v1: [3, null, 4], v2: [null, 5, null] }, { connectNulls: true })).toEqual({ v1: [], v2: [1] });
  });

  it("a linha de um dia só continua com o ponto", async () => {
    expect(await marcados({ v1: [3] })).toEqual({ v1: [0] });
  });

  it("a área não muda", async () => {
    await marcados({ v1: [null, 5, null] }, { variant: "area" });
    expect(document.querySelector(".recharts-area")).not.toBeNull();
    expect(document.querySelector("circle")).toBeNull();
  });
});

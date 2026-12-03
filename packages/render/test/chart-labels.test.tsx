// PC-17: o Chart passa o `seriesLabels` resolvido do modelo ao `seriesOf`, e a legenda mostra o rótulo (não a chave).
// O ResponsiveContainer do Recharts não mede no jsdom: aqui ganha um tamanho fixo.
import { cloneElement, type ReactElement } from "react";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CanduraSurface } from "../src";

vi.mock("recharts", async (original) => ({
  ...(await original<typeof import("recharts")>()),
  ResponsiveContainer: ({ children }: { children: ReactElement }) => cloneElement(children, { width: 600, height: 300 } as object),
}));

const EXAMPLE = resolve(dirname(fileURLToPath(import.meta.url)), "../../../catalog/candura/v1/examples/Chart.json");

describe("Chart: seriesLabels", () => {
  it("a legenda usa o mapa do modelo, e a chave sem ele", async () => {
    const mensagens = JSON.parse(readFileSync(EXAMPLE, "utf-8")) as Record<string, unknown>[];
    const { container } = render(<CanduraSurface messages={mensagens} />);
    await waitFor(() => expect(container.textContent).toContain("Pedidos (v1)"));
    expect(container.textContent).toContain("Pedidos (v2)");
    expect(container.textContent).not.toContain("pedido:v1");

    const sem = mensagens.map((m) => structuredClone(m)) as { updateDataModel?: { value: Record<string, unknown> } }[];
    delete sem.find((m) => m.updateDataModel)!.updateDataModel!.value.rotulos;
    const outro = render(<CanduraSurface messages={sem} />);
    await waitFor(() => expect(outro.container.textContent).toContain("pedido:v1"));
  });
});

// 3A.4e: o nome do produto no cabeçalho do app ("Candura <produto>"): o padrão `µSaaS`, e o que o app passa do
// `VITE_CANDURA_PRODUCT` (o `apps/app` não tem vitest; o `product || undefined` do app é este contrato).
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CanduraAppHeader } from "../src";

describe("CanduraAppHeader: product", () => {
  it("sem o produto, mostra µSaaS", () => {
    const { container } = render(<CanduraAppHeader product={undefined} />);
    expect(container.querySelector(".cd-app-title")?.textContent).toBe("Candura µSaaS");
  });

  it("com o produto do build, mostra o nome", () => {
    const { container } = render(<CanduraAppHeader product="Neurodiv" />);
    expect(container.querySelector(".cd-app-title")?.textContent).toBe("Candura Neurodiv");
    expect(container.querySelector(".cd-app-product")?.textContent).toBe("Neurodiv");
  });
});

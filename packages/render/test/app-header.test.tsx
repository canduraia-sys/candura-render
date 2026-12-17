// 3A.4e: o nome do produto no cabeçalho do app ("Candura <produto>"): o padrão `µSaaS`, e o que o app passa do
// `VITE_CANDURA_PRODUCT` (o `apps/app` não tem vitest; o `product || undefined` do app é este contrato). H12: com o logo do
// build (`VITE_CANDURA_LOGO`), o cabeçalho é o do produto.
import { render, screen } from "@testing-library/react";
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
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("header")!.className).toBe("cd-app-header"); // sem o logo, o cabeçalho de sempre
  });
});

describe("CanduraAppHeader: logo", () => {
  it("com logo e produto, mostra os dois, num link só para o início", () => {
    const { container } = render(<CanduraAppHeader product="Acme" logo="/app/assets/logo-1.png" homeHref="/app/" />);
    const marca = screen.getByRole("link", { name: "Acme, início" });
    expect(marca.getAttribute("href")).toBe("/app/");
    expect(marca.textContent).toBe("Acme");
    expect(container.querySelector("img")!.getAttribute("src")).toBe("/app/assets/logo-1.png");
    expect(container.querySelector("img")!.getAttribute("alt")).toBe(""); // o nome já está escrito ao lado
    expect(container.textContent).toBe("Acme"); // nada do SDK
    expect(container.querySelector("svg")).toBeNull();
  });

  it("só com o logo, o nome é Candura", () => {
    render(<CanduraAppHeader logo="/app/assets/logo-1.png" />);
    expect(screen.getByRole("link", { name: "Candura, início" }).textContent).toBe("Candura");
  });
});

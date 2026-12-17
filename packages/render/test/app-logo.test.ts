// O logo do cabeçalho pelo build (`apps/app/logo.ts`): o arquivo do `VITE_CANDURA_LOGO` sai em `assets/`, com hash e nunca
// como `data:` (a CSP o recusaria); sem a variável, não há logo; o engano para o build. O teste mora aqui porque o app não
// tem executor de testes próprio.
// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, type Rollup } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { canduraLogo, logoFile } from "../../../apps/app/logo";

let pasta = "";
let logo = "";
beforeAll(() => {
  pasta = mkdtempSync(join(tmpdir(), "candura-logo-"));
  logo = join(pasta, "marca com espaço.png");
  writeFileSync(logo, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));
  writeFileSync(join(pasta, "entrada.js"), 'import logo from "virtual:candura-logo"; globalThis.logo = logo;');
});
afterAll(() => rmSync(pasta, { recursive: true, force: true }));

async function construir(valor: string | undefined) {
  const saida = (await build({
    root: pasta, base: "/app/", configFile: false, logLevel: "silent", plugins: [canduraLogo(valor)],
    build: { write: false, assetsInlineLimit: 0, rollupOptions: { input: join(pasta, "entrada.js") } },
  })) as Rollup.RollupOutput;
  const codigo = saida.output.flatMap((item) => (item.type === "chunk" ? [item.code] : [])).join("\n");
  return { codigo, imagens: saida.output.filter((item) => item.type === "asset").map((item) => item.fileName) };
}

describe("VITE_CANDURA_LOGO", () => {
  it("o arquivo entra em assets/, e o app recebe a URL sob a base", async () => {
    const { codigo, imagens } = await construir(logo);
    expect(imagens).toEqual([expect.stringMatching(/^assets\/.+-[\w-]{8}\.png$/)]);
    expect(codigo).toContain("/app/assets/");
    expect(codigo).not.toContain("data:");
    expect(codigo).not.toContain(pasta); // o caminho da máquina do build não vai ao navegador
  });

  it("sem a variável, não há logo nem arquivo", async () => {
    for (const valor of [undefined, ""]) {
      const { codigo, imagens } = await construir(valor);
      expect(imagens).toEqual([]);
      expect(codigo).not.toContain("/assets/");
    }
  });

  it("o engano para o build, com a razão", () => {
    expect(() => logoFile("logo.png")).toThrow("caminho absoluto");
    expect(() => logoFile(join(pasta, "ausente.png"))).toThrow("não existe");
    expect(() => logoFile(join(pasta, "entrada.js"))).toThrow("formato não aceito");
    expect(logoFile(logo)).toBe(logo);
  });
});

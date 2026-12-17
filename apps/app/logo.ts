/**
 * O logo do cabeçalho vem do build, como o nome do produto: `VITE_CANDURA_LOGO` é o caminho absoluto de um arquivo de
 * imagem. O arquivo entra em `assets/` com hash no nome e é servido da própria origem (a CSP é `default-src 'self'`); o app
 * o importa de `virtual:candura-logo`, que sem a variável exporta `undefined`.
 */
import { existsSync } from "node:fs";
import { dirname, extname, isAbsolute } from "node:path";
import { searchForWorkspaceRoot, type Plugin } from "vite";

const VIRTUAL = "virtual:candura-logo";
const RESOLVED = `\0${VIRTUAL}`;
const FORMATS = [".png", ".svg", ".webp", ".jpg", ".jpeg"];

/** O caminho conferido, ou `undefined` sem a variável. O engano para o build: o app sairia sem o logo, em silêncio. */
export function logoFile(value: string | undefined): string | undefined {
  if (!value) return undefined;
  if (!isAbsolute(value)) throw new Error(`VITE_CANDURA_LOGO: use o caminho absoluto do arquivo (veio "${value}").`);
  if (!FORMATS.includes(extname(value).toLowerCase())) throw new Error(`VITE_CANDURA_LOGO: formato não aceito ("${value}"); use ${FORMATS.join(", ")}.`);
  if (!existsSync(value)) throw new Error(`VITE_CANDURA_LOGO: o arquivo não existe ("${value}").`);
  return value;
}

export function canduraLogo(value: string | undefined): Plugin {
  const file = logoFile(value);
  return {
    name: "candura-logo",
    // Em desenvolvimento, o Vite só serve arquivo de fora do repositório com a pasta dele liberada.
    config: () => (file ? { server: { fs: { allow: [searchForWorkspaceRoot(process.cwd()), dirname(file)] } } } : undefined),
    resolveId: (id) => (id === VIRTUAL ? RESOLVED : undefined),
    load: (id) => {
      if (id !== RESOLVED) return undefined;
      return file ? `export { default } from ${JSON.stringify(`${file}?url`)};` : "export default undefined;";
    },
  };
}

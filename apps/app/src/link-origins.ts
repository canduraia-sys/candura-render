/**
 * As origens de fora a que os links das telas podem levar: `VITE_CANDURA_LINK_ORIGINS`, lido no build, com uma ou mais
 * separadas por vírgula (`https://t.me`). Vazio: só a própria origem. O `vite.config.ts` chama esta função, e o engano para
 * o build: com ele, o link sairia apagado, em silêncio.
 */
export function linkOrigins(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      const url = URL.canParse(item) ? new URL(item) : undefined;
      if (url?.protocol !== "https:" || url.origin !== item) {
        throw new Error(`VITE_CANDURA_LINK_ORIGINS: use origens https, sem caminho (veio "${item}").`);
      }
      return item;
    });
}

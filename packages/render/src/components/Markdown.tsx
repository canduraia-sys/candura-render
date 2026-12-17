import MarkdownIt from "markdown-it";
import { createComponentImplementation } from "@a2ui/react/v0_9";
import { safeHref, useRenderOptions } from "../context";
import { MarkdownApi } from "./api";

const ALIGN = /^text-align:(left|center|right)$/;
const level = ({ tag }: { tag: string }): number => Number(tag.slice(1));

/**
 * Markdown **sanitizado**: HTML cru desligado (escapado), imagens fora, links só para origens permitidas. Nenhum
 * atributo `style`: o alinhamento das colunas de tabela (o markdown-it escreve `style="text-align:…"` em `th`/`td`) vira
 * a classe `cd-align-left|center|right`, porque a CSP do serviço (`default-src 'self'`) recusa o estilo inline. O maior
 * título do texto vira `h3`, e os outros descem junto: o `h1` é da página, e o `h2`, do cartão.
 */
export function renderMarkdown(source: string, allowedOrigins: readonly string[]): string {
  const md = new MarkdownIt({ html: false, linkify: false, typographer: false });
  md.disable(["image"]);
  md.validateLink = (url: string) => safeHref(url, allowedOrigins) !== undefined;
  for (const rule of ["th_open", "td_open"] as const) {
    md.renderer.rules[rule] = (tokens, idx, options, _env, self) => {
      const token = tokens[idx]!;
      const align = ALIGN.exec(token.attrGet("style") ?? "")?.[1];
      token.attrs = (token.attrs ?? []).filter(([name]) => name !== "style");
      if (align) token.attrJoin("class", `cd-align-${align}`);
      return self.renderToken(tokens, idx, options);
    };
  }
  const tokens = md.parse(source, {});
  const headings = tokens.filter(({ type }) => type === "heading_open" || type === "heading_close");
  const top = Math.min(...headings.map(level));
  for (const heading of headings) heading.tag = `h${Math.min(6, level(heading) - top + 3)}`;
  return md.renderer.render(tokens, md.options, {});
}

export const Markdown = createComponentImplementation(MarkdownApi, ({ props }) => {
  const { allowedOrigins } = useRenderOptions();
  return <div className="cd-markdown" dangerouslySetInnerHTML={{ __html: renderMarkdown(props.text ?? "", allowedOrigins) }} />;
});

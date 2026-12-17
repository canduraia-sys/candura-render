/**
 * Contexto de renderização: as origens a que `Link` e `Markdown` podem apontar e o que fazer quando a `ParamBar` muda.
 *
 * A `ParamBar` não executa ação no servidor (isso é da 0.3.3): ela pede um novo GET da **mesma** rota com a query
 * alterada, e quem faz o GET é o `CanduraView` (ou a aplicação que hospeda a surface).
 */
import { createContext, useContext, type MutableRefObject } from "react";

export type ParamValues = Record<string, string | number | boolean | null>;

export interface RenderOptions {
  /** Origens permitidas para links externos (`https://app.acme.io`); relativas sempre valem. */
  allowedOrigins: readonly string[];
  /** Chamado quando o usuário aplica parâmetros na `ParamBar`. */
  onParams?: (params: ParamValues) => void;
  /** O id do controle da `ParamBar` que pediu a surface nova: ela monta outra barra, e o foco volta a ele. */
  focusBack?: MutableRefObject<string | undefined>;
  /** O `Steps` põe uma entrada por passo no histórico do navegador. Só para a página que é do próprio app. */
  stepHistory?: boolean;
}

export const RenderContext = createContext<RenderOptions>({ allowedOrigins: [] });

export function useRenderOptions(): RenderOptions {
  return useContext(RenderContext);
}

/** A origem fictícia contra a qual o caminho relativo é resolvido (`.invalid` nunca resolve no DNS, RFC 6761). */
const RELATIVE_BASE = "https://relative.invalid";

/**
 * `href` seguro: o caminho relativo à raiz (`/p/x`) que **resolve** na própria origem, devolvido normalizado (caminho,
 * query e fragmento), ou o absoluto `http(s)` de uma origem permitida; senão `undefined` (o link não abre).
 *
 * O relativo é conferido pelo parser de URL, e não pelo texto: `/\evil.example` e `/<TAB>/evil.example` começam por
 * uma barra só, mas o navegador os lê como `//evil.example` (a barra invertida vira barra nos esquemas especiais, e o
 * TAB e a quebra de linha saem), outra origem.
 */
export function safeHref(href: unknown, allowedOrigins: readonly string[]): string | undefined {
  if (typeof href !== "string" || href === "") return undefined;
  try {
    if (href.startsWith("/")) {
      const relative = new URL(href, RELATIVE_BASE);
      return relative.origin === RELATIVE_BASE ? `${relative.pathname}${relative.search}${relative.hash}` : undefined;
    }
    const url = new URL(href);
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    return allowedOrigins.some((origin) => url.origin === new URL(origin).origin) ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

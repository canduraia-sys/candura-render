/**
 * Cliente das rotas de view do SDK (`GET /candura/v1/views/{token}`, `/views/p/{id}`, `/views?uri=`): declara os
 * catálogos que entende (`X-A2UI-Catalogs`) e refaz o mesmo GET com a query alterada quando a `ParamBar` muda. A rota
 * por URI vem com a query inteira (`/candura/v1/views?uri=<uri>&<parâmetros>`), e `withQuery` preserva o `uri`.
 */
import { supportedCatalogIds } from "./catalog-id";
import type { ParamValues } from "./context";

export interface SurfaceResponse {
  protocol: string;
  surfaceId: string;
  state: "ready" | "awaiting_params";
  messages: Record<string, unknown>[];
}

/**
 * A resposta não 2xx da rota. `retryAfterS` só existe na espera: o 503 com `Retry-After` em segundos inteiros, de quem
 * ainda prepara os dados. O 503 sem ele, ou com a data que o HTTP também admite, é uma falha comum.
 */
export class ViewRequestError extends Error {
  constructor(
    readonly status: number,
    detail: string,
    readonly retryAfterS?: number,
  ) {
    super(`A view não pôde ser aberta (${status}): ${detail}`);
  }
}

function retryAfterOf(response: Response): number | undefined {
  const value = response.headers.get("retry-after");
  return response.status === 503 && value !== null && /^\d+$/.test(value) ? Number(value) : undefined;
}

/** `url` com os parâmetros na query (vazios saem; os demais da query original ficam). */
export function withQuery(url: string, params: ParamValues): string {
  const target = new URL(url, typeof window === "undefined" ? "http://localhost" : window.location.href);
  for (const [name, value] of Object.entries(params)) {
    if (value === null || value === "") target.searchParams.delete(name);
    else target.searchParams.set(name, String(value));
  }
  return /^https?:/.test(url) ? target.toString() : `${target.pathname}${target.search}`;
}

export interface FetchOptions {
  catalogs?: readonly string[];
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

/**
 * A surface da rota; resposta não 2xx → `ViewRequestError` (404 é indistinto de propósito; 406 é sem catálogo). O
 * cookie da sessão vai só à mesma origem (`credentials: "same-origin"`, o padrão do `fetch`, aqui declarado): a view
 * por URI com identidade lê a sessão dele, e nenhuma credencial fica em `localStorage` nem em `sessionStorage`.
 */
export async function fetchSurface(url: string, options: FetchOptions = {}): Promise<SurfaceResponse> {
  const doFetch = options.fetch ?? globalThis.fetch;
  const response = await doFetch(url, {
    credentials: "same-origin",
    headers: { accept: "application/json", "x-a2ui-catalogs": (options.catalogs ?? supportedCatalogIds).join(","), ...options.headers },
  });
  if (!response.ok) {
    let detail = response.statusText;
    try {
      detail = ((await response.json()) as { detail?: string }).detail ?? detail;
    } catch {
      // corpo não JSON: fica o status
    }
    throw new ViewRequestError(response.status, detail, retryAfterOf(response));
  }
  return (await response.json()) as SurfaceResponse;
}

/**
 * O pedido de uma view e a espera pelos dados dela. O servidor que ainda prepara os dados responde 503 com
 * `Retry-After`: isso é uma espera, e não uma falha, e o pedido se repete sozinho no tempo que ele pediu, até o limite.
 * Qualquer outro erro encerra o pedido, e só a pessoa o repete.
 */
import { useCallback, useEffect, useState } from "react";
import { ViewRequestError, fetchSurface, type FetchOptions, type SurfaceResponse } from "./client";

/** O piso, para o `Retry-After: 0` não virar um laço, e o teto, para a tela não ficar parada com os dados já prontos. */
export const WAIT_MIN_S = 2;
export const WAIT_MAX_S = 60;
/** Quanto a tela espera ao todo, com o tempo das respostas e sem o da página oculta. */
export const WAIT_LIMIT_S = 600;

/** Em quantos ms repetir o pedido que falhou, com `waitedMs` já esperados; `undefined` encerra a espera. */
export function waitBeforeRetry(failure: unknown, waitedMs: number): number | undefined {
  if (!(failure instanceof ViewRequestError) || failure.retryAfterS === undefined) return undefined;
  const delay = Math.min(Math.max(failure.retryAfterS, WAIT_MIN_S), WAIT_MAX_S) * 1000;
  return waitedMs + delay <= WAIT_LIMIT_S * 1000 ? delay : undefined;
}

interface Outcome<T> {
  ready: (value: T) => void;
  waiting: () => void;
  failed: (error: Error) => void;
}

/**
 * Chama `open` e o repete enquanto a resposta for uma espera. Devolve o cancelamento: depois dele, nada mais é pedido nem
 * avisado. A página oculta não repete; ao voltar, a tentativa sai na hora que já estava marcada, ou logo, se ela passou.
 */
export function openWhenReady<T>(open: () => Promise<T>, on: Outcome<T>): () => void {
  let cancelled = false;
  let waitedMs = 0;
  let dueAt: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function attempt(): Promise<void> {
    dueAt = undefined;
    const startedAt = performance.now();
    try {
      const value = await open();
      if (!cancelled) on.ready(value);
    } catch (failure) {
      if (cancelled) return;
      waitedMs += performance.now() - startedAt;
      const delay = waitBeforeRetry(failure, waitedMs);
      if (delay === undefined) return on.failed(failure as Error);
      waitedMs += delay;
      dueAt = performance.now() + delay;
      on.waiting();
      schedule();
    }
  }

  function schedule(): void {
    clearTimeout(timer);
    if (dueAt !== undefined && !document.hidden) timer = setTimeout(attempt, Math.max(dueAt - performance.now(), 0));
  }

  document.addEventListener("visibilitychange", schedule);
  void attempt();
  return () => {
    cancelled = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", schedule);
  };
}

export type ViewStatus = { kind: "loading" | "waiting" | "ready" } | { kind: "failed"; error: Error };

export interface ViewSurface {
  status: ViewStatus;
  /** A última surface recebida: fica na tela enquanto a da query nova carrega. */
  response: SurfaceResponse | undefined;
  /** Pede de novo, do zero ("Tentar de novo"). */
  retry: () => void;
}

/** A surface da rota `url`; trocar a `url` ou desmontar cancela o pedido e a espera em curso. */
export function useViewSurface(url: string, options: FetchOptions): ViewSurface {
  const [status, setStatus] = useState<ViewStatus>({ kind: "loading" });
  const [response, setResponse] = useState<SurfaceResponse>();
  const [request, setRequest] = useState(0);
  useEffect(() => {
    setStatus({ kind: "loading" });
    return openWhenReady(() => fetchSurface(url, options), {
      ready: (body) => (setResponse(body), setStatus({ kind: "ready" })),
      waiting: () => setStatus({ kind: "waiting" }),
      failed: (error) => setStatus({ kind: "failed", error }),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, request]);
  const retry = useCallback(() => (setResponse(undefined), setRequest((n) => n + 1)), []);
  return { status, response, retry };
}

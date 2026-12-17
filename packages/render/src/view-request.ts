/**
 * O pedido de uma view e a espera pelos dados dela. O servidor que ainda prepara os dados responde 503 com
 * `Retry-After`: isso é uma espera, e não uma falha, e o pedido se repete sozinho no tempo que ele pediu, até o limite.
 * Já à espera, a rede que cai também não a encerra: quem sai para a conversa no celular derruba a conexão da página.
 * Qualquer outro erro encerra o pedido, e só a pessoa o repete.
 */
import { useCallback, useEffect, useState } from "react";
import { ViewRequestError, fetchSurface, type FetchOptions, type SurfaceResponse } from "./client";

/** O piso, para o `Retry-After: 0` não virar um laço, e o teto, para a tela não ficar parada com os dados já prontos. */
export const WAIT_MIN_S = 2;
export const WAIT_MAX_S = 60;
/** Quanto a tela espera ao todo, com o tempo das respostas e sem o da página oculta. */
export const WAIT_LIMIT_S = 600;
/** Durante a espera, em quanto tempo repetir o pedido que a rede derrubou, e quantas falhas dessas seguidas tolerar. */
export const NETWORK_RETRY_S = 5;
export const NETWORK_FAILURES = 3;

/** O `fetch` que não chega ao servidor, ou perde a resposta no meio, falha com `TypeError`. */
const isNetworkFailure = (failure: unknown) => failure instanceof TypeError;

/**
 * Em quantos ms repetir o pedido que falhou, com `waitedMs` já esperados; `undefined` encerra a espera.
 * `networkFailures` conta as falhas de rede seguidas desde que a espera começou, com esta; zero, se ela não começou.
 */
export function waitBeforeRetry(failure: unknown, waitedMs: number, networkFailures = 0): number | undefined {
  const tolerated = isNetworkFailure(failure) && networkFailures > 0 && networkFailures <= NETWORK_FAILURES;
  const askedS = failure instanceof ViewRequestError ? failure.retryAfterS : tolerated ? NETWORK_RETRY_S : undefined;
  if (askedS === undefined) return undefined;
  const delay = Math.min(Math.max(askedS, WAIT_MIN_S), WAIT_MAX_S) * 1000;
  return waitedMs + delay <= WAIT_LIMIT_S * 1000 ? delay : undefined;
}

/** O relógio que para enquanto a página está oculta; `sync` é chamado a cada `visibilitychange`. */
function visibleClock(): { now: () => number; sync: () => void } {
  let hiddenMs = 0;
  let hiddenAt = document.hidden ? performance.now() : undefined;
  return {
    now: () => (hiddenAt ?? performance.now()) - hiddenMs,
    sync: () => {
      if (document.hidden) hiddenAt ??= performance.now();
      else if (hiddenAt !== undefined) {
        hiddenMs += performance.now() - hiddenAt;
        hiddenAt = undefined;
      }
    },
  };
}

interface Outcome<T> {
  ready: (value: T) => void;
  waiting: () => void;
  failed: (error: Error) => void;
}

/**
 * Chama `open` e o repete enquanto a resposta for uma espera. Devolve o cancelamento: depois dele, nada mais é pedido nem
 * avisado. A página oculta não repete; ao voltar, a tentativa sai na hora que já estava marcada, ou logo, se ela passou.
 * O tempo oculto não gasta o limite, nem com um pedido no ar.
 */
export function openWhenReady<T>(open: () => Promise<T>, on: Outcome<T>): () => void {
  let cancelled = false;
  let waitedMs = 0;
  let waiting = false;
  let networkFailures = 0;
  const visible = visibleClock();
  let dueAt: number | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function attempt(): Promise<void> {
    dueAt = undefined;
    const startedAt = visible.now();
    try {
      const value = await open();
      if (!cancelled) on.ready(value);
    } catch (failure) {
      if (cancelled) return;
      waitedMs += visible.now() - startedAt;
      networkFailures = waiting && isNetworkFailure(failure) ? networkFailures + 1 : 0;
      const delay = waitBeforeRetry(failure, waitedMs, networkFailures);
      if (delay === undefined) return on.failed(failure as Error);
      waiting = true;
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

  function onVisibility(): void {
    visible.sync();
    schedule();
  }

  document.addEventListener("visibilitychange", onVisibility);
  void attempt();
  return () => {
    cancelled = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}

/**
 * `opened` é a view pronta que a pessoa esperou; `updated`, a que substituiu outra já na tela, com ou sem espera; `ready`, a que abriu de
 * primeira.
 */
export type ViewStatus = { kind: "loading" | "waiting" | "opened" | "updated" | "ready" } | { kind: "failed"; error: Error };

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
    const replacing = response !== undefined;
    return openWhenReady(() => fetchSurface(url, options), {
      ready: (body) => (setResponse(body), setStatus((before) => ({ kind: replacing ? "updated" : before.kind === "waiting" ? "opened" : "ready" }))),
      waiting: () => setStatus({ kind: "waiting" }),
      failed: (error) => setStatus({ kind: "failed", error }),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, request]);
  const retry = useCallback(() => (setResponse(undefined), setRequest((n) => n + 1)), []);
  return { status, response, retry };
}

/**
 * `CanduraSurface`: desenha as mensagens A2UI de uma surface com o catálogo Candura v1, o tema do `createSurface` e as
 * opções de renderização (origens permitidas, o que fazer na `ParamBar`). `CanduraView` busca a surface numa rota.
 */
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { A2uiSurface, type ReactCatalogComponent } from "@a2ui/react/v0_9";
import { MessageProcessor } from "@a2ui/web_core/v0_9";
import { canduraCatalog, type CanduraTheme } from "./catalog";
import { RenderContext, type ParamValues } from "./context";
import { ViewRequestError, withQuery, type FetchOptions } from "./client";
import { themeStyle } from "./theme";
import { CanduraViewError, ViewNotDrawn, ViewOpening } from "./ViewMessages";
import { useViewSurface } from "./view-request";

type Message = Record<string, unknown>;

/** O componente fora do catálogo deste app sumiria em silêncio, com o que houver dentro dele: é falha, e não tela incompleta. */
function assertKnown(messages: readonly Message[]): void {
  for (const { updateComponents } of messages as readonly { updateComponents?: { components?: { component?: string }[] } }[]) {
    const unknown = updateComponents?.components?.find(({ component }) => component && !canduraCatalog.components.has(component));
    if (unknown) throw new Error(`Componente fora do catálogo deste app: ${unknown.component}`);
  }
}

function surfaceOf(messages: readonly Message[]) {
  assertKnown(messages);
  const processor = new MessageProcessor<ReactCatalogComponent>([canduraCatalog]);
  processor.processMessages(messages as never);
  const create = messages.find((m) => "createSurface" in m)?.createSurface as { surfaceId: string; theme?: CanduraTheme } | undefined;
  return { surface: create ? processor.getSurface(create.surfaceId) : undefined, theme: create?.theme };
}

export interface CanduraSurfaceProps {
  messages: readonly Message[];
  allowedOrigins?: readonly string[];
  onParams?: (params: ParamValues) => void;
  /** A surface nova está a caminho: esta fica à vista, com os dados esmaecidos (`aria-busy`). */
  busy?: boolean;
  /**
   * O Voltar do navegador volta um passo do `Steps` (uma entrada no histórico por passo, sem mudar a URL). Sem ela, o
   * `Steps` não toca no histórico, que é da página que hospeda a surface.
   */
  stepHistory?: boolean;
}

export function CanduraSurface({ messages, allowedOrigins = [], onParams, busy, stepHistory }: CanduraSurfaceProps) {
  const { surface, theme } = useMemo(() => surfaceOf(messages), [messages]);
  const focusBack = useRef<string>(undefined);
  const options = useMemo(() => ({ allowedOrigins, onParams, focusBack, stepHistory }), [allowedOrigins, onParams, stepHistory]);
  if (!surface) return <p className="cd-empty">Surface sem createSurface.</p>;
  return (
    <RenderContext.Provider value={options}>
      <div className="cd-surface" style={themeStyle(theme)} data-surface={surface.id} data-display={theme?.displayFont} aria-busy={busy || undefined}>
        <A2uiSurface surface={surface} />
      </div>
    </RenderContext.Provider>
  );
}

interface SurfaceBoundaryProps {
  messages: readonly Message[];
  onFailure: () => void;
  children: ReactNode;
}

/**
 * A surface que não se desenha (o que um servidor mais novo mandou e este app não entende) mostra a falha, e não a tela em
 * branco, e avisa pelo `onFailure`. Com mensagens novas, tenta desenhar de novo.
 */
class SurfaceBoundary extends Component<SurfaceBoundaryProps, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    this.props.onFailure();
  }
  override componentDidUpdate(previous: SurfaceBoundaryProps) {
    if (this.state.failed && previous.messages !== this.props.messages) this.setState({ failed: false });
  }
  override render() {
    return this.state.failed ? <ViewNotDrawn /> : this.props.children;
  }
}

export interface CanduraViewProps extends FetchOptions {
  /** A rota da view (`/candura/v1/views/{token}`, `/candura/v1/views/p/{id}`, `/candura/v1/views?uri=…`). */
  url: string;
  allowedOrigins?: readonly string[];
  /**
   * O que mostrar quando o GET falha (o primeiro ou o da `ParamBar`) ou quando a espera pelos dados passa do limite;
   * `undefined` ou `null` (ou sem a prop) mostra a mensagem do erro com o botão. O `retry` pede a view de novo: passe-o ao
   * `CanduraViewError`. O app mostra o 404 (`ViewRequestError` com `status` 404) como página fixa, sem distinguir o
   * motivo. No 400, os valores que não valem, a surface anterior continua na tela, com a `ParamBar`, para a pessoa
   * ajustar: mostre só o texto, sem o botão, que repetiria os mesmos valores.
   */
  renderError?: (error: Error, retry: () => void) => ReactNode;
  /**
   * Chamado com a query da rota (`?…`, ou vazia) quando a surface dela chega: o app a põe na barra de endereços, e quem
   * sai e volta reabre com o que escolheu na `ParamBar`. O valor recusado (400) não chega ali. Só na rota cuja query é a
   * do próprio app: num link assinado, a `ParamBar` manda também os valores que ele fixou.
   */
  onQuery?: (search: string) => void;
  /** Uma entrada no histórico do navegador por passo do `Steps` (veja `CanduraSurfaceProps`). */
  stepHistory?: boolean;
}

/**
 * Abre uma rota de view; a `ParamBar` refaz o GET da mesma rota com a query alterada (sem ação no servidor), e a tela
 * anterior fica à vista, esmaecida, com o aviso "Atualizando…". O 503 com
 * `Retry-After` é o servidor ainda preparando os dados: a tela avisa e se abre sozinha (`view-request.ts`). O aviso da
 * espera é só da abertura; na troca, a tela anterior continua. A surface recebida que não se desenha oferece recarregar a
 * página.
 */
export function CanduraView({ url, allowedOrigins, renderError, onQuery, stepHistory, ...fetchOptions }: CanduraViewProps) {
  const [current, setCurrent] = useState(url);
  useEffect(() => setCurrent(url), [url]);
  const { status, response, retry } = useViewSurface(current, fetchOptions);

  useEffect(() => {
    if (response) onQuery?.(new URL(current, window.location.href).search);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [response]);

  const [undrawn, setUndrawn] = useState<readonly Message[]>();

  const failed = status.kind === "failed" ? status.error : undefined;
  const refused = failed instanceof ViewRequestError && failed.status === 400;
  const pending = status.kind === "loading" || status.kind === "waiting" ? status.kind : undefined;
  const updating = pending !== undefined && response !== undefined;
  const opening = updating ? undefined : pending;
  const open = !opening && (!failed || refused) ? response : undefined;
  const opened = (status.kind === "opened" || status.kind === "updated") && undrawn !== response?.messages ? status.kind : undefined;
  return (
    <>
      <ViewOpening kind={updating ? "updating" : (opening ?? opened)} />
      {failed && (renderError?.(failed, retry) ?? <RequestFailure error={failed} onRetry={refused ? undefined : retry} />)}
      {open && (
        <SurfaceBoundary messages={open.messages} onFailure={() => setUndrawn(open.messages)}>
          <CanduraSurface
            messages={open.messages}
            allowedOrigins={allowedOrigins}
            onParams={(params) => setCurrent(withQuery(current, params))}
            busy={updating}
            stepHistory={stepHistory}
          />
        </SurfaceBoundary>
      )}
    </>
  );
}

/** A falha do pedido sem o `renderError` do app: a mensagem do erro, com o botão quando pedir de novo pode resolver. */
function RequestFailure({ error, onRetry }: { error: Error; onRetry?: () => void }) {
  if (onRetry) return <CanduraViewError onRetry={onRetry}>{error.message}</CanduraViewError>;
  return (
    <p className="cd-error" role="alert">
      {error.message}
    </p>
  );
}

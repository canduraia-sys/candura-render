/**
 * `CanduraSurface`: desenha as mensagens A2UI de uma surface com o catálogo Candura v1, o tema do `createSurface` e as
 * opções de renderização (origens permitidas, o que fazer na `ParamBar`). `CanduraView` busca a surface numa rota.
 */
import { Component, useEffect, useMemo, useState, type ReactNode } from "react";
import { A2uiSurface, type ReactCatalogComponent } from "@a2ui/react/v0_9";
import { MessageProcessor } from "@a2ui/web_core/v0_9";
import { canduraCatalog, type CanduraTheme } from "./catalog";
import { RenderContext, type ParamValues } from "./context";
import { withQuery, type FetchOptions } from "./client";
import { themeStyle } from "./theme";
import { CanduraViewError, ViewOpening } from "./ViewMessages";
import { useViewSurface } from "./view-request";

type Message = Record<string, unknown>;

function surfaceOf(messages: readonly Message[]) {
  const processor = new MessageProcessor<ReactCatalogComponent>([canduraCatalog]);
  processor.processMessages(messages as never);
  const create = messages.find((m) => "createSurface" in m)?.createSurface as { surfaceId: string; theme?: CanduraTheme } | undefined;
  return { surface: create ? processor.getSurface(create.surfaceId) : undefined, theme: create?.theme };
}

export interface CanduraSurfaceProps {
  messages: readonly Message[];
  allowedOrigins?: readonly string[];
  onParams?: (params: ParamValues) => void;
}

export function CanduraSurface({ messages, allowedOrigins = [], onParams }: CanduraSurfaceProps) {
  const { surface, theme } = useMemo(() => surfaceOf(messages), [messages]);
  const options = useMemo(() => ({ allowedOrigins, onParams }), [allowedOrigins, onParams]);
  if (!surface) return <p className="cd-empty">Surface sem createSurface.</p>;
  return (
    <RenderContext.Provider value={options}>
      <div className="cd-surface" style={themeStyle(theme)} data-surface={surface.id}>
        <A2uiSurface surface={surface} />
      </div>
    </RenderContext.Provider>
  );
}

interface SurfaceBoundaryProps {
  messages: readonly Message[];
  renderFailure: (error: Error) => ReactNode;
  children: ReactNode;
}

/**
 * A surface que não se desenha (o que um servidor mais novo mandou e este app não entende) mostra a falha, e não a tela em
 * branco. Com mensagens novas, tenta desenhar de novo.
 */
class SurfaceBoundary extends Component<SurfaceBoundaryProps, { error?: Error }> {
  override state: { error?: Error } = {};
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  override componentDidUpdate(previous: SurfaceBoundaryProps) {
    if (this.state.error && previous.messages !== this.props.messages) this.setState({ error: undefined });
  }
  override render() {
    return this.state.error ? this.props.renderFailure(this.state.error) : this.props.children;
  }
}

export interface CanduraViewProps extends FetchOptions {
  /** A rota da view (`/candura/v1/views/{token}`, `/candura/v1/views/p/{id}`, `/candura/v1/views?uri=…`). */
  url: string;
  allowedOrigins?: readonly string[];
  /**
   * O que mostrar quando o GET falha (o primeiro ou o da `ParamBar`), quando a espera pelos dados passa do limite ou
   * quando a surface recebida não se desenha; `undefined` ou `null` (ou sem a prop) mostra a mensagem do erro com o botão. O `retry` pede a view de novo: passe-o ao
   * `CanduraViewError`. O app mostra o 404 (`ViewRequestError` com `status` 404) como página fixa, sem distinguir o motivo.
   */
  renderError?: (error: Error, retry: () => void) => ReactNode;
}

/**
 * Abre uma rota de view; a `ParamBar` refaz o GET da mesma rota com a query alterada (sem ação no servidor). O 503 com
 * `Retry-After` é o servidor ainda preparando os dados: a tela avisa e se abre sozinha (`view-request.ts`).
 */
export function CanduraView({ url, allowedOrigins, renderError, ...fetchOptions }: CanduraViewProps) {
  const [current, setCurrent] = useState(url);
  useEffect(() => setCurrent(url), [url]);
  const { status, response, retry } = useViewSurface(current, fetchOptions);

  const failed = status.kind === "failed" ? status.error : undefined;
  const opening = status.kind === "waiting" || (status.kind === "loading" && !response) ? status.kind : undefined;
  const open = !failed && !opening ? response : undefined;
  const failure = (error: Error) => renderError?.(error, retry) ?? <CanduraViewError onRetry={retry}>{error.message}</CanduraViewError>;
  return (
    <>
      <ViewOpening kind={opening} />
      {failed && failure(failed)}
      {open && (
        <SurfaceBoundary messages={open.messages} renderFailure={failure}>
          <CanduraSurface messages={open.messages} allowedOrigins={allowedOrigins} onParams={(params) => setCurrent(withQuery(current, params))} />
        </SurfaceBoundary>
      )}
    </>
  );
}

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { CanduraAppHeader, CanduraSurface, CanduraView, CanduraViewError, ViewRequestError } from "@candura/a2ui-render-shadcn";
import "@candura/a2ui-render-shadcn/styles.css";
import logo from "virtual:candura-logo";
import "./app.css";
import { linkOrigins } from "./link-origins";
import { routeOf } from "./routes";

const examples = import.meta.glob<{ default: Record<string, unknown>[] }>("../../../catalog/candura/v1/examples/*.json", { eager: true });
/** A própria origem e as de fora que o build declara (`VITE_CANDURA_LINK_ORIGINS`). */
const ORIGINS = [window.location.origin, ...linkOrigins(import.meta.env.VITE_CANDURA_LINK_ORIGINS)];
/** O nome no cabeçalho: o `VITE_CANDURA_PRODUCT` do build (vazio ou ausente: o padrão). O `logo` é o do `VITE_CANDURA_LOGO`. */
const PRODUCT = import.meta.env.VITE_CANDURA_PRODUCT || undefined;
const BASE = import.meta.env.BASE_URL;

/**
 * Os erros da rota de view, sempre com texto fixo (nunca o `detail` do servidor nem a mensagem do `fetch`). O 404 é a
 * página fixa, sem distinguir o motivo (a view que não existe, o link vencido ou já usado, a sessão que falta ou não
 * pode ver a tela: o SDK responde o mesmo 404 indistinto); o 400 (o valor que não vale, com a `ParamBar` ainda na
 * tela) e o 406 (catálogo que o app não desenha) têm uma frase curta, sem botão; o resto (5xx, a falha de rede, a
 * espera pelos dados que passou do limite) é "tente de novo", com o botão. A espera em si, o 503 com `Retry-After`, é do
 * `CanduraView`. O app não guarda nada em `localStorage` nem em `sessionStorage`: a sessão é o cookie `HttpOnly` do SDK.
 */
const UNAVAILABLE_TITLE = "Esta tela não está disponível.";
const UNAVAILABLE_HINT = "Peça o link de novo na conversa.";
const UNAVAILABLE = `${UNAVAILABLE_TITLE} ${UNAVAILABLE_HINT}`;
const BY_STATUS: Record<number, string> = {
  404: UNAVAILABLE,
  400: "Os valores escolhidos não valem nesta tela. Ajuste e tente de novo.",
  406: "Este app não sabe desenhar esta tela.",
};
const RETRY = "Não foi possível abrir esta tela agora. Tente de novo em instantes.";

function viewError(error: Error, retry: () => void) {
  const text = error instanceof ViewRequestError ? BY_STATUS[error.status] : undefined;
  if (text === undefined) return <CanduraViewError onRetry={retry}>{RETRY}</CanduraViewError>;
  if (text === UNAVAILABLE) {
    // O 404: o título em destaque e o subtítulo, centrados por classe (a CSP do serviço recusa o `style` inline).
    return (
      <div className="cd-unavailable" role="alert">
        <h1 className="cd-unavailable-title">{UNAVAILABLE_TITLE}</h1>
        <p className="cd-unavailable-hint">{UNAVAILABLE_HINT}</p>
      </div>
    );
  }
  return (
    <p className="cd-error" role="alert">
      {text}
    </p>
  );
}

/** O período escolhido fica na barra de endereços, sem entrada nova no histórico: o "voltar" da ficha cai nele. */
const keepQuery = (search: string) => window.history.replaceState(window.history.state, "", `${window.location.pathname}${search}`);

function App() {
  const route = routeOf(window.location.pathname, window.location.search);
  if (route.kind === "view") return <CanduraView url={route.api} allowedOrigins={ORIGINS} renderError={viewError} onQuery={route.byUri && keepQuery} stepHistory />;
  if (route.kind === "example") {
    const messages = examples[`../../../catalog/candura/v1/examples/${route.name}.json`]?.default;
    return messages ? <CanduraSurface messages={messages} allowedOrigins={ORIGINS} stepHistory /> : <p>Exemplo inexistente.</p>;
  }
  return <p>Abra um link de view ({BASE}views…) ou de publicação ({BASE}p/…).</p>;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <div className="cd-page">
      <CanduraAppHeader product={PRODUCT} logo={logo} homeHref={BASE} />
      <main className="cd-page-main">
        <App />
      </main>
    </div>
  </StrictMode>,
);

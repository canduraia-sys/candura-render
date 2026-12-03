import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { CanduraAppHeader, CanduraSurface, CanduraView, ViewRequestError } from "@candura/a2ui-render-shadcn";
import "@candura/a2ui-render-shadcn/styles.css";
import "./app.css";
import { routeOf } from "./routes";

const examples = import.meta.glob<{ default: Record<string, unknown>[] }>("../../../catalog/candura/v1/examples/*.json", { eager: true });
const ORIGINS = [window.location.origin];
const BASE = import.meta.env.BASE_URL;

/**
 * Os erros da rota de view, sempre com texto fixo (nunca o `detail` do servidor nem a mensagem do `fetch`). O 404 é a
 * página fixa, sem distinguir o motivo (a view que não existe, o link vencido ou já usado, a sessão que falta ou não
 * pode ver a tela: o SDK responde o mesmo 404 indistinto); o 400 (parâmetro que não vale, pela `ParamBar`) e o 406
 * (catálogo que o app não desenha) têm uma frase curta; o resto (5xx, a falha de rede) é "tente de novo". O app não
 * guarda nada em `localStorage` nem em `sessionStorage`: a sessão é o cookie `HttpOnly` do SDK.
 */
const UNAVAILABLE = "Esta tela não está disponível. Peça o link de novo na conversa.";
const BY_STATUS: Record<number, string> = {
  404: UNAVAILABLE,
  400: "Os parâmetros desta tela não valem. Ajuste e tente de novo.",
  406: "Este app não sabe desenhar esta tela.",
};
const RETRY = "Não foi possível abrir esta tela agora. Tente de novo em instantes.";

function viewError(error: Error) {
  const text = error instanceof ViewRequestError ? (BY_STATUS[error.status] ?? RETRY) : RETRY;
  return (
    <p className={text === UNAVAILABLE ? "cd-empty" : "cd-error"} role="alert">
      {text}
    </p>
  );
}

function App() {
  const route = routeOf(window.location.pathname, window.location.search);
  if (route.kind === "view") return <CanduraView url={route.api} allowedOrigins={ORIGINS} renderError={viewError} />;
  if (route.kind === "example") {
    const messages = examples[`../../../catalog/candura/v1/examples/${route.name}.json`]?.default;
    return messages ? <CanduraSurface messages={messages} allowedOrigins={ORIGINS} /> : <p>Exemplo inexistente.</p>;
  }
  return <p>Abra um link de view ({BASE}views…) ou de publicação ({BASE}p/…).</p>;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <div className="cd-page">
      <CanduraAppHeader homeHref={BASE} />
      <main className="cd-page-main">
        <App />
      </main>
    </div>
  </StrictMode>,
);

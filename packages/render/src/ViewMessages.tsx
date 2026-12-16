/**
 * O que a tela diz enquanto a view não está aberta: `ViewOpening` (carregando, ou à espera dos dados) e
 * `CanduraViewError` (a falha, com o botão "Tentar de novo"). Os textos são do app, nunca do servidor.
 */
import { useEffect, useId, useRef, type ReactNode } from "react";

/**
 * A região de status, montada do começo ao fim: o leitor de tela anuncia o que entra nela. O aviso da espera entra uma
 * vez, e as tentativas seguintes não o trocam, para ele não ser repetido. Aberta a view, fica vazia.
 */
export function ViewOpening({ kind }: { kind: "loading" | "waiting" | undefined }) {
  return (
    <div className="cd-opening" role="status">
      {kind === "loading" && <p className="cd-loading">Carregando…</p>}
      {kind === "waiting" && (
        <>
          <p className="cd-opening-title">Estamos preparando os dados desta tela.</p>{" "}
          <p className="cd-opening-hint">Pode levar de alguns segundos a alguns minutos. Deixe a página aberta: a tela vai abrir sozinha.</p>
        </>
      )}
    </div>
  );
}

export interface CanduraViewErrorProps {
  /** O texto do erro, para a pessoa. */
  children: ReactNode;
  /** O `retry` que o `renderError` do `CanduraView` recebe. */
  onRetry: () => void;
}

/** A falha ao abrir a view, com o botão, que recebe o foco: o conteúdo que o tinha saiu da tela. */
export function CanduraViewError({ children, onRetry }: CanduraViewErrorProps) {
  const button = useRef<HTMLButtonElement>(null);
  const text = useId();
  useEffect(() => button.current?.focus(), []);
  return (
    <div className="cd-view-error">
      <p id={text} className="cd-error" role="alert">
        {children}
      </p>
      <button ref={button} type="button" className="cd-retry" aria-describedby={text} onClick={onRetry}>
        Tentar de novo
      </button>
    </div>
  );
}

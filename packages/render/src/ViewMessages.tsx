/**
 * O que a tela diz enquanto a view não está aberta: `ViewOpening` (carregando, ou à espera dos dados),
 * `CanduraViewError` (a falha do pedido, com o botão "Tentar de novo") e `ViewNotDrawn` (a surface que não se desenha,
 * com o botão "Atualizar a página"). Os textos são do app, nunca do servidor.
 */
import { useEffect, useId, useRef, type ReactNode } from "react";

/**
 * A região de status, montada do começo ao fim: o leitor de tela anuncia o que entra nela. O aviso da espera entra uma
 * vez, e as tentativas seguintes não o trocam, para ele não ser repetido. Aberta a view depois da espera, só o leitor de
 * tela ouve que ela abriu: quem enxerga já a vê. Aberta de primeira, fica vazia. Com a tela já aberta e outra a caminho
 * (a `ParamBar`), "Atualizando…" aparece por cima, sem deslocar nada, e o fim também só o leitor de tela ouve.
 */
export function ViewOpening({ kind }: { kind: "loading" | "waiting" | "opened" | "updating" | "updated" | undefined }) {
  return (
    <div className="cd-opening" role="status">
      {kind === "loading" && <p className="cd-loading">Carregando…</p>}
      {kind === "waiting" && (
        <>
          <p className="cd-opening-title">Estamos preparando os dados desta tela.</p>{" "}
          <p className="cd-opening-hint">Pode levar de alguns segundos a alguns minutos. Deixe a página aberta: a tela vai abrir sozinha.</p>
        </>
      )}
      {kind === "opened" && <p className="cd-visually-hidden">A tela abriu.</p>}
      {kind === "updating" && <p className="cd-updating">Atualizando…</p>}
      {kind === "updated" && <p className="cd-visually-hidden">Tela atualizada.</p>}
    </div>
  );
}

export interface CanduraViewErrorProps {
  /** O texto do erro, para a pessoa. */
  children: ReactNode;
  /** O `retry` que o `renderError` do `CanduraView` recebe. */
  onRetry: () => void;
}

interface MessageWithButtonProps {
  children: ReactNode;
  label: string;
  onClick: () => void;
}

/** A mensagem com o botão, que recebe o foco: o conteúdo que o tinha saiu da tela. */
function MessageWithButton({ children, label, onClick }: MessageWithButtonProps) {
  const button = useRef<HTMLButtonElement>(null);
  const text = useId();
  useEffect(() => button.current?.focus(), []);
  return (
    <div className="cd-view-error">
      <p id={text} className="cd-error" role="alert">
        {children}
      </p>
      <button ref={button} type="button" className="cd-retry" aria-describedby={text} onClick={onClick}>
        {label}
      </button>
    </div>
  );
}

/** A falha ao pedir a view, com o botão que a pede de novo. */
export function CanduraViewError({ children, onRetry }: CanduraViewErrorProps) {
  return (
    <MessageWithButton label="Tentar de novo" onClick={onRetry}>
      {children}
    </MessageWithButton>
  );
}

/**
 * A surface recebida que este app não desenha. O mesmo pedido traria a mesma surface ao mesmo app: só recarregar a página
 * traz o app mais novo, se houver. Só a pessoa recarrega; sozinha, a página que continua sem se desenhar seria um laço.
 */
export function ViewNotDrawn() {
  return (
    <MessageWithButton label="Atualizar a página" onClick={() => window.location.reload()}>
      Não foi possível mostrar esta tela. Atualize a página para abri-la de novo.
    </MessageWithButton>
  );
}

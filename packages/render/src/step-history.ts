/**
 * O passo corrente do `Steps` e, quando o app pede (`stepHistory`), uma entrada no histórico do navegador por passo: o
 * Voltar do aparelho volta um passo, e não sai da tela no meio. O passo fica no `history.state` (sem mudar a URL), e por
 * isso recarregar a página mantém o lugar.
 */
import { useEffect, useRef, useState } from "react";

const KEY = "canduraSteps";

/** `at`: o passo da entrada; `from`: o da entrada anterior, quando ela também é deste `Steps`. */
interface Entry {
  at: number;
  from?: number;
}

function entryOf(id: string, count: number): Entry {
  const saved = (window.history.state as Record<string, Record<string, Entry> | undefined> | null)?.[KEY]?.[id];
  const at = Number.isInteger(saved?.at) ? Math.min(Math.max(saved!.at, 0), Math.max(count - 1, 0)) : 0;
  return { at, from: saved?.from };
}

const stateWith = (id: string, entry: Entry) => {
  const state = (window.history.state ?? {}) as Record<string, object | undefined>;
  return { ...state, [KEY]: { ...state[KEY], [id]: entry } };
};

export function useStep(id: string, count: number, inHistory: boolean): { step: number; advance: (to: number) => void; back: () => void } {
  const [step, setStep] = useState(() => (inHistory ? entryOf(id, count).at : 0));

  /** O `history.back()` só chega no `popstate`: até lá, outro toque pediria mais um e sairia da tela. */
  const returning = useRef(false);

  useEffect(() => {
    if (!inHistory) return undefined;
    const onPop = () => {
      returning.current = false;
      setStep(entryOf(id, count).at);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [id, count, inHistory]);

  const advance = (to: number) => {
    if (inHistory) window.history.pushState(stateWith(id, { at: to, from: step }), "");
    setStep(to);
  };
  const back = () => {
    if (returning.current) return undefined;
    const to = step - 1;
    // A entrada anterior é a do passo anterior: o Voltar da tela é o do navegador. Depois do "Pular", não é, e a entrada
    // corrente muda de passo, sem empilhar outra.
    if (inHistory && entryOf(id, count).from === to) {
      returning.current = true;
      return window.history.back();
    }
    if (inHistory) window.history.replaceState(stateWith(id, { at: to, from: entryOf(id, count).from }), "");
    setStep(to);
  };
  return { step, advance, back };
}

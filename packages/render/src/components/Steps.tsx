import { useEffect, useRef } from "react";
import { createComponentImplementation } from "@a2ui/react/v0_9";
import { useRenderOptions } from "../context";
import { useStep } from "../step-history";
import { StepsApi } from "./api";
import { Chevron } from "./Chevron";

interface Step {
  title?: string;
  child: string | { id: string; basePath: string };
  next?: string;
}

/**
 * Os passos, um à vista por vez. Todos estão no documento desde o começo (o que não é o corrente leva `hidden`), e o papel
 * impresso mostra todos. Ao trocar, o foco vai ao passo, e o leitor de tela ouve o número e o nome dele.
 */
export const Steps = createComponentImplementation(StepsApi, ({ props, buildChild, context }) => {
  const steps = (Array.isArray(props.steps) ? props.steps : []) as Step[];
  const { stepHistory = false } = useRenderOptions();
  const { step, advance, back } = useStep(context.componentModel.id, steps.length, stepHistory);
  const root = useRef<HTMLDivElement>(null);
  const current = useRef<HTMLDivElement>(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return; // ao abrir, o foco fica onde está
    shown.current = step;
    current.current?.focus({ preventScroll: true });
    root.current?.scrollIntoView?.({ block: "start" });
  }, [step]);

  const last = steps.length - 1;
  const place = (index: number) => `Passo ${index + 1} de ${steps.length}`;
  return (
    <div className="cd-steps" ref={root}>
      <div className="cd-steps-top">
        <p className="cd-steps-place">{place(step)}</p>
        {props.skippable && step < last ? (
          <button type="button" className="cd-steps-skip" onClick={() => advance(last)}>
            Pular
          </button>
        ) : null}
        <div className="cd-steps-bars" aria-hidden="true">
          {steps.map((_, index) => (
            <span key={index} data-done={index <= step ? "true" : undefined} />
          ))}
        </div>
      </div>
      {steps.map(({ title, child }, index) => (
        <div
          key={index}
          className="cd-step"
          role="group"
          aria-label={title ? `${place(index)}: ${title}` : place(index)}
          hidden={index !== step}
          ref={index === step ? current : undefined}
          tabIndex={-1}
        >
          {typeof child === "string" ? buildChild(child) : buildChild(child.id, child.basePath)}
        </div>
      ))}
      <div className="cd-steps-nav">
        {step > 0 ? (
          <button type="button" className="cd-steps-back" aria-label="Voltar um passo" onClick={back}>
            <Chevron />
          </button>
        ) : null}
        {step < last ? (
          <button type="button" className="cd-steps-next" onClick={() => advance(step + 1)}>
            {steps[step]?.next || "Próximo"}
            <Chevron />
          </button>
        ) : null}
      </div>
    </div>
  );
});

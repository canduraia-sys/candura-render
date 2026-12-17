import { useId } from "react";
import { createComponentImplementation } from "@a2ui/react/v0_9";
import { toneOf } from "../tones";
import { PanelApi } from "./api";
import { Shapes } from "./Shapes";

/** O que faz o `showWhen` esconder: nulo, ausente do modelo, `false`, texto vazio ou lista vazia. O 0 mostra. */
function isNothing(value: unknown): boolean {
  return value === null || value === undefined || value === false || value === "" || (Array.isArray(value) && value.length === 0);
}

/**
 * A seção em cartão. Com `showWhen`, some inteira quando não há o que mostrar. O valor resolvido é `undefined` tanto no
 * `showWhen` que aponta para o que não existe (esconde) quanto na ausência dele (mostra): quem distingue é a propriedade
 * crua do componente.
 */
export const Panel = createComponentImplementation(PanelApi, ({ props, buildChild, context }) => {
  const heading = useId();
  const conditional = context.componentModel.properties.showWhen !== undefined;
  if (conditional && isNothing(props.showWhen)) return null;
  return (
    <section className="cd-panel" data-tone={toneOf(props.tone)} data-decorated={props.decorated ? "true" : undefined} aria-labelledby={props.title ? heading : undefined}>
      {props.decorated ? <Shapes /> : null}
      {props.title ? (
        <h2 id={heading} className="cd-panel-title">
          {props.title}
        </h2>
      ) : null}
      {props.child ? buildChild(props.child) : null}
    </section>
  );
});

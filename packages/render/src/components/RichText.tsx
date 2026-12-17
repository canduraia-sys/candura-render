import { Fragment, type ReactNode } from "react";
import { createComponentImplementation } from "@a2ui/react/v0_9";
import { RichTextApi } from "./api";

const TAG: Record<string, "p" | "h2" | "h3"> = { h2: "h2", h3: "h3" };

/** O que cada marca desenha. O texto é sempre um nó de texto do React: o HTML que vier nele aparece escrito. */
const MARK: Record<string, (text: string) => ReactNode> = {
  accent: (text) => <em className="cd-mark-accent">{text}</em>,
  strong: (text) => <strong>{text}</strong>,
  code: (text) => <code className="cd-mark-code">{text}</code>,
  placeholder: (text) => <span className="cd-mark-placeholder">{text}</span>,
  // A maioria dos leitores de tela não anuncia `ins` nem `del`: a diferença vai escrita para eles.
  added: (text) => (
    <ins className="cd-mark-added">
      <span className="cd-visually-hidden">entrou: </span>
      {text}
    </ins>
  ),
  removed: (text) => (
    <del className="cd-mark-removed">
      <span className="cd-visually-hidden">saiu: </span>
      {text}
    </del>
  ),
};

/** O trecho que vale: um objeto com `text` escrito. O resto, que só um modelo de dados fora da forma traria, não aparece. */
const isSpan = (span: unknown): span is { text: string; mark?: unknown } =>
  typeof span === "object" && span !== null && typeof (span as { text?: unknown }).text === "string";

/** O texto em trechos marcados; a marca que este app não conhece deixa o trecho como texto comum. */
export const RichText = createComponentImplementation(RichTextApi, ({ props }) => {
  const spans = (Array.isArray(props.spans) ? (props.spans as unknown[]) : []).filter(isSpan);
  if (spans.length === 0) return null;
  const variant = props.variant ?? "body";
  const Tag = (Object.hasOwn(TAG, variant) && TAG[variant]) || "p";
  return (
    <Tag className="cd-rich" data-variant={variant}>
      {spans.map(({ text, mark }, index) => {
        const draw = typeof mark === "string" && Object.hasOwn(MARK, mark) ? MARK[mark] : undefined;
        return <Fragment key={index}>{draw ? draw(text) : text}</Fragment>;
      })}
    </Tag>
  );
});

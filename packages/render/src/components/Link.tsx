import { createComponentImplementation } from "@a2ui/react/v0_9";
import { safeHref, useRenderOptions } from "../context";
import { LinkApi } from "./api";
import { Chevron } from "./Chevron";

/** A classe de cada forma; sem `variant` (ou com uma que este app não conhece), o link no texto, como sempre foi. */
const VARIANT: Record<string, string> = { button: "cd-link-button", card: "cd-link-card" };

/** Navegação: o servidor já trocou `view` + `params` por um `href` assinado; aqui só origens permitidas abrem. */
export const Link = createComponentImplementation(LinkApi, ({ props }) => {
  const { allowedOrigins } = useRenderOptions();
  const href = safeHref(props.href, allowedOrigins);
  const form = VARIANT[props.variant ?? ""];
  const card = props.variant === "card";
  const content = card ? (
    <>
      <span className="cd-link-card-text">
        <span className="cd-link-card-label">{props.label}</span>
        {props.description ? (
          <>
            {" "}
            <span className="cd-link-card-description">{props.description}</span>
          </>
        ) : null}
      </span>
      {href ? <Chevron /> : null}
    </>
  ) : (
    props.label
  );
  return href ? (
    <a className={form ?? "cd-link"} href={href}>
      {content}
    </a>
  ) : (
    <span className={`${form ?? "cd-link"} cd-link-disabled`}>{content}</span>
  );
});

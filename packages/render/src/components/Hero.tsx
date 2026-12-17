import type { CSSProperties } from "react";
import { createComponentImplementation } from "@a2ui/react/v0_9";
import { toneOf } from "../tones";
import { HeroApi } from "./api";
import { Shapes } from "./Shapes";

type Child = string | { id: string; basePath: string };

/** As letras da maior palavra do título: ela dá o tamanho dele na tela estreita, onde quebraria no meio. */
const longestWord = (...texts: unknown[]) => Math.max(...texts.join(" ").split(/\s+/).map((word) => word.length));

/** O topo da view: o sobretítulo com tom, o título principal (o `titleAccent` em destaque), o subtítulo e os filhos. */
export const Hero = createComponentImplementation(HeroApi, ({ props, buildChild }) => {
  const { title, titleAccent, subtitle } = props;
  const eyebrow = props.eyebrow as { text?: string; tone?: unknown } | undefined; // o binder já resolveu os dois
  const children = Array.isArray(props.children) ? (props.children as Child[]) : [];
  return (
    <header className="cd-hero" data-size={props.size === "cover" ? "cover" : "page"} data-decorated={props.decorated ? "true" : undefined}>
      {props.decorated ? <Shapes /> : null}
      {eyebrow?.text ? (
        <p className="cd-hero-eyebrow" data-tone={toneOf(eyebrow.tone)}>
          {eyebrow.text}
        </p>
      ) : null}
      {title || titleAccent ? (
        <h1 className="cd-hero-title" style={{ "--cd-longest": longestWord(title, titleAccent) } as CSSProperties}>
          {title}
          {title && titleAccent ? " " : null}
          {titleAccent ? <em>{titleAccent}</em> : null}
        </h1>
      ) : null}
      {subtitle ? (
        // A fonte de destaque aparece uma vez no topo diário: no trecho em destaque ou, sem ele, no subtítulo.
        <p className={`cd-hero-subtitle${titleAccent && props.size !== "cover" ? "" : " cd-display"}`}>
          {subtitle}
        </p>
      ) : null}
      {children.length ? (
        <div className="cd-hero-children">
          {children.map((child) => (typeof child === "string" ? buildChild(child) : buildChild(child.id, child.basePath)))}
        </div>
      ) : null}
    </header>
  );
});

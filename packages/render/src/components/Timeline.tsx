import { createComponentImplementation } from "@a2ui/react/v0_9";
import { useRenderOptions } from "../context";
import { formatDate } from "../format";
import { toneOf } from "../tones";
import { TimelineApi } from "./api";
import { hrefOf, textOf } from "./cells";
import { Chevron } from "./Chevron";

interface Item {
  at: string;
  title: string;
  description?: string;
  icon?: string;
  tone?: string;
  bullets?: string[];
  link?: unknown;
}

/** O conteúdo do item. Com destino, o link é um só, o da data com o título, e o nome dele termina no rótulo da ação. */
function Content({ item, href, label }: { item: Item; href?: string; label?: string }) {
  const heading = (
    <>
      <time className="cd-caption">{formatDate(item.at)}</time>
      {href ? " " : null}
      <strong>{item.title}</strong>
    </>
  );
  return (
    <>
      {href ? (
        <a className="cd-item-link" href={href}>
          {heading}
          {label ? (
            <>
              {" "}
              <span className="cd-visually-hidden">{label}</span>
            </>
          ) : null}
        </a>
      ) : (
        heading
      )}
      {item.description ? <p>{item.description}</p> : null}
      {item.bullets?.length ? (
        <ul>
          {item.bullets.map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

/** Linha do tempo, na ordem dos itens (o servidor ordena). O item com `link` é um alvo só, como o da `Table` em lista. */
export const Timeline = createComponentImplementation(TimelineApi, ({ props }) => {
  const { allowedOrigins } = useRenderOptions();
  const items = Array.isArray(props.items) ? (props.items as Item[]) : [];
  if (items.length === 0) return <p className="cd-empty">{props.emptyText ?? "Nada por aqui."}</p>;
  return (
    <ol className="cd-timeline">
      {items.map((item, index) => {
        const href = hrefOf(item.link, allowedOrigins);
        const label = textOf(item.link);
        return (
          <li key={`${item.at}-${index}`} className="cd-timeline-item" data-tone={toneOf(item.tone)} data-link={href ? "true" : undefined}>
            {href ? (
              <>
                <div className="cd-timeline-main">
                  <Content item={item} href={href} label={label} />
                </div>
                <span className="cd-item-action" aria-hidden="true">
                  {label}
                  <Chevron />
                </span>
              </>
            ) : (
              <Content item={item} />
            )}
          </li>
        );
      })}
    </ol>
  );
});

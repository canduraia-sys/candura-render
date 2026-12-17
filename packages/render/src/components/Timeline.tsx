import { createComponentImplementation } from "@a2ui/react/v0_9";
import { useRenderOptions } from "../context";
import { formatDate } from "../format";
import { toneOf } from "../tones";
import { TimelineApi } from "./api";
import { hrefOf, textOf } from "./cells";
import { Chevron } from "./Chevron";

interface Item {
  at?: string;
  marker?: string;
  badge?: { text?: string; tone?: string };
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
      {item.at ? <time className="cd-caption">{formatDate(item.at)}</time> : null}
      {item.at && href ? " " : null}
      <strong>{item.title}</strong>
      {item.badge?.text ? (
        <>
          {" "}
          <span className="cd-badge" data-tone={toneOf(item.badge.tone)}>
            {item.badge.text}
          </span>
        </>
      ) : null}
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

/** O item sem destino; com `marker` (a etapa de um processo), o número fica no lugar do ponto, fora da leitura de tela. */
function Plain({ item }: { item: Item }) {
  if (!item.marker) return <Content item={item} />;
  return (
    <>
      <span className="cd-timeline-marker" aria-hidden="true">
        {item.marker}
      </span>
      <div className="cd-timeline-main">
        <Content item={item} />
      </div>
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
          <li key={`${item.at ?? ""}-${index}`} className="cd-timeline-item" data-tone={toneOf(item.tone)} data-link={href ? "true" : undefined} data-marker={item.marker && !href ? "true" : undefined}>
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
              <Plain item={item} />
            )}
          </li>
        );
      })}
    </ol>
  );
});

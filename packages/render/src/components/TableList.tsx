/**
 * A `Table` em lista, a forma do contêiner estreito quando as colunas declaram `role`: um item por linha, e cada coluna no
 * lugar do papel dela. A coluna sem papel (ou com um que este app não conhece) sai como rótulo e valor. O valor vazio não
 * ocupa lugar, salvo o do título e o dos rótulos, que mostram o traço.
 */
import { Fragment, type ReactNode } from "react";
import { formatDate } from "../format";
import { Chevron } from "./Chevron";
import { Cell, hrefOf, textOf, type Column, type Row } from "./cells";

const ROLES: readonly (string | undefined)[] = ["leading", "title", "detail", "badge", "quote", "action"];
const DATE = /^(\d{2}\/\d{2})\/(\d{4})$/;

/** A data no quadro da esquerda: o dia e o mês em destaque, o ano embaixo. O texto continua "08/10/2026". */
function LeadingDate({ value }: { value: unknown }) {
  const text = formatDate(value);
  const [, day, year] = DATE.exec(text) ?? [];
  if (!day) return <>{text}</>;
  return (
    <time className="cd-item-date">
      <span>{day}</span>
      <span className="cd-visually-hidden">/</span>
      <span className="cd-item-year">{year}</span>
    </time>
  );
}

interface ItemProps {
  columns: readonly Column[];
  row: Row;
  allowedOrigins: readonly string[];
}

/**
 * Um item. Com destino na coluna `action`, o item inteiro é o alvo do toque: o link é um só, o do título, esticado sobre o
 * item (`cd-item-link`), e o nome dele junta o título ao rótulo da ação. Sem destino, o item não parece clicável.
 */
function Item({ columns, row, allowedOrigins }: ItemProps) {
  const filled = (role: Column["role"]) => columns.filter((column) => column.role === role && textOf(row[column.key]) !== undefined);
  const action = columns.find((column) => column.role === "action");
  const target = action && row[action.key];
  const href = hrefOf(target, allowedOrigins);
  const label = textOf(target);
  // Com o item inteiro tocável, o link de outra coluna ficaria debaixo dele: sai só o rótulo.
  const cell = (column: Column): ReactNode =>
    href && column.format === "link" ? textOf(row[column.key]) : <Cell column={column} value={row[column.key]} allowedOrigins={allowedOrigins} />;

  const title = columns.find((column) => column.role === "title");
  const titled = title !== undefined && textOf(row[title.key]) !== undefined;
  const badges = filled("badge");
  const details = filled("detail");
  const fields = columns.filter((column) => !ROLES.includes(column.role));
  // A etiqueta já ocupa a direita do item: o rótulo da ação fica só no nome do link.
  const labelled = !titled || !columns.some((column) => column.role === "badge");

  return (
    <li className="cd-item" data-link={href ? "true" : undefined}>
      {filled("leading").map((column) => (
        <div key={column.key} className="cd-item-leading">
          {column.format === "date" ? <LeadingDate value={row[column.key]} /> : cell(column)}
        </div>
      ))}
      <div className="cd-item-main">
        <div className="cd-item-head">
          {title ? (
            <div className="cd-item-title">
              {href && titled ? (
                <a className="cd-item-link" href={href}>
                  {cell(title)}
                  {label ? (
                    <>
                      {" "}
                      <span className="cd-visually-hidden">{label}</span>
                    </>
                  ) : null}
                </a>
              ) : (
                cell(title)
              )}
            </div>
          ) : null}
          {badges.map((column) => (
            <Fragment key={column.key}>{cell(column)}</Fragment>
          ))}
        </div>
        {details.length ? (
          <p className="cd-item-detail">
            {details.map((column, index) => (
              <Fragment key={column.key}>
                {index ? " · " : null}
                {cell(column)}
              </Fragment>
            ))}
          </p>
        ) : null}
        {filled("quote").map((column) => (
          <q key={column.key} className="cd-item-quote">
            {cell(column)}
          </q>
        ))}
        {fields.length ? (
          <dl className="cd-item-fields">
            {fields.map((column) => (
              <div key={column.key}>
                <dt>{column.label}</dt>
                <dd>{cell(column)}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
      {href && titled ? (
        <span className="cd-item-action" aria-hidden="true">
          {labelled ? label : null}
          <Chevron />
        </span>
      ) : href ? (
        <a className="cd-item-action cd-item-link" href={href}>
          {label}
          <Chevron />
        </a>
      ) : label ? (
        <span className="cd-item-action cd-link-disabled">{label}</span>
      ) : null}
    </li>
  );
}

export interface TableListProps {
  columns: readonly Column[];
  rows: readonly Row[];
  allowedOrigins: readonly string[];
}

export function TableList({ columns, rows, allowedOrigins }: TableListProps) {
  return (
    // O `role` é para o VoiceOver: no Safari, a lista sem marcador deixa de ser lista.
    <ul className="cd-list" role="list">
      {rows.map((row, index) => (
        <Item key={index} columns={columns} row={row} allowedOrigins={allowedOrigins} />
      ))}
    </ul>
  );
}

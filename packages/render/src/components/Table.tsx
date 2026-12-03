import { useMemo, useState } from "react";
import { createComponentImplementation } from "@a2ui/react/v0_9";
import { safeHref, useRenderOptions } from "../context";
import { formatDate, formatValue } from "../format";
import { toneOf } from "../tones";
import { TableApi } from "./api";

type Row = Record<string, unknown>;
interface Column {
  key: string;
  label: string;
  format?: "text" | "number" | "percent" | "date" | "badge" | "link";
  align?: "left" | "center" | "right";
  width?: "auto" | "narrow" | "wide";
}

function Cell({ column, value, allowedOrigins }: { column: Column; value: unknown; allowedOrigins: readonly string[] }) {
  switch (column.format) {
    case "number":
      return <>{formatValue(value, "number")}</>;
    case "percent":
      return <>{formatValue(value, "percent")}</>;
    case "date":
      return <>{formatDate(value)}</>;
    case "badge": {
      if (value === null || value === undefined || value === "") return <>—</>;
      const badge = typeof value === "object" && value !== null ? (value as { text?: unknown; tone?: unknown }) : { text: value };
      return (
        <span className="cd-badge" data-tone={toneOf(badge.tone)}>
          {String(badge.text ?? "")}
        </span>
      );
    }
    case "link": {
      const target = (value ?? {}) as { label?: string; href?: string };
      const href = safeHref(target.href, allowedOrigins);
      return href ? <a className="cd-link" href={href}>{target.label}</a> : <span className="cd-link-disabled">{target.label}</span>;
    }
    default:
      return <>{value === null || value === undefined ? "—" : String(value)}</>;
  }
}

const COLLATOR = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true });

/** O número do valor (número finito ou texto numérico simples); o resto é ausente. */
function numberOf(value: unknown): number | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  return typeof value === "string" && /^\s*-?\d+(\.\d+)?\s*$/.test(value) ? Number(value) : undefined;
}

/** O texto de ordem do valor: o `text` do badge e o `label` do link; vazio é ausente. */
function textOf(value: unknown): string | undefined {
  const raw = typeof value === "object" && value !== null ? ((value as { text?: unknown; label?: unknown }).text ?? (value as { label?: unknown }).label) : value;
  return raw === null || raw === undefined || raw === "" ? undefined : String(raw);
}

/**
 * Ordena as linhas pela chave do `sort`: numérica na coluna `number`/`percent` (o não numérico conta como ausente),
 * pelo locale no texto (`numeric`: "S2" antes de "S10"; badge pelo texto, link pelo rótulo); ausente por último.
 */
export function sortRows(rows: Row[], sort: { key: string; descending?: boolean }, columns: Column[]): Row[] {
  const numeric = columns.some((column) => column.key === sort.key && (column.format === "number" || column.format === "percent"));
  const direction = sort.descending ? -1 : 1;
  const keyOf = (row: Row): number | string | undefined => (numeric ? numberOf(row[sort.key]) : textOf(row[sort.key]));
  return [...rows].sort((a, b) => {
    const left = keyOf(a);
    const right = keyOf(b);
    if (left === undefined || right === undefined) return Number(left === undefined) - Number(right === undefined);
    const order = typeof left === "number" ? left - (right as number) : COLLATOR.compare(left, right as string);
    return order * direction;
  });
}

/** Tabela com formato por coluna, ordenação inicial (`sort`) e paginação (`pageSize`). */
export const Table = createComponentImplementation(TableApi, ({ props }) => {
  const { allowedOrigins } = useRenderOptions();
  const columns = props.columns as unknown as Column[];
  const [page, setPage] = useState(0);
  const rows = useMemo(() => {
    const all = Array.isArray(props.rows) ? (props.rows as Row[]) : [];
    const sort = props.sort as { key: string; descending?: boolean } | undefined;
    return sort ? sortRows(all, sort, columns) : [...all];
  }, [props.rows, props.sort, columns]);
  if (rows.length === 0) return <p className="cd-empty">{props.emptyText ?? "Sem dados."}</p>;
  const size = props.pageSize ?? rows.length;
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const visible = rows.slice(page * size, page * size + size);
  return (
    <div className="cd-card cd-table-wrap">
      <table className="cd-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} data-align={column.align ?? "left"} data-width={column.width ?? "auto"}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visible.map((row, index) => (
            <tr key={index}>
              {columns.map((column) => (
                <td key={column.key} data-align={column.align ?? "left"}>
                  <Cell column={column} value={row[column.key]} allowedOrigins={allowedOrigins} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {pages > 1 ? (
        <nav className="cd-pager">
          <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>
            Anterior
          </button>
          <span>
            {page + 1} / {pages}
          </span>
          <button type="button" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>
            Próxima
          </button>
        </nav>
      ) : null}
    </div>
  );
});

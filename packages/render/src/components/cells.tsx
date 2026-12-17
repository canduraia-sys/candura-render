/**
 * As células da `Table`, iguais na tabela (`Table.tsx`) e na lista (`TableList.tsx`): o valor conforme o `format` da
 * coluna, o texto dele (a ordenação, o nome do item) e o destino do link.
 */
import { safeHref } from "../context";
import { formatDate, formatValue } from "../format";
import { toneOf } from "../tones";

export type Row = Record<string, unknown>;

export interface Column {
  key: string;
  label: string;
  format?: "text" | "number" | "percent" | "date" | "badge" | "link";
  align?: "left" | "center" | "right";
  width?: "auto" | "narrow" | "wide";
  role?: "leading" | "title" | "detail" | "badge" | "quote" | "action";
}

/** O texto do valor: o `text` do badge e o `label` do link; vazio é ausente. */
export function textOf(value: unknown): string | undefined {
  const raw = typeof value === "object" && value !== null ? ((value as { text?: unknown; label?: unknown }).text ?? (value as { label?: unknown }).label) : value;
  return raw === null || raw === undefined || raw === "" ? undefined : String(raw);
}

/** O `href` que abre, da célula `link` (o servidor já trocou o `view` pelo link assinado). */
export function hrefOf(value: unknown, allowedOrigins: readonly string[]): string | undefined {
  return safeHref((value as { href?: unknown } | null | undefined)?.href, allowedOrigins);
}

export interface CellProps {
  column: Column;
  value: unknown;
  allowedOrigins: readonly string[];
}

export function Cell({ column, value, allowedOrigins }: CellProps) {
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
      const { label } = (value ?? {}) as { label?: string };
      const href = hrefOf(value, allowedOrigins);
      return href ? <a className="cd-link" href={href}>{label}</a> : <span className="cd-link-disabled">{label}</span>;
    }
    default:
      return <>{value === null || value === undefined ? "—" : String(value)}</>;
  }
}

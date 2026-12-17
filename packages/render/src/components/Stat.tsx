import { useId } from "react";
import { createComponentImplementation } from "@a2ui/react/v0_9";
import { formatValue, type ValueFormat } from "../format";
import { toneOf } from "../tones";
import { StatApi } from "./api";

const TREND_SYMBOL: Record<string, string> = { up: "▲", down: "▼", flat: "▬" };

/** A barra de medida da fração (0 a 1; fora disso, o limite), com o nome do rótulo do indicador. */
function Meter({ fraction, labelledBy }: { fraction: number; labelledBy: string }) {
  const percent = Math.min(1, Math.max(0, fraction)) * 100;
  return (
    <div className="cd-meter" role="meter" aria-labelledby={labelledBy} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)} aria-valuetext={`${Math.round(percent)}%`}>
      <div className="cd-meter-bar" style={{ width: `${percent}%` }} />
    </div>
  );
}

/**
 * Indicador: rótulo, valor formatado, variação com tendência, barra de medida (`progress`) e legenda; o tom colore a
 * variação. Com `emphasis: "solid"`, o cartão é cheio da cor do tom, para o indicador principal.
 */
export const Stat = createComponentImplementation(StatApi, ({ props }) => {
  const labelId = useId();
  const tone = toneOf(props.tone);
  const trend = typeof props.trend === "string" ? TREND_SYMBOL[props.trend] : undefined;
  const fraction = typeof props.progress === "number" && Number.isFinite(props.progress) ? props.progress : undefined;
  return (
    <div className="cd-card cd-stat" data-tone={tone} data-emphasis={props.emphasis === "solid" ? "solid" : undefined}>
      <span id={fraction === undefined ? undefined : labelId} className="cd-stat-label">
        {props.label}
      </span>
      <strong className="cd-stat-value">{formatValue(props.value, (props.format ?? "number") as ValueFormat, props.unit)}</strong>
      {props.delta || trend ? (
        <span className="cd-stat-delta cd-tone-text">
          {trend ? `${trend} ` : ""}
          {props.delta}
        </span>
      ) : null}
      {fraction === undefined ? null : <Meter fraction={fraction} labelledBy={labelId} />}
      {props.caption ? <span className="cd-caption">{props.caption}</span> : null}
    </div>
  );
});

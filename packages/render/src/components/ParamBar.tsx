import { useEffect, useId, useState } from "react";
import { createComponentImplementation } from "@a2ui/react/v0_9";
import { useRenderOptions, type ParamValues } from "../context";
import { ParamBarApi } from "./api";

type Value = string | number | boolean;

interface Field {
  name: string;
  label?: string;
  type: "string" | "integer" | "number" | "boolean" | "date";
  required?: boolean;
  value?: Value | null;
  options?: { label: string; value: Value }[];
  display?: "field" | "chips";
  clears?: string[];
}

const ID = (name: string) => `cd-param-${name}`;
const isChips = (field: Field) => field.display === "chips" && Boolean(field.options?.length);
const isSet = (value: unknown) => value !== null && value !== undefined && value !== "";

function coerce(field: Field, raw: string): Value | null {
  if (raw === "") return null;
  if (field.type === "integer" || field.type === "number") return Number(raw);
  if (field.type === "boolean") return raw === "true";
  return raw;
}

/**
 * O campo em botões que tem a alternativa às opções: o primeiro `chips` com `clears` presentes na barra. Os campos da
 * alternativa saem da linha comum e vão para o formulário dele.
 */
function alternativeOf(fields: readonly Field[]): { owner: Field; members: Field[] } | undefined {
  for (const owner of fields.filter(isChips)) {
    const members = fields.filter((field) => owner.clears?.includes(field.name));
    if (members.length) return { owner, members };
  }
  return undefined;
}

interface InputProps {
  field: Field;
  value: unknown;
  disabled?: boolean;
  /** No formulário da alternativa, todos são pedidos: ela é aplicada de uma vez. */
  required?: boolean;
  onChange: (raw: string) => void;
}

function Input({ field, value, disabled, required, onChange }: InputProps) {
  const id = ID(field.name);
  const text = isSet(value) ? String(value) : "";
  const common = { id, name: field.name, disabled, required, value: text };
  return (
    <label htmlFor={id} className="cd-param">
      <span>
        {field.label ?? field.name}
        {field.required ? " *" : ""}
      </span>
      {field.options?.length ? (
        <select {...common} onChange={(e) => onChange(e.target.value)}>
          {text === "" ? <option value="">Escolha…</option> : null}
          {field.options.map((option) => (
            <option key={String(option.value)} value={String(option.value)}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          {...common}
          type={field.type === "date" ? "date" : field.type === "integer" || field.type === "number" ? "number" : "text"}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </label>
  );
}

/**
 * Barra de parâmetros: cada escolha (ou o botão `submit`) pede um novo GET da mesma rota com a query alterada. O campo
 * `chips` mostra as opções em botões. Escolher num campo com `clears` esvazia os que ele cita; com `chips`, eles ficam
 * atrás do botão "Outro período", num formulário que só vale ao ser aplicado, e nenhuma opção fica marcada enquanto um
 * deles tem valor. A surface nova monta outra barra: o foco volta ao controle que pediu.
 */
export const ParamBar = createComponentImplementation(ParamBarApi, ({ props }) => {
  const { onParams, focusBack } = useRenderOptions();
  const fields = props.params as unknown as Field[];
  const [values, setValues] = useState<ParamValues>(() => Object.fromEntries(fields.map((f) => [f.name, f.value ?? null])));
  /** O rascunho da alternativa; `undefined` com o formulário fechado. */
  const [draft, setDraft] = useState<ParamValues>();
  const form = useId();
  const alternative = alternativeOf(fields);
  const disabled = props.disabled ?? false;

  useEffect(() => {
    const id = focusBack?.current;
    if (!id) return;
    focusBack.current = undefined;
    if (document.activeElement === document.body) document.getElementById(id)?.focus({ preventScroll: true });
  }, [focusBack]);

  const apply = (next: ParamValues, focus = document.activeElement?.id) => {
    if (focusBack) focusBack.current = focus;
    onParams?.(next);
  };
  const choose = (field: Field, value: Value | null) => {
    const cleared = Object.fromEntries((field.clears ?? []).map((name) => [name, null]));
    const next = { ...values, ...cleared, [field.name]: value };
    setValues(next);
    if (alternative?.owner === field) setDraft(undefined);
    if (!props.submit) apply(next);
  };

  const chips = (field: Field) => {
    const members = alternative?.owner === field ? alternative.members : [];
    const aside = (field.clears ?? []).some((name) => isSet(values[name]));
    const toggle = `${ID(field.name)}-outro`;
    return (
      <div key={field.name} className="cd-chips" role="group" aria-label={field.label ?? field.name}>
        {field.options!.map((option, index) => (
          <button
            key={String(option.value)}
            id={`${ID(field.name)}-${index}`}
            type="button"
            className="cd-chip"
            disabled={disabled}
            aria-pressed={!aside && values[field.name] === option.value}
            onClick={() => choose(field, option.value)}
          >
            {option.label}
          </button>
        ))}
        {members.length ? (
          <button
            id={toggle}
            type="button"
            className="cd-chip"
            disabled={disabled}
            aria-pressed={aside}
            aria-expanded={draft !== undefined}
            aria-controls={draft ? form : undefined}
            onClick={() => setDraft(draft ? undefined : Object.fromEntries(members.map(({ name }) => [name, values[name] ?? null])))}
          >
            {members.every(({ type }) => type === "date") ? "Outro período" : "Outros valores"}
          </button>
        ) : null}
        {draft && members.length ? (
          <div id={form} className="cd-chips-form">
            {members.map((member) => (
              <Input
                key={member.name}
                field={member}
                value={draft[member.name]}
                disabled={disabled}
                required
                onChange={(raw) => setDraft({ ...draft, [member.name]: coerce(member, raw) })}
              />
            ))}
            {props.submit ? null : <button type="submit">Aplicar</button>}
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <form
      className="cd-parambar"
      aria-disabled={disabled}
      onSubmit={(event) => {
        event.preventDefault();
        const next = { ...values, ...draft };
        setValues(next);
        // Depois de aplicar, o formulário volta fechado: o foco fica no botão que o abre.
        apply(next, draft && alternative ? `${ID(alternative.owner.name)}-outro` : undefined);
      }}
    >
      {fields.map((field) => {
        if (isChips(field)) return chips(field);
        if (alternative?.members.includes(field)) return null;
        return <Input key={field.name} field={field} value={values[field.name]} disabled={disabled} onChange={(raw) => choose(field, coerce(field, raw))} />;
      })}
      {props.submit && !disabled ? <button type="submit">{props.submit}</button> : null}
    </form>
  );
});

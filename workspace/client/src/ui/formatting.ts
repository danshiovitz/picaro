import type { AnnotatedValue } from "../types";

export function esc(value: unknown) {
  return String(value).replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ]!,
  );
}

export function capitalize(str: string) {
  const [first, ...rest] = [...str];
  return first ? first.toUpperCase() + rest.join("") : "";
}

export function isAnnotatedValue(value: unknown): value is AnnotatedValue {
  return Boolean(
    value &&
    typeof value === "object" &&
    "finalValue" in value &&
    "baseValue" in value &&
    "modifierValues" in value,
  );
}

export function finalValue(value: number | AnnotatedValue) {
  return typeof value === "number" ? value : value.finalValue;
}

export function annotatedValueTooltip(value: AnnotatedValue) {
  return [
    `${value.baseValue.value} base value from ${value.baseValue.text}`,
    ...value.modifierValues.map(
      (modifier) =>
        `${modifier.value >= 0 ? "+" : ""}${modifier.value} ${modifier.text}`,
    ),
    `=${value.finalValue} final`,
  ].join("\n");
}

export function renderAnnotatedValue(value: AnnotatedValue, showSign = false) {
  const display =
    showSign && value.finalValue >= 0
      ? `+${value.finalValue}`
      : value.finalValue;
  return `<span class="annotated-value" title="${esc(annotatedValueTooltip(value))}">${esc(display)}</span>`;
}

export function renderEntityValue(value: unknown) {
  if (isAnnotatedValue(value)) return renderAnnotatedValue(value);
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  )
    return esc(value);
  if (value == null) return "";
  return esc(JSON.stringify(value));
}

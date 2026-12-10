import type { AvailableSpecialAction } from "../types";

export interface SpecialActionButtonOptions {
  targetHex?: string;
  targetName?: string;
  entityId?: string;
}

export function renderSpecialActionButton(
  action: AvailableSpecialAction,
  esc: (value: unknown) => string,
  disabled: boolean,
  options: SpecialActionButtonOptions = {},
) {
  const attrs = [
    `class="special-action-button special-action-link"`,
    `type="button"`,
    `data-special-action-id="${esc(action.id)}"`,
    (options.entityId ?? action.entityId)
      ? `data-special-action-entity-id="${esc(options.entityId ?? action.entityId)}"`
      : "",
    options.targetHex
      ? `data-special-action-target-hex="${esc(options.targetHex)}"`
      : "",
    options.targetName
      ? `data-special-action-target-name="${esc(options.targetName)}"`
      : "",
    disabled ? "disabled" : "",
  ]
    .filter(Boolean)
    .join(" ");
  return `<button ${attrs}>${esc(action.name)}</button>`;
}

import { getField } from "../entity";
import { SCHEMAS, resolveSchemaFields } from "../schemas";
import type { Condition, Item } from "../types";

export function renderEntityPopup(
  entity: Item | Condition,
  esc: (value: unknown) => string,
  renderValue: (value: unknown) => string,
  valueEquals: (a: unknown, b: unknown) => boolean,
) {
  const schemaId =
    entity.schemaId ?? ("duration" in entity ? "condition" : "item");
  const fields = resolveSchemaFields(SCHEMAS, schemaId);
  const title = getField(entity, "name") || "Entity";
  const header: string[] = [];
  const body: string[] = [];
  if (schemaId === "item" && getField(entity as Item, "is_artifact"))
    header.push(`<div class="entity-popup-subtitle">Artifact</div>`);
  if (schemaId === "condition") {
    const duration = Number(getField(entity as Condition, "duration"));
    if (duration !== 0)
      header.push(
        `<div class="entity-popup-subtitle">Duration: ${esc(duration)} turn${duration === 1 ? "" : "s"}</div>`,
      );
  }
  body.push(`<p class="entity-popup-id">id ${esc(entity.id)}</p>`);
  for (const [fieldName, field] of Object.entries(fields)) {
    if (fieldName === "name") continue;
    const value = (entity as Record<string, unknown>)[fieldName];
    if (value === undefined || valueEquals(value, field.defaultValue)) continue;
    if (schemaId === "item" && fieldName === "speed_boost")
      body.push(
        `<p class="entity-popup-ability">Speed bonus: ${esc(`${Number(value) >= 0 ? "+" : ""}${Number(value)}`)}</p>`,
      );
    else if (schemaId === "item" && fieldName === "is_artifact") continue;
    else if (schemaId === "item" && fieldName === "use_function")
      body.push(
        `<p class="entity-popup-ability">Use function: ${esc(value)}</p>`,
      );
    else if (schemaId === "condition" && fieldName === "duration") continue;
    else {
      const label = fieldName
        .split("_")
        .join(" ")
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
      body.push(
        `<p class="entity-popup-ability">${esc(label)}: ${renderValue(value)}</p>`,
      );
    }
  }
  return `<div class="entity-popup-header"><h3 class="entity-popup-title">${esc(title)}</h3>${header.join("")}</div><div class="entity-popup-body">${body.join("")}</div>`;
}

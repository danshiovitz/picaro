import { getField } from "../../entity";
import { resolveSchemaFields, SCHEMAS } from "../../schemas";
import type { Condition, Entity, Item, PlayerEntity } from "../../types";

export function displayEntityName(entity: Entity) {
  return getField(entity, "name") || entity.id;
}

export function renderItemDetails(
  entity: Item | Condition,
  esc: (value: unknown) => string,
  renderValue: (value: unknown) => string,
  valueEquals: (a: unknown, b: unknown) => boolean,
) {
  const schemaId =
    entity.schemaId ?? ("duration" in entity ? "condition" : "item");
  const fields = resolveSchemaFields(SCHEMAS, schemaId);
  const lines: string[] = [];
  for (const [fieldName, field] of Object.entries(fields)) {
    if (fieldName === "name") continue;
    const value = (entity as Record<string, unknown>)[fieldName];
    if (value === undefined || valueEquals(value, field.defaultValue)) continue;
    if (schemaId === "item" && fieldName === "speed_boost")
      lines.push(
        `<p class="entity-popup-ability">Speed bonus: ${esc(`${Number(value) >= 0 ? "+" : ""}${Number(value)}`)}</p>`,
      );
    else if (schemaId === "item" && fieldName === "is_artifact") continue;
    else if (schemaId === "item" && fieldName === "use_function")
      lines.push(
        `<p class="entity-popup-ability">Use function: ${esc(value)}</p>`,
      );
    else if (schemaId === "condition" && fieldName === "duration") continue;
    else
      lines.push(
        `<p class="entity-popup-ability">${esc(
          fieldName
            .split("_")
            .join(" ")
            .replace(/\b\w/g, (ch) => ch.toUpperCase()),
        )}: ${renderValue(value)}</p>`,
      );
  }
  return lines.join("");
}

export function itemLocation(
  entity: Item,
  store: { entities: Map<string, Entity> },
) {
  const location = (entity as { location?: string }).location;
  const heldBy = [...store.entities.values()].find(
    (candidate) =>
      candidate.schemaId === "player" &&
      (candidate as unknown as PlayerEntity).inventory.some(
        (item) => item.id === entity.id,
      ),
  ) as PlayerEntity | undefined;
  const parts: string[] = [];
  if (location) parts.push(`hex ${location}`);
  if (heldBy) parts.push(`held by ${heldBy.name}`);
  return parts.length ? parts.join(", ") : "Lost";
}

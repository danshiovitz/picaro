import { entityEntries } from "../../entity";
import type {
  AnnotatedValue,
  Condition,
  Item,
  PlayerEntity,
} from "../../types";

export interface CharacterRenderHelpers {
  esc(value: unknown): string;
  finalValue(value: number | AnnotatedValue): number;
  renderValue(value: unknown): string;
  renderSpecialAction(
    action: unknown,
    options: { targetName?: string; entityId?: string },
  ): string;
}

export function renderResources(
  resourceTypes: string[],
  resources: Record<string, number>,
  hideZero: boolean,
  esc: CharacterRenderHelpers["esc"],
) {
  const visible = resourceTypes.filter(
    (type) => !hideZero || (resources[type] ?? 0) > 0,
  );
  return visible.length
    ? `<ul class="resource-list">${visible.map((type) => `<li>${esc(type)}: ${esc(resources[type])}</li>`).join("")}</ul>`
    : `<p class="resource-empty">None</p>`;
}

export function renderInventory(
  items: Item[],
  specialActions: Array<{ type: string; entityId?: string }>,
  helpers: CharacterRenderHelpers,
) {
  const byId = new Map<string, typeof specialActions>();
  for (const action of specialActions) {
    if (action.type !== "item" || !action.entityId) continue;
    const list = byId.get(action.entityId) ?? [];
    list.push(action);
    byId.set(action.entityId, list);
  }
  return items.length
    ? `<ul class="inventory-list">${items
        .map((item) => {
          const actions = byId.get(item.id) ?? [];
          const actionHtml = actions.length
            ? ` ${actions.map((action) => helpers.renderSpecialAction(action, { targetName: item.name, entityId: item.id })).join(" ")}`
            : "";
          return `<li class="inventory-entry" data-inventory-entity-id="${helpers.esc(item.id)}"><span class="inventory-entry-name">${helpers.esc(item.name)}</span>${actionHtml}</li>`;
        })
        .join("")}</ul>`
    : `<p class="inventory-empty">None</p>`;
}

export function renderConditions(
  conditions: Condition[],
  esc: CharacterRenderHelpers["esc"],
) {
  return conditions.length
    ? `<ul class="condition-list">${conditions.map((condition) => `<li class="condition-entry" data-condition-entity-id="${esc(condition.id)}"><span class="condition-entry-name">${esc(condition.name)}</span> <span class="condition-entry-duration">(${esc(condition.duration)} turn${condition.duration === 1 ? "" : "s"})</span></li>`).join("")}</ul>`
    : `<p class="condition-empty">None</p>`;
}

export function renderSkills(
  skills: Record<string, number | AnnotatedValue> | undefined,
  skillXp: Record<string, number> | undefined,
  hideZero: boolean,
  helpers: CharacterRenderHelpers,
) {
  const visible = Object.entries(skills ?? {})
    .sort(([a], [b]) => a.localeCompare(b))
    .filter(([, value]) => !hideZero || helpers.finalValue(value) !== 0);
  return visible.length
    ? `<ul class="skill-list">${visible
        .map(([name, value]) => {
          const xp = skillXp?.[name] ?? 0;
          const thresholds = [0, 10, 30, 50, 75, 100, 130];
          let level = 0;
          for (const threshold of thresholds) if (xp >= threshold) level++;
          level = Math.max(0, level - 1);
          const current =
            thresholds[level] ?? thresholds[thresholds.length - 1];
          const next = thresholds[level + 1];
          const fill =
            next && next > current ? (xp - current) / (next - current) : 1;
          const text = next ? `${xp}/${next}` : `${xp}/${current}+`;
          return `<li class="skill-row"><div class="skill-top-row"><span class="skill-name">${helpers.esc(name)}</span><span class="skill-value">${helpers.renderValue(value)}</span></div><div class="skill-bottom-row"><span class="skill-bar" aria-hidden="true"><span class="skill-bar-fill" style="width: ${Math.round(Math.max(0, Math.min(1, fill)) * 100)}%"></span></span><span class="skill-xp-text">${helpers.esc(text)}</span></div></li>`;
        })
        .join("")}</ul>`
    : `<p class="skill-empty">None</p>`;
}

export function renderExtraFields(
  entity: PlayerEntity,
  esc: CharacterRenderHelpers["esc"],
  renderValue: CharacterRenderHelpers["renderValue"],
) {
  const known = new Set([
    "id",
    "schemaId",
    "data",
    "name",
    "job",
    "icon",
    "claimIcon",
    "curHealth",
    "maxHealth",
    "curLuck",
    "maxLuck",
    "speed",
    "gold",
    "reputation",
    "turns",
    "location",
    "resources",
    "inventory",
    "conditions",
    "skill_xp",
    "skills",
  ]);
  const extra = entityEntries(entity)
    .filter(([key]) => !known.has(key))
    .sort(([a], [b]) => a.localeCompare(b));
  return extra.length
    ? `<ul class="extra-fields-list">${extra.map(([key, value]) => `<li><span class="extra-field-name">${esc(key)}</span>: <span class="extra-field-value">${renderValue(value)}</span></li>`).join("")}</ul>`
    : `<p class="extra-fields-empty">None</p>`;
}

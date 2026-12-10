import { EffectType } from "../types";
import type { AnnotatedValue, Effect, Notification } from "../types";
import { labelForEffectType } from "./effect-registry";

function esc(value: unknown) {
  return String(value).replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ]!,
  );
}

export function renderAnnotatedValue(value: AnnotatedValue, showSign = false) {
  const display =
    showSign && value.finalValue >= 0
      ? `+${value.finalValue}`
      : value.finalValue;
  const lines = [
    `${value.baseValue.value} base value from ${value.baseValue.text}`,
    ...value.modifierValues.map(
      (m) => `${m.value >= 0 ? "+" : ""}${m.value} ${m.text}`,
    ),
    `=${value.finalValue} final`,
  ];
  return `<span class="annotated-value" title="${esc(lines.join("\n"))}">${esc(display)}</span>`;
}

export async function renderEffectText(
  effect: Effect,
  resolveEntityName?: (
    id: string,
  ) => Promise<string | undefined> | string | undefined,
) {
  if (effect.type === EffectType.SkillXp) {
    const value = effect.annotatedValue
      ? renderAnnotatedValue(effect.annotatedValue, true)
      : `${effect.amount >= 0 ? "+" : "-"}${Math.abs(effect.amount)}`;
    return `${value} ${esc(effect.skill)} xp`;
  }
  if ("annotatedValue" in effect && effect.annotatedValue && "amount" in effect)
    return `${renderAnnotatedValue(effect.annotatedValue, true)} ${labelForEffectType(effect.type)}`;
  if (effect.type === EffectType.RemoveItems) {
    const names = await Promise.all(
      effect.itemIds.map(async (id) => (await resolveEntityName?.(id)) ?? id),
    );
    return `Removed: ${names.join(", ") || "none"}`;
  }
  if (effect.type === EffectType.GainRandomItem)
    return `Gained: ${effect.itemId ? ((await resolveEntityName?.(effect.itemId)) ?? effect.itemId) : "a random item"}`;
  if (effect.type === EffectType.RemoveRandomItem)
    return `Removed: ${effect.itemId ? ((await resolveEntityName?.(effect.itemId)) ?? effect.itemId) : "a random item"}`;
  if (effect.type === EffectType.AddTableauCard) return "Added tableau card";
  if (effect.type === EffectType.RefreshTableau) return "Refreshed tableau";
  if (effect.type === EffectType.Teleport)
    return `Teleported to: ${effect.centerHex}`;
  if (effect.type === EffectType.CreateFaction)
    return `Created faction: ${effect.name}`;
  if (effect.type === EffectType.MoveFaction)
    return `Advanced faction: ${(await resolveEntityName?.(effect.factionId)) ?? effect.factionId}`;
  if (effect.type === EffectType.ChangeJob) return `Job now: ${effect.name}`;
  if (effect.type === EffectType.AddLog)
    return `${effect.level.toUpperCase()} log: ${effect.content}`;
  if ("amount" in effect)
    return `${effect.amount >= 0 ? "+" : "-"}${Math.abs(effect.amount)} ${labelForEffectType(effect.type)}`;
  return labelForEffectType(effect.type);
}

export async function renderActivityLines(
  result: Notification,
  resolveEntityName?: (
    id: string,
  ) => Promise<string | undefined> | string | undefined,
) {
  const lines = result.flavorText
    ? result.flavorText.split(/\n+/).filter(Boolean).map(esc)
    : [];
  if (result.effects?.length)
    lines.push(
      ...(await Promise.all(
        result.effects.map((effect) =>
          renderEffectText(effect, resolveEntityName),
        ),
      )),
    );
  if (!lines.length) lines.push("Action Complete");
  return lines;
}

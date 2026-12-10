import { EffectType } from "../types";
import type { Effect, PlayerEntity } from "../types";
import type { GameStore } from "../cache/game-store";

export interface EffectFormatContext {
  resolveEntityName?: (
    id: string,
  ) => Promise<string | undefined> | string | undefined;
}

export interface AffordabilityContext {
  player: PlayerEntity;
  store: GameStore;
}

export interface EffectDefinition {
  label: string;
  formatCost?: (
    effect: Effect,
    context: EffectFormatContext,
  ) => string | Promise<string>;
  formatResult?: (
    effect: Effect,
    context: EffectFormatContext,
  ) => string | Promise<string>;
  canAfford?: (effect: Effect, context: AffordabilityContext) => boolean;
  freeform?: boolean;
}

const labels: Record<string, string> = {
  [EffectType.FreeXp]: "XP",
  [EffectType.ControlledTeleport]: "Teleport",
  [EffectType.Teleport]: "Teleport",
  [EffectType.GainRandomItem]: "Item",
  [EffectType.RemoveRandomItem]: "Item",
  [EffectType.AddTableauCard]: "Tableau Card",
  [EffectType.RefreshTableau]: "Tableau Refresh",
  [EffectType.ChangeJob]: "Job Change",
  [EffectType.ClockSegment]: "Clock Segment",
  remove_item: "Item",
};

export const EFFECT_DEFINITIONS: Partial<Record<EffectType, EffectDefinition>> =
  Object.fromEntries(
    Object.values(EffectType).map((type) => [
      type,
      { label: labels[type] ?? capitalize(type) },
    ]),
  ) as Partial<Record<EffectType, EffectDefinition>>;

function capitalize(value: string) {
  return value ? value[0].toUpperCase() + value.slice(1) : value;
}

export function effectDefinition(effect: Effect): EffectDefinition {
  return EFFECT_DEFINITIONS[effect.type] ?? { label: capitalize(effect.type) };
}

export function labelForEffectType(type: EffectType | string) {
  return (
    labels[type] ??
    EFFECT_DEFINITIONS[type as EffectType]?.label ??
    capitalize(type)
  );
}

export function effectCostText(effect: Effect): string {
  switch (effect.type) {
    case EffectType.Resource:
      return `${labelForEffectType(effect.type)} (${effect.resourceType})`;
    case EffectType.ClockSegment:
      return `${effect.amount >= 0 ? "Fill" : "Empty"} clock (${effect.clockId})`;
    case EffectType.ControlledTeleport:
      return `${labelForEffectType(effect.type)} (radius ${effect.radius})`;
    case EffectType.Teleport:
      return `${labelForEffectType(effect.type)} (radius ${effect.radius} of ${effect.centerHex})`;
    case EffectType.SkillXp:
      return `xp for ${effect.skill}${effect.newLevel ? ` (now level ${effect.newLevel})` : ""}`;
    case EffectType.RemoveItems:
      return `Remove items (${effect.itemIds.join(", ") || "none"})`;
    case EffectType.GainRandomItem:
      return "Gain a random item";
    case EffectType.RemoveRandomItem:
      return "Remove a random item";
    case EffectType.AddTableauCard:
      return "Add a tableau card";
    case EffectType.RefreshTableau:
      return "Refresh the tableau";
    case EffectType.CreateFaction:
      return `Create faction: ${effect.name}`;
    case EffectType.MoveFaction:
      return "Advance a faction";
    case EffectType.ChangeJob:
      return "Change job";
    default:
      return labelForEffectType(effect.type);
  }
}

export function canAffordEffect(effect: Effect, context: AffordabilityContext) {
  const { player, store } = context;
  switch (effect.type) {
    case EffectType.FreeXp:
    case EffectType.GainRandomItem:
      return false;
    case EffectType.Gold:
      return player.gold + effect.amount >= 0;
    case EffectType.Reputation:
      return player.reputation + effect.amount >= 0;
    case EffectType.Health:
      return player.curHealth + effect.amount >= 0;
    case EffectType.Turns:
      return player.turns + effect.amount >= 0;
    case EffectType.Luck:
      return player.curLuck + effect.amount >= 0;
    case EffectType.Resource:
      return (player.resources[effect.resourceType] ?? 0) + effect.amount >= 0;
    case EffectType.ClockSegment: {
      const clock = store.clocks.get(effect.clockId);
      return Boolean(
        clock &&
        clock.currentValue + effect.amount >= 0 &&
        clock.currentValue + effect.amount <= clock.maxValue,
      );
    }
    case EffectType.SkillXp:
      return (player.skill_xp[effect.skill] ?? 0) + effect.amount >= 0;
    case EffectType.RemoveItems: {
      const ids = new Set<string>();
      for (const item of player.inventory as Array<{ id: string }>)
        ids.add(item.id);
      return effect.itemIds.every((id) => ids.has(id));
    }
    case EffectType.RemoveRandomItem:
      return player.inventory.length > 0;
    default:
      return true;
  }
}

export function canAffordEffects(
  effects: Effect[],
  context: AffordabilityContext,
) {
  for (const effect of effects) {
    if (!canAffordEffect(effect, context)) return false;
  }
  return true;
}

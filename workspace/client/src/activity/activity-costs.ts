import { EffectType } from "../types";
import type { Effect, Item, PlayerEntity } from "../types";
import type { GameStore } from "../cache/game-store";

export function formatEffectCost(
  effect: Effect,
  label: (type: string) => string,
) {
  if (effect.type === EffectType.Resource)
    return `${label(effect.type)} (${effect.resourceType})`;
  if (effect.type === EffectType.ClockSegment)
    return `${effect.amount >= 0 ? "Fill" : "Empty"} clock (${effect.clockId})`;
  if (effect.type === EffectType.ControlledTeleport)
    return `${label(effect.type)} (radius ${effect.radius})`;
  if (effect.type === EffectType.Teleport)
    return `${label(effect.type)} (radius ${effect.radius} of ${effect.centerHex})`;
  if (effect.type === EffectType.SkillXp)
    return `xp for ${effect.skill}${effect.newLevel ? ` (now level ${effect.newLevel})` : ""}`;
  if (effect.type === EffectType.RemoveItems)
    return `Remove items (${effect.itemIds.join(", ") || "none"})`;
  if (effect.type === EffectType.GainRandomItem) return "Gain a random item";
  if (effect.type === EffectType.RemoveRandomItem)
    return "Remove a random item";
  if (effect.type === EffectType.AddTableauCard) return "Add a tableau card";
  if (effect.type === EffectType.RefreshTableau) return "Refresh the tableau";
  if (effect.type === EffectType.CreateFaction)
    return `Create faction: ${effect.name}`;
  if (effect.type === EffectType.MoveFaction) return "Advance a faction";
  if (effect.type === EffectType.ChangeJob) return "Change job";
  return label(effect.type);
}

export function formatEffects(
  effects: Effect[],
  label: (type: string) => string,
) {
  return effects.length
    ? effects
        .map((effect) => {
          const freeform = [
            EffectType.RemoveItems,
            EffectType.ControlledTeleport,
            EffectType.Teleport,
            EffectType.RemoveRandomItem,
            EffectType.GainRandomItem,
            EffectType.AddTableauCard,
            EffectType.RefreshTableau,
            EffectType.CreateFaction,
            EffectType.MoveFaction,
            EffectType.ChangeJob,
            EffectType.AddLog,
          ].includes(effect.type);
          const amount =
            "amount" in effect
              ? (("annotatedValue" in effect &&
                  effect.annotatedValue?.finalValue) ??
                effect.amount)
              : "";
          return freeform
            ? formatEffectCost(effect, label)
            : `${amount} ${formatEffectCost(effect, label)}`;
        })
        .join(", ")
    : "none";
}

export function canAffordEffects(
  player: PlayerEntity,
  effects: Effect[],
  store: GameStore,
) {
  for (const effect of effects) {
    switch (effect.type) {
      case EffectType.FreeXp:
      case EffectType.GainRandomItem:
        return false;
      case EffectType.Gold:
        if (player.gold + effect.amount < 0) return false;
        break;
      case EffectType.Reputation:
        if (player.reputation + effect.amount < 0) return false;
        break;
      case EffectType.Health:
        if (player.curHealth + effect.amount < 0) return false;
        break;
      case EffectType.Turns:
        if (player.turns + effect.amount < 0) return false;
        break;
      case EffectType.Luck:
        if (player.curLuck + effect.amount < 0) return false;
        break;
      case EffectType.Resource:
        if ((player.resources[effect.resourceType] ?? 0) + effect.amount < 0)
          return false;
        break;
      case EffectType.ClockSegment: {
        const clock = store.clocks.get(effect.clockId);
        if (
          !clock ||
          clock.currentValue + effect.amount < 0 ||
          clock.currentValue + effect.amount > clock.maxValue
        )
          return false;
        break;
      }
      case EffectType.SkillXp:
        if ((player.skill_xp[effect.skill] ?? 0) + effect.amount < 0)
          return false;
        break;
      case EffectType.RemoveItems: {
        const ids = new Set<string>(
          (player.inventory as Item[]).map((item) => item.id),
        );
        if (!effect.itemIds.every((id) => ids.has(id))) return false;
        break;
      }
      case EffectType.RemoveRandomItem:
        if (!player.inventory.length) return false;
        break;
      default:
        break;
    }
  }
  return true;
}

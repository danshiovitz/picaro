import { hexDistance } from "@common/hexmap.js";
import type {
  AvailableSpecialAction,
  PlayerEntity,
  SpecialAction,
  Token,
  Item,
} from "../types";
import type { GameStore } from "../cache/game-store";
import { finalValue } from "../ui/formatting";
import { RuleScope } from "../types";

export function nearestActionLocation(
  locations: string[] | undefined,
  currentLocation: string,
  store: GameStore,
): string | undefined {
  if (!locations?.length) return undefined;
  const origin = store.hexes.get(currentLocation);
  if (!origin) return locations[0];
  let best: { name: string; distance: number } | undefined;
  for (const name of locations) {
    const hex = store.hexes.get(name);
    if (!hex) continue;
    const distance = hexDistance(origin, hex);
    if (!best || distance < best.distance) best = { name, distance };
  }
  return best?.name;
}

export function actionTitle(
  action: SpecialAction,
  targetName?: string,
): string {
  if (!targetName) return `Perform ${action.name}?`;
  if (action.type === RuleScope.NearbyEntity)
    return `Perform ${action.name} with ${targetName}?`;
  if (action.type === RuleScope.Item)
    return `Perform ${action.name} on ${targetName}?`;
  if (action.locations?.length)
    return `Perform ${action.name} in hex ${targetName}?`;
  return `Perform ${action.name} on ${targetName}?`;
}

export function targetNameForAction(
  action: AvailableSpecialAction,
  player: PlayerEntity,
  store: GameStore,
): string | undefined {
  if (!action.entityId) return undefined;
  if (action.type === RuleScope.Item)
    return (player.inventory as Item[]).find(
      (item) => item.id === action.entityId,
    )?.name;
  if (action.type === RuleScope.NearbyEntity)
    return (
      (store.entity(action.entityId) as Token | undefined)?.name ??
      action.entityId
    );
  return undefined;
}

export function actionsAtHex(
  actions: AvailableSpecialAction[],
  hexName: string,
): AvailableSpecialAction[] {
  return actions.filter(
    (action) =>
      action.type === RuleScope.General && action.locations?.includes(hexName),
  );
}

export function nearbyEntityGroups(
  actions: AvailableSpecialAction[],
  hexName: string,
  store: GameStore,
): Array<{
  entityId: string;
  name: string;
  actions: AvailableSpecialAction[];
}> {
  const hex = store.hexes.get(hexName);
  if (!hex) return [];
  const groups = new Map<
    string,
    { entityId: string; name: string; actions: AvailableSpecialAction[] }
  >();
  for (const entity of store.tokensForHex(hex.name)) {
    const entityActions = actions.filter(
      (action) =>
        action.type === RuleScope.NearbyEntity && action.entityId === entity.id,
    );
    if (entityActions.length)
      groups.set(entity.id, {
        entityId: entity.id,
        name: entity.name ?? entity.id,
        actions: entityActions,
      });
  }
  return [...groups.values()];
}

export function actionsInScope(
  actions: AvailableSpecialAction[],
  scope: RuleScope,
  player: PlayerEntity,
  store: GameStore,
): AvailableSpecialAction[] {
  const origin = store.hexes.get(player.location);
  return actions.filter((action) => {
    if (action.type !== scope) return false;
    if (!action.locations?.length) return true;
    if (!origin) return false;
    return action.locations.some((name) => {
      const hex = store.hexes.get(name);
      return Boolean(
        hex && hexDistance(origin, hex) <= 2 * finalValue(player.speed),
      );
    });
  });
}

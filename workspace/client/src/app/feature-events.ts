import type { Condition, Item, PlayerEntity } from "../types";

export function bindTableauEncounterClicks(
  tableau: HTMLElement,
  options: { isBlocked(): boolean; openEncounter(id: string): void },
): () => void {
  const onClick = (event: MouseEvent) => {
    if (options.isBlocked()) return;
    const target = event.target;
    const card =
      target instanceof HTMLElement
        ? target.closest<HTMLElement>(".tableau-encounter")
        : null;
    const encounterId = card?.dataset.encounterId;
    if (encounterId) options.openEncounter(encounterId);
  };
  tableau.addEventListener("click", onClick);
  return () => tableau.removeEventListener("click", onClick);
}

export function bindCharacterEntityClicks(
  stats: HTMLElement,
  player: PlayerEntity,
  options: { showEntity(entity: Item | Condition): void },
): () => void {
  const onClick = (event: MouseEvent) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.closest("button[data-special-action-id]")) return;

    const itemId = target.closest<HTMLElement>("[data-inventory-entity-id]")
      ?.dataset.inventoryEntityId;
    if (itemId) {
      const item = (player.inventory as Item[]).find(
        (entry) => entry.id === itemId,
      );
      if (item) options.showEntity(item);
      return;
    }

    const conditionId = target.closest<HTMLElement>(
      "[data-condition-entity-id]",
    )?.dataset.conditionEntityId;
    if (conditionId) {
      const condition = (player.conditions as Condition[]).find(
        (entry) => entry.id === conditionId,
      );
      if (condition) options.showEntity(condition);
    }
  };
  stats.addEventListener("click", onClick);
  return () => stats.removeEventListener("click", onClick);
}

export function bindMapTooltipDismissal(
  map: HTMLElement,
  hideTooltip: () => void,
): () => void {
  map.addEventListener("scroll", hideTooltip);
  return () => map.removeEventListener("scroll", hideTooltip);
}

import type { AvailableSpecialAction, PlayerEntity } from "../../types";
import { RuleScope } from "../../types";
import type { GameStore } from "../../cache/game-store";
import { createCharacterSummary } from "./character-summary";

export interface CharacterPanelRuntimeOptions {
  store: GameStore;
  getSpecialActions(): AvailableSpecialAction[];
  renderSpecialAction(
    action: AvailableSpecialAction,
    options?: { targetHex?: string; targetName?: string; entityId?: string },
  ): string;
  esc(value: unknown): string;
}

/** Composes character-summary rendering with the cross-feature links it needs.
 * The application root supplies actions and cache access, but does not assemble
 * character-panel markup itself. */
export function createCharacterPanelRuntime(
  options: CharacterPanelRuntimeOptions,
) {
  function renderHexLink(hexName: string) {
    const hex = options.store.hexes.get(hexName);
    const label = hex?.name ?? hexName;
    return `<a href="#" class="encyclopedia-hex-link" data-hex-name="${options.esc(hexName)}">${options.esc(label)}</a>`;
  }

  function renderNearbyActionsForEntity(entityId: string, targetHex?: string) {
    const actions = options
      .getSpecialActions()
      .filter(
        (action) =>
          action.type === RuleScope.NearbyEntity &&
          action.entityId === entityId,
      );
    const targetName = options.store.entity(entityId)?.name ?? entityId;
    return actions.length
      ? `<div class="special-actions-list">${actions.map((action) => options.renderSpecialAction(action, { targetHex, targetName, entityId })).join(" ")}</div>`
      : `<p class="activity-placeholder">None</p>`;
  }

  const summary = createCharacterSummary({
    resourceTypes: options.store.data.resourceTypes,
    getSpecialActions: options.getSpecialActions,
    renderSpecialAction: options.renderSpecialAction,
    renderHexLink,
    esc: options.esc,
  });

  return {
    renderHexLink,
    renderNearbyActionsForEntity,
    renderPlayerSummary(
      root: HTMLElement,
      player: PlayerEntity,
      rerender: () => void,
    ) {
      summary.mount(root, player, rerender);
    },
    render(target: PlayerEntity) {
      return summary.render(target);
    },
  };
}

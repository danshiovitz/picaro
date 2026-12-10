import type {
  AvailableSpecialAction,
  PlayerEntity,
  SpecialAction,
} from "../types";
import { RuleScope } from "../types";
import type { GameStore } from "../cache/game-store";
import { actionTitle, actionsInScope } from "./special-action-flow";

export interface SpecialActionClick {
  actionId: string;
  entityId?: string;
  targetHex?: string;
  targetName?: string;
}

export function bindSpecialActionButtons(
  root: HTMLElement,
  onAction: (click: SpecialActionClick) => void,
) {
  root.addEventListener("click", (event) => {
    const target = event.target;
    const button =
      target instanceof HTMLElement
        ? target.closest<HTMLButtonElement>("button[data-special-action-id]")
        : null;
    if (!button || button.disabled || !button.dataset.specialActionId) return;
    onAction({
      actionId: button.dataset.specialActionId,
      entityId: button.dataset.specialActionEntityId,
      targetHex: button.dataset.specialActionTargetHex,
      targetName: button.dataset.specialActionTargetName,
    });
  });
}

export function renderSpecialActionPrompt(
  action: SpecialAction,
  targetTitle: string,
  costText: string,
  canAfford: boolean,
  esc: (value: unknown) => string,
) {
  const disabled = canAfford
    ? ""
    : ' disabled title="You can\'t afford to perform this action." aria-disabled="true"';
  return `<article class="play-card special-action-card"><h3>${esc(action.name)}</h3><div class="play-card-body"><p>${esc(targetTitle)}</p><p class="special-action-cost">Cost: ${esc(costText)}</p></div></article><div class="special-action-controls"><button id="special-action-ok" class="card-ok" type="button"${disabled}>Do Action</button><button id="special-action-cancel" class="card-ok" type="button">Cancel</button></div>`;
}

export interface SpecialActionsPanelOptions {
  root: HTMLElement;
  promptRoot: HTMLElement;
  player: PlayerEntity;
  store: GameStore;
  esc(value: unknown): string;
  getActions(): AvailableSpecialAction[];
  isDisabled(): boolean;
  renderButton(
    action: AvailableSpecialAction,
    options?: { targetHex?: string; targetName?: string; entityId?: string },
  ): string;
  canAfford(action: SpecialAction): boolean;
  formatCost(action: SpecialAction): string;
  renderPrompt(
    action: SpecialAction,
    title: string,
    cost: string,
    canAfford: boolean,
  ): string;
  showActivity(html: string, blocksControls: boolean): void;
  clearActivity(): void;
  execute(actionId: string, entityId?: string): void;
}

/** Owns special-action list rendering and prompt interaction within its panel. */
export function createSpecialActionsPanel(options: SpecialActionsPanelOptions) {
  function renderList() {
    const disabled = options.isDisabled();
    const generalActions = actionsInScope(
      options.getActions(),
      RuleScope.General,
      options.player,
      options.store,
    );
    const nearbyActions = actionsInScope(
      options.getActions(),
      RuleScope.NearbyEntity,
      options.player,
      options.store,
    );
    const groups = new Map<string, AvailableSpecialAction[]>();
    for (const action of nearbyActions) {
      if (!action.entityId) continue;
      const list = groups.get(action.entityId) ?? [];
      list.push(action);
      groups.set(action.entityId, list);
    }
    const nearbyHtml = [...groups.entries()]
      .map(([entityId, actions]) => {
        const name = options.store.entity(entityId)?.name ?? entityId;
        const buttons = actions
          .map((action) =>
            options.renderButton(action, {
              targetHex: action.locations?.[0] ?? options.player.location,
              targetName: name,
              entityId,
            }),
          )
          .join(" ");
        return `<div class="special-action-entity-group"><span class="special-action-entity-name${disabled ? " disabled" : ""}">${options.esc(name)}</span> ${buttons}</div>`;
      })
      .join("");
    options.root.innerHTML =
      generalActions.length || nearbyHtml
        ? `<div class="special-actions-list">${generalActions.map((action) => options.renderButton(action)).join(" ")}</div>${nearbyHtml}`
        : "";
    options.root
      .querySelectorAll<HTMLButtonElement>("button[data-special-action-id]")
      .forEach((button) => {
        button.disabled = disabled;
      });
  }

  function showPrompt(
    action: SpecialAction,
    targetName?: string,
    entityId?: string,
  ) {
    const canAfford = options.canAfford(action);
    options.showActivity(
      options.renderPrompt(
        action,
        actionTitle(action, targetName),
        options.formatCost(action),
        canAfford,
      ),
      true,
    );
    options.promptRoot
      .querySelector("#special-action-cancel")
      ?.addEventListener("click", options.clearActivity);
    const okButton =
      options.promptRoot.querySelector<HTMLButtonElement>("#special-action-ok");
    if (canAfford)
      okButton?.addEventListener("click", () =>
        options.execute(action.id, entityId),
      );
  }

  return { renderList, showPrompt };
}

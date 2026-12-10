import type {
  AvailableSpecialAction,
  PlayerEntity,
  SpecialAction,
} from "../types";
import type { GameStore } from "../cache/game-store";
import type { SpecialActionClick } from "./special-actions-panel";
import { RuleScope } from "../types";
import {
  nearestActionLocation,
  targetNameForAction,
} from "./special-action-flow";

export interface SpecialActionFlowOptions {
  getActions(): AvailableSpecialAction[];
  player: PlayerEntity;
  store: GameStore;
  activate(): void;
  showPrompt(
    action: SpecialAction,
    targetName?: string,
    entityId?: string,
  ): void;
  startTravel(
    action: SpecialAction,
    targetHex: string,
    entityId?: string,
    targetName?: string,
  ): void;
  execute(actionId: string, entityId?: string): void;
}

/** Owns special-action target resolution and the decision between prompting,
 * travelling, and executing an action. */
export function createSpecialActionFlowController(
  options: SpecialActionFlowOptions,
) {
  function targetFor(action: SpecialAction): string | undefined {
    return nearestActionLocation(
      action.locations,
      options.player.location,
      options.store,
    );
  }

  function link(
    actionId: string,
    targetHex?: string,
    entityId?: string,
    targetName?: string,
  ) {
    const action = options.getActions().find((item) => item.id === actionId);
    if (!action) return;
    const resolvedName =
      targetName ?? targetNameForAction(action, options.player, options.store);
    const hexName =
      targetHex ??
      (action.locations?.length ? targetFor(action) : options.player.location);
    if (!hexName) return;
    if (
      hexName === options.player.location ||
      (action.type === RuleScope.Item && !targetHex)
    ) {
      options.showPrompt(action, resolvedName ?? hexName, entityId);
    } else {
      options.startTravel(action, hexName, entityId, resolvedName);
    }
  }

  function handle(click: SpecialActionClick) {
    options.activate();
    const action = options
      .getActions()
      .find((item) => item.id === click.actionId);
    if (!action) return;
    const targetName =
      click.targetName ??
      targetNameForAction(action, options.player, options.store);
    if (action.type === RuleScope.Item) {
      options.showPrompt(action, targetName, click.entityId);
      return;
    }
    if (click.targetHex) {
      link(click.actionId, click.targetHex, click.entityId, targetName);
      return;
    }
    options.showPrompt(action, targetName, click.entityId);
  }

  return { handle, link, targetFor };
}

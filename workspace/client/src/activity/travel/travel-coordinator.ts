import type {
  AvailableSpecialAction,
  Hex,
  PlayerEntity,
  SpecialAction,
} from "../../types";
import type { GameStore } from "../../cache/game-store";
import type { createTravelFlowController } from "./travel-flow-controller";
import { resumeTravel } from "./travel-state";
import { shortestPathByName } from "./travel-path";

type TravelFlow = ReturnType<typeof createTravelFlowController>;

export interface TravelCoordinatorOptions {
  flow: TravelFlow;
  player: PlayerEntity;
  store: GameStore;
  getSpecialActions(): AvailableSpecialAction[];
  showPrompt(
    action: SpecialAction,
    targetName?: string,
    entityId?: string,
  ): void;
  showTravelCard(): void;
  enterTravelMode(): void;
  selectRouteHex(hex: Hex): void;
  snapToHex(hexName: string): void;
  clearActivity(): void;
}

/** Coordinates the domain transition between special-action travel and ordinary
 * travel routes, including resuming routes after an interrupted activity. */
export function createTravelCoordinator(options: TravelCoordinatorOptions) {
  function shortestPath(fromName: string, toName: string) {
    return shortestPathByName(options.store.data.hexes, fromName, toName);
  }

  function startSpecialAction(
    action: SpecialAction,
    targetHex: string,
    entityId?: string,
    targetName?: string,
  ) {
    const currentHex = options.player.location;
    if (currentHex === targetHex) {
      options.showPrompt(action, targetName ?? targetHex, entityId);
      return;
    }
    options.flow.state().ongoing = {
      specialActionId: action.id,
      entityId,
      targetHex,
      targetName: targetName ?? targetHex,
      route: shortestPath(currentHex, targetHex),
    };
    options.flow.setRoute(options.flow.state().ongoing!.route);
    options.enterTravelMode();
    const hex = options.store.hexes.get(targetHex);
    if (hex) options.selectRouteHex(hex);
  }

  function completeTravel(remainingRoute?: string[]) {
    options.snapToHex(options.player.location);
    if (!remainingRoute?.length) return;
    const ongoing = options.flow.state().ongoing;
    options.flow.state().ongoing = {
      route: remainingRoute,
      specialActionId: ongoing?.specialActionId ?? null,
      entityId: ongoing?.entityId,
      targetHex: ongoing?.targetHex,
      targetName: ongoing?.targetName,
    };
  }

  function exitTravelMode() {
    options.flow.cancel();
    options.flow.state().ongoing = null;
    options.clearActivity();
  }

  function continueOngoingTravel(): boolean {
    const ongoing = options.flow.state().ongoing;
    if (!ongoing) return false;
    const decision = resumeTravel(ongoing, options.player.location);
    if (decision.type === "discard" || decision.type === "complete") {
      options.flow.state().ongoing = null;
      return false;
    }
    if (decision.type === "destination") {
      const action = options
        .getSpecialActions()
        .find((item) => item.id === decision.actionId);
      if (!action) return false;
      options.showPrompt(
        action,
        decision.targetName ?? options.player.location,
        decision.entityId,
      );
      options.flow.state().ongoing = null;
      return true;
    }
    options.flow.state().ongoing!.route = decision.route;
    options.flow.setRoute(decision.route);
    options.showTravelCard();
    return true;
  }

  return {
    shortestPath,
    startSpecialAction,
    continueOngoingTravel,
    completeTravel,
    exitTravelMode,
  };
}

import type { ActivityNextActive } from "../types";
import type { createActivityApi } from "../api/activity-api";
import { createActivityController } from "./activity-controller";
import { createActivityFlowController } from "./activity-flow-controller";
import {
  createNotificationFlowController,
  type NotificationFlowOptions,
} from "./notification-flow-controller";
import {
  createSelectionFlowController,
  type SelectionFlowOptions,
} from "./selection/selection-flow-controller";
import {
  createSpecialActionFlowController,
  type SpecialActionFlowOptions,
} from "./special-action-flow-controller";
import {
  createTravelFlowController,
  type TravelFlowOptions,
} from "./travel/travel-flow-controller";
import {
  createActionFlowController,
  type ActionFlowOptions,
} from "./action-flow-controller";
import {
  createActiveEncounterController,
  type ActiveEncounterOptions,
} from "./encounters/active-encounter-controller";
import {
  createEncounterFlowController,
  type EncounterFlowOptions,
} from "./encounters/encounter-flow-controller";
import { dispatchActivityResult } from "./activity-dispatcher";
import type { Selection, ActiveEncounter, Notification } from "../types";

export interface ActivityRuntimeOptions {
  api: ReturnType<typeof createActivityApi>;
  refresh(dirtyEntityIds: string[]): Promise<void>;
  results: {
    clear(): void;
    continueTravel(): boolean;
    onSelection?(): void;
  };
  setBusy(value: boolean): void;
  showError(message: string): void;
  notification: Omit<NotificationFlowOptions, "acknowledge">;
  selection: Omit<SelectionFlowOptions, "submit">;
  specialAction: Omit<SpecialActionFlowOptions, "execute">;
  travel: Omit<TravelFlowOptions, "submit"> & {
    onTravelComplete?(remainingRoute?: string[]): void;
  };
  action: Omit<
    ActionFlowOptions,
    "camp" | "scout" | "travel" | "cancelTravel"
  > & {
    cancelTravel(): void;
  };
  encounter: {
    active: Omit<
      ActiveEncounterOptions,
      "continueEncounter" | "finishEncounter"
    >;
    flow: Omit<EncounterFlowOptions, "renderActive" | "run">;
    onFinishComplete?(): void;
  };
}

/** Composes the command-side activity runtime. UI-specific flows can depend on
 * this runtime without each one constructing its own request lifecycle. */
export function createActivityRuntime(options: ActivityRuntimeOptions) {
  let notification!: ReturnType<typeof createNotificationFlowController>;
  let selection!: ReturnType<typeof createSelectionFlowController>;
  let encounter!: ReturnType<typeof createEncounterFlowController>;
  const dispatchNext = (result: ActivityNextActive | undefined) => {
    dispatchActivityResult(result, {
      clear: options.results.clear,
      continueTravel: options.results.continueTravel,
      showSelection(value: Selection) {
        options.results.onSelection?.();
        selection.show(value);
      },
      showEncounter(value: ActiveEncounter) {
        encounter.showActive(value);
      },
      showNotification(value: Notification) {
        void notification.show(value);
      },
    });
  };
  const controller = createActivityController({
    refresh: options.refresh,
    showNext: dispatchNext,
    setBusy: options.setBusy,
    showError: options.showError,
  });
  const flow = createActivityFlowController({
    api: options.api,
    run: controller.run,
  });

  notification = createNotificationFlowController({
    ...options.notification,
    acknowledge: (id, dirtyEntityIds) => flow.acknowledge(id, dirtyEntityIds),
  });
  selection = createSelectionFlowController({
    ...options.selection,
    submit: (selectionId, indexes) => flow.select(selectionId, indexes),
  });
  const specialAction = createSpecialActionFlowController({
    ...options.specialAction,
    execute: (actionId, entityId) => {
      void flow.specialAction(actionId, entityId);
    },
  });
  const travel = createTravelFlowController({
    ...options.travel,
    submit: (route, remainingRoute) =>
      flow.travel(route, () =>
        options.travel.onTravelComplete?.(remainingRoute),
      ),
  });
  const action = createActionFlowController({
    ...options.action,
    cancelTravel: options.action.cancelTravel,
    camp: () => {
      void flow.camp();
    },
    scout: () => {
      void flow.scout();
    },
    travel: () => {
      void travel.submit();
    },
  });

  const activeEncounter = createActiveEncounterController({
    ...options.encounter.active,
    continueEncounter: (id) => {
      void flow.continueEncounter(id);
    },
    finishEncounter: (id, conceding) => {
      void flow.finishEncounter(id, conceding, () => {
        options.encounter.onFinishComplete?.();
        activeEncounter.show(null);
      });
    },
  });
  encounter = createEncounterFlowController({
    ...options.encounter.flow,
    renderActive: activeEncounter.show,
    run: (encounterId) => {
      void flow.runEncounter(encounterId);
    },
  });

  return {
    controller,
    flow,
    notification,
    selection,
    specialAction,
    travel,
    action,
    activeEncounter,
    encounter,
    run: controller.run,
  };
}

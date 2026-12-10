import type { ActivityNextActive } from "../types";
import type { createActivityApi } from "../api/activity-api";

export interface ActivityFlowOptions {
  api: ReturnType<typeof createActivityApi>;
  run(
    request: () => Promise<ActivityNextActive | null>,
    onComplete?: (result: ActivityNextActive | null) => void,
    fallbackDirtyEntityIds?: string[],
  ): Promise<void>;
}

/** Owns the command side of the activity lifecycle. Rendering remains injected
 * through the runner, while endpoint knowledge and completion semantics stay here. */
export function createActivityFlowController(options: ActivityFlowOptions) {
  return {
    acknowledge(notificationId: string, dirtyEntityIds: string[] = []) {
      return options.run(
        () => options.api.ackNotification(notificationId),
        undefined,
        dirtyEntityIds,
      );
    },
    runEncounter(encounterId: string) {
      return options.run(() => options.api.runEncounter(encounterId));
    },
    continueEncounter(encounterId: string) {
      return options.run(() => options.api.continueEncounter(encounterId));
    },
    finishEncounter(
      encounterId: string,
      conceding = false,
      onComplete?: () => void,
    ) {
      return options.run(
        () => options.api.finishEncounter(encounterId, conceding),
        () => onComplete?.(),
      );
    },
    select(selectionId: string, selectedIndexes: number[]) {
      return options.run(() =>
        options.api.makeSelection(selectionId, selectedIndexes),
      );
    },
    specialAction(actionId: string, entityId?: string) {
      return options.run(() => options.api.specialAction(actionId, entityId));
    },
    travel(
      route: string[],
      onComplete?: (result: ActivityNextActive | null) => void,
    ) {
      return options.run(() => options.api.travel(route), onComplete);
    },
    camp() {
      return options.run(() => options.api.camp());
    },
    scout() {
      return options.run(() => options.api.scout());
    },
  };
}

import type { ApiClient } from "./api-client";
import type { ActivityNextActive } from "../types";

export function createActivityApi(api: ApiClient, playerId: () => string) {
  const endpoint = (action: string) =>
    `/api/entities/${encodeURIComponent(playerId())}/actions/${action}`;
  return {
    travel: (route: string[]) =>
      api.post<ActivityNextActive | null>(endpoint("travel"), { route }),
    camp: () => api.post<ActivityNextActive | null>(endpoint("camp")),
    scout: () => api.post<ActivityNextActive | null>(endpoint("scout")),
    runEncounter: (encounterId: string) =>
      api.post<ActivityNextActive>(endpoint("run_encounter"), { encounterId }),
    continueEncounter: (encounterId: string) =>
      api.post<ActivityNextActive>(endpoint("continue_encounter"), {
        encounterId,
      }),
    finishEncounter: (encounterId: string, conceding = false) =>
      api.post<ActivityNextActive>(endpoint("finish_encounter"), {
        encounterId,
        conceding,
      }),
    makeSelection: (selectionId: string, selectedIndexes: number[]) =>
      api.post<ActivityNextActive>(endpoint("make_selection"), {
        selectionId,
        selectedIndexes,
      }),
    specialAction: (specialActionId: string, entityId?: string) =>
      api.post<ActivityNextActive>(endpoint("special_action"), {
        specialActionId,
        entityId,
      }),
    ackNotification: (notificationId: string) =>
      api.post<ActivityNextActive | null>(endpoint("ack_notification"), {
        notificationId,
      }),
  };
}

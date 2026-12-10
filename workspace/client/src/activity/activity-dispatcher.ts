import type {
  ActiveEncounter,
  ActivityNextActive,
  Notification,
  Selection,
} from "../types";

export interface ActivityDispatchCallbacks {
  clear(): void;
  showSelection(selection: Selection): void;
  showEncounter(encounter: ActiveEncounter): void;
  showNotification(notification: Notification): void;
  continueTravel(): boolean;
}

export function dispatchActivityResult(
  result: ActivityNextActive | undefined,
  callbacks: ActivityDispatchCallbacks,
) {
  if (!result) {
    if (!callbacks.continueTravel()) callbacks.clear();
    return;
  }
  switch (result.type) {
    case "selection":
      callbacks.showSelection(result.selection);
      break;
    case "encounter":
      callbacks.showEncounter(result.encounter);
      break;
    case "notification":
      callbacks.showNotification(result.notification);
      break;
    default:
      callbacks.clear();
      break;
  }
}

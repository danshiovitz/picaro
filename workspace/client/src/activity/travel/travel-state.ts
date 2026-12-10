export interface OngoingTravel {
  route: string[];
  specialActionId: string | null;
  entityId?: string;
  targetHex?: string;
  targetName?: string;
}

export interface TravelState {
  mode: "inactive" | "selecting" | "submitting" | "interrupted";
  route: string[] | null;
  ongoing: OngoingTravel | null;
}

export function createTravelState(): TravelState {
  return { mode: "inactive", route: null, ongoing: null };
}

export type TravelResumeDecision =
  | { type: "discard" }
  | { type: "continue"; route: string[] }
  | {
      type: "destination";
      actionId: string;
      entityId?: string;
      targetName?: string;
    }
  | { type: "complete" };

export function resumeTravel(
  ongoing: OngoingTravel,
  currentLocation: string,
): TravelResumeDecision {
  const index = ongoing.route.findIndex((hex) => hex === currentLocation);
  if (index < 0) return { type: "discard" };
  if (index === ongoing.route.length - 1) {
    return ongoing.specialActionId
      ? {
          type: "destination",
          actionId: ongoing.specialActionId,
          entityId: ongoing.entityId,
          targetName: ongoing.targetName,
        }
      : { type: "complete" };
  }
  return { type: "continue", route: ongoing.route.slice(index) };
}

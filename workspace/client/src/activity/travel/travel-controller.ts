import { adjacent, shortestPathByName } from "./travel-path";
import type { Hex } from "../../types";

export interface TravelControllerOptions {
  getHexes(): Hex[];
  getCurrentLocation(): string;
  getSpeed(): number;
}

/** Pure route-selection state used by the travel UI. Server submission remains in the activity layer. */
export function createTravelController(options: TravelControllerOptions) {
  let route: string[] | null = null;
  function enter() {
    route = [options.getCurrentLocation()];
  }
  function cancel() {
    route = null;
  }
  function select(hex: Hex) {
    if (!route) return;
    const existing = route.indexOf(hex.name);
    if (existing >= 0) route = route.slice(0, existing + 1);
    else {
      const last = options
        .getHexes()
        .find((item) => item.name === route![route!.length - 1]);
      if (!last) return;
      route = adjacent(last, hex)
        ? [...route, hex.name]
        : [
            ...route,
            ...shortestPathByName(
              options.getHexes(),
              last.name,
              hex.name,
            ).slice(1),
          ];
    }
  }
  function setRoute(next: string[] | null) {
    route = next ? [...next] : null;
  }
  function submittedRoute() {
    return route?.slice(0, options.getSpeed() + 1) ?? null;
  }
  return {
    enter,
    cancel,
    select,
    setRoute,
    getRoute: () => route,
    submittedRoute,
  };
}

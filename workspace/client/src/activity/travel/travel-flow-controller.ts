import type { Hex } from "../../types";
import {
  createTravelController,
  type TravelControllerOptions,
} from "./travel-controller";
import { createTravelState, type TravelState } from "./travel-state";

export interface TravelFlowOptions extends TravelControllerOptions {
  isBlocked(): boolean;
  onRouteChanged(route: string[] | null): void;
  onModeChanged(active: boolean): void;
  onRedraw(): void;
  onHideTip(): void;
  submit(route: string[], remainingRoute?: string[]): Promise<void>;
}

/** Owns route selection and travel-mode lifecycle. API submission is injected so
 * activity refresh/error handling remains centralized in ActivityController. */
export function createTravelFlowController(options: TravelFlowOptions) {
  const controller = createTravelController(options);
  const state = createTravelState();

  function syncRoute(route: string[] | null) {
    state.route = route;
    options.onRouteChanged(route);
    options.onRedraw();
  }

  function enter() {
    if (options.isBlocked()) return;
    if (state.route) controller.setRoute(state.route);
    else controller.enter();
    syncRoute(controller.getRoute());
    state.route = controller.getRoute();
    options.onModeChanged(true);
    options.onHideTip();
  }

  function cancel() {
    controller.cancel();
    state.route = null;
    state.ongoing = null;
    options.onRouteChanged(null);
    options.onModeChanged(false);
    options.onRedraw();
  }

  function select(hex: Hex) {
    if (!state.route) return;
    controller.select(hex);
    syncRoute(controller.getRoute());
  }

  async function submit() {
    if (!state.route) return;
    const route = state.route;
    const submitted =
      controller.submittedRoute() ?? route.slice(0, options.getSpeed() + 1);
    const remaining =
      route.length > submitted.length
        ? route.slice(submitted.length - 1)
        : undefined;
    controller.cancel();
    state.route = null;
    options.onRouteChanged(null);
    options.onModeChanged(false);
    options.onRedraw();
    await options.submit(submitted, remaining);
  }

  return {
    state: () => state,
    controller,
    enter,
    cancel,
    select,
    submit,
    setRoute(route: string[] | null) {
      controller.setRoute(route);
      syncRoute(route);
    },
  };
}

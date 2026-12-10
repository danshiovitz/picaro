import type { PlayerEntity } from "../types";

export interface ActionFlowOptions {
  player: PlayerEntity;
  canAffordTurn(): boolean;
  renderAction(
    title: string,
    subtitle: string,
    image: string,
    canAfford: boolean,
    goId: string,
    cancelId: string,
  ): string;
  renderTravel(route: string[], speed: number, canAfford: boolean): string;
  getRoute(): string[];
  getSpeed(): number;
  show(html: string, blocksControls: boolean): void;
  clear(): void;
  cancelTravel(): void;
  camp(): void;
  scout(): void;
  travel(): void;
  root: HTMLElement;
}

/** Owns camp, scout, and travel confirmation-card transitions. */
export function createActionFlowController(options: ActionFlowOptions) {
  function showAction(
    title: string,
    subtitle: string,
    image: string,
    goId: string,
    cancelId: string,
    action: () => void,
  ) {
    const canAfford = options.canAffordTurn();
    options.show(
      options.renderAction(title, subtitle, image, canAfford, goId, cancelId),
      true,
    );
    options.root
      .querySelector(`#${cancelId}`)
      ?.addEventListener("click", options.clear);
    if (canAfford)
      options.root.querySelector(`#${goId}`)?.addEventListener("click", action);
  }
  function showCamp() {
    showAction(
      "Camp",
      "Campfire",
      "/images/actions/campfire.svg",
      "camp-go",
      "camp-cancel",
      options.camp,
    );
  }
  function showScout() {
    showAction(
      "Scout",
      "Telescope",
      "/images/actions/telescope.svg",
      "scout-go",
      "scout-cancel",
      options.scout,
    );
  }
  function showTravel() {
    const canAfford = options.canAffordTurn();
    options.show(
      options.renderTravel(options.getRoute(), options.getSpeed(), canAfford),
      true,
    );
    options.root
      .querySelector("#travel-cancel")
      ?.addEventListener("click", options.cancelTravel);
    if (canAfford)
      options.root
        .querySelector("#travel-go")
        ?.addEventListener("click", options.travel);
  }
  return { showCamp, showScout, showTravel };
}

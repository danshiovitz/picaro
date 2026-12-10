import type { ActiveEncounter } from "../../types";

export interface ActiveEncounterOptions {
  root: HTMLElement;
  render(card: ActiveEncounter): string;
  show(html: string, blocksControls: boolean): void;
  clear(): void;
  onActiveChanged(id: string | null): void;
  continueEncounter(id: string): void;
  finishEncounter(id: string, conceding?: boolean): void;
}

function bindEncounterControls(options: {
  root: ParentNode;
  onContinue(): void;
  onConcede(): void;
  onFinish(): void;
}) {
  options.root
    .querySelector("#encounter-continue")
    ?.addEventListener("click", options.onContinue);
  options.root
    .querySelector("#encounter-concede")
    ?.addEventListener("click", options.onConcede);
  options.root
    .querySelector("#encounter-finish")
    ?.addEventListener("click", options.onFinish);
}

function controls(card: ActiveEncounter): string {
  if (card.state === "active")
    return `<div class="encounter-controls"><button id="encounter-continue" class="card-ok" type="button">Continue</button><button id="encounter-concede" class="card-ok" type="button">Concede</button></div>`;
  if (card.state === "succeeded")
    return `<div class="encounter-controls"><button id="encounter-continue" class="card-ok" type="button">Continue</button><button id="encounter-finish" class="card-ok" type="button">Finish</button></div>`;
  if (card.state === "lost" || card.state === "critical")
    return `<div class="encounter-controls"><button id="encounter-finish" class="card-ok" type="button">Finish</button></div>`;
  return "";
}

export function createActiveEncounterController(
  options: ActiveEncounterOptions,
) {
  function show(card: ActiveEncounter | null) {
    if (!card) {
      options.onActiveChanged(null);
      options.clear();
      return;
    }
    options.onActiveChanged(card.id);
    options.show(`${options.render(card)}${controls(card)}`, true);
    bindEncounterControls({
      root: options.root,
      onContinue: () => options.continueEncounter(card.id),
      onConcede: () => options.finishEncounter(card.id, true),
      onFinish: () => options.finishEncounter(card.id),
    });
  }
  return { show };
}

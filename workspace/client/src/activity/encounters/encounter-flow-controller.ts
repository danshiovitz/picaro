import type { ActiveEncounter, TableauCard } from "../../types";

export interface EncounterFlowOptions {
  root: HTMLElement;
  canAffordEncounter(card: TableauCard): boolean;
  renderPreview(card: TableauCard, canAfford: boolean): string;
  renderDisguise(title: string): string;
  renderActive(card: ActiveEncounter): void;
  show(html: string, blocksControls?: boolean): void;
  clear(): void;
  run(encounterId: string): void;
}

/** Owns encounter preview/disguise acknowledgement transitions. Encounter API
 * commands are injected through `run`, keeping this module UI-flow focused. */
export function createEncounterFlowController(options: EncounterFlowOptions) {
  const acknowledgedDisguises = new Set<string>();

  function preview(card: TableauCard) {
    const canAfford = options.canAffordEncounter(card);
    options.show(options.renderPreview(card, canAfford), true);
    options.root
      .querySelector("#encounter-cancel")
      ?.addEventListener("click", options.clear);
    if (canAfford)
      options.root
        .querySelector("#encounter-ok")
        ?.addEventListener("click", () => options.run(card.id));
  }

  function showActive(card: ActiveEncounter) {
    if (card.disguise && !acknowledgedDisguises.has(card.id)) {
      const suffix = card.disguise.element
        ? ` (${card.disguise.element[0]})`
        : "";
      options.show(options.renderDisguise(card.disguise.title + suffix), true);
      options.root.querySelector("#card-ok")?.addEventListener("click", () => {
        acknowledgedDisguises.add(card.id);
        options.clear();
        options.renderActive(card);
      });
      return;
    }
    options.clear();
    options.renderActive(card);
  }

  return { preview, showActive };
}

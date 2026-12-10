export interface TooltipInteractionOptions {
  tip: HTMLElement;
  hex: { name: string };
  disabled: boolean;
  onClose(): void;
  onSnapToHex(hexName: string): void;
  onMoveToHex(hexName: string): void;
  onOpenEncounter(encounterId: string): void;
  onSpecialAction(
    actionId: string,
    targetHex?: string,
    entityId?: string,
    targetName?: string,
  ): void;
  onOpenEntity(entityId: string): void;
}

export function bindTooltipInteractions(options: TooltipInteractionOptions) {
  const { tip, hex, disabled } = options;
  tip.querySelector("#close")?.addEventListener("click", options.onClose);
  tip
    .querySelector<HTMLAnchorElement>(".hex-name-link")
    ?.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      options.onSnapToHex(hex.name);
    });
  tip
    .querySelectorAll<HTMLAnchorElement>(".encyclopedia-entity-link")
    .forEach((link) =>
      link.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        const id = link.dataset.encyclopediaEntityId;
        if (id) options.onOpenEntity(id);
      }),
    );
  const move = tip.querySelector<HTMLAnchorElement>("#move-here");
  if (move) {
    move.classList.toggle("disabled", disabled);
    move.setAttribute("aria-disabled", String(disabled));
    if (disabled) move.removeAttribute("href");
    else move.href = "#";
    move.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!disabled) options.onMoveToHex(hex.name);
    });
  }
  const encounter = tip.querySelector<HTMLAnchorElement>(".encounter-link");
  if (encounter) {
    encounter.classList.toggle("disabled", disabled);
    encounter.setAttribute("aria-disabled", String(disabled));
    encounter.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!disabled && encounter.dataset.encounterId)
        options.onOpenEncounter(encounter.dataset.encounterId);
    });
  }
  tip
    .querySelectorAll<HTMLAnchorElement>(".special-action-popup-link")
    .forEach((link) => {
      link.classList.toggle("disabled", disabled);
      link.setAttribute("aria-disabled", String(disabled));
      link.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!disabled && link.dataset.actionId)
          options.onSpecialAction(
            link.dataset.actionId,
            link.dataset.targetHex,
            link.dataset.entityId,
            link.dataset.targetName,
          );
      });
    });
  tip
    .querySelectorAll<HTMLAnchorElement>(".special-action-entity-link")
    .forEach((link) => {
      link.classList.toggle("disabled", disabled);
      link.setAttribute("aria-disabled", String(disabled));
      link.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!disabled) options.onMoveToHex(hex.name);
      });
    });
}

import type { Condition, Item } from "../types";

export interface EntityPopupOptions {
  popup: HTMLElement;
  content: HTMLElement;
  closeButton: HTMLElement;
  render(entity: Item | Condition): string;
}

export function createEntityPopupController(options: EntityPopupOptions) {
  let active: Item | Condition | null = null;

  function hide() {
    active = null;
    options.popup.hidden = true;
    options.content.innerHTML = "";
  }

  function show(entity: Item | Condition) {
    active = entity;
    options.content.innerHTML = options.render(entity);
    options.popup.hidden = false;
  }

  options.closeButton.addEventListener("click", hide);
  options.popup.addEventListener("click", (event) => {
    if ((event.target as HTMLElement).closest("[data-entity-popup-close]"))
      hide();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !options.popup.hidden) hide();
  });

  return { show, hide, active: () => active };
}

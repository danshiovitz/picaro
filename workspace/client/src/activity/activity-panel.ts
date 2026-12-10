import type { Selection } from "../types";

export interface ActivityActionCallbacks {
  travel(): void;
  camp(): void;
  scout(): void;
}

export function bindActivityActionButtons(callbacks: ActivityActionCallbacks) {
  document
    .querySelector("#travel")
    ?.addEventListener("click", callbacks.travel);
  document.querySelector("#camp")?.addEventListener("click", callbacks.camp);
  document.querySelector("#scout")?.addEventListener("click", callbacks.scout);
}

export interface ActivityPanelOptions {
  panel: HTMLElement;
  body: HTMLElement;
  actions: HTMLElement;
  activate(): void;
  actionButtons: HTMLButtonElement[];
  tableau: HTMLElement;
  selectionControls: HTMLElement;
  specialActionRoots: HTMLElement[];
  renderSpecialActions(): void;
}

export function createActivityPanel(options: ActivityPanelOptions) {
  let blocksControls = false;
  let busy = false;
  let selection: Selection | null = null;
  function updateControls() {
    const disabled = busy || blocksControls;
    options.actionButtons.forEach((button) => {
      button.disabled = disabled;
    });
    options.tableau.classList.toggle("disabled", disabled);
    options.selectionControls
      .querySelectorAll<HTMLButtonElement>(
        "#selection-select, #selection-cancel",
      )
      .forEach((button) => {
        button.disabled = busy;
      });
    options.specialActionRoots.forEach((root) => {
      root
        .querySelectorAll<HTMLButtonElement>("[data-special-action-id]")
        .forEach((button) => {
          button.disabled = disabled;
        });
    });
    options.renderSpecialActions();
  }

  function show(html: string, blocks = false) {
    options.activate();
    blocksControls = blocks;
    options.panel.hidden = false;
    options.body.innerHTML = html;
    options.body.hidden = !html;
    options.actions.hidden = Boolean(html);
    if (!html) options.body.innerHTML = "";
    updateControls();
  }
  function setBusy(value: boolean) {
    busy = value;
    updateControls();
  }
  function clear() {
    show("");
  }
  function setSelection(value: Selection | null) {
    selection = value;
    updateControls();
  }
  function clearSelection() {
    selection = null;
    updateControls();
  }
  return {
    show,
    clear,
    setBusy,
    isBusy: () => busy,
    blocksControls: () => blocksControls,
    setSelection,
    clearSelection,
    refreshControls: updateControls,
    selection: () => selection,
  };
}

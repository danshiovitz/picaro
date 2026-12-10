import type { Selection } from "../../types";
import type { GameStore } from "../../cache/game-store";
import { bindSelectionControls } from "./selection-controller";
import { validateSelection } from "./selection-validation";

export interface SelectionFlowOptions {
  root: HTMLElement;
  store: GameStore;
  getSelection(): Selection | null;
  setSelection(selection: Selection | null): void;
  render(selection: Selection): string;
  show(html: string, blocksControls: boolean): void;
  onSelectionModeChanged(): void;
  onRedraw(): void;
  submit(selectionId: string, indexes: number[]): Promise<void>;
}

export function createSelectionFlowController(options: SelectionFlowOptions) {
  function selectedHexName(): string | undefined {
    const selection = options.getSelection();
    if (!selection?.hexSelection) return undefined;
    const dropdown = options.root.querySelector<HTMLSelectElement>(
      `#selection-dropdown-${CSS.escape(selection.id)}`,
    );
    const choice = selection.choices.find(
      (item) => String(item.index) === (dropdown?.value ?? ""),
    );
    return choice?.data;
  }

  function selectHex(hexName: string) {
    const selection = options.getSelection();
    if (!selection?.hexSelection) return;
    const choice = selection.choices.find((item) => item.data === hexName);
    if (!choice) return;
    const dropdown = options.root.querySelector<HTMLSelectElement>(
      `#selection-dropdown-${CSS.escape(selection.id)}`,
    );
    if (!dropdown) return;
    dropdown.value = String(choice.index);
    dropdown.dispatchEvent(new Event("change", { bubbles: true }));
    options.onRedraw();
  }

  async function submit(indexes: number[]) {
    const selection = options.getSelection();
    if (!selection) return;
    options.setSelection(null);
    options.onSelectionModeChanged();
    await options.submit(selection.id, indexes);
  }

  function show(selection: Selection) {
    options.setSelection(selection);
    options.show(options.render(selection), true);
    options.onSelectionModeChanged();
    bindSelectionControls({
      root: options.root,
      selection,
      validate: (indexes) =>
        validateSelection(selection, indexes, options.store),
      onSubmit: (indexes) => {
        void submit(indexes);
      },
      onChanged: options.onRedraw,
    });
  }

  return { show, selectHex, selectedHexName };
}

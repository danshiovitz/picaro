import type { Selection } from "../../types";

export interface SelectionControllerOptions {
  root: HTMLElement;
  selection: Selection;
  validate(indexes: number[]): string | null;
  onSubmit(indexes: number[]): void;
  onChanged(): void;
}

export function bindSelectionControls(options: SelectionControllerOptions) {
  const { root, selection } = options;
  const error = root.querySelector<HTMLElement>(".selection-error");
  const dropdown = root.querySelector<HTMLSelectElement>(
    `#selection-dropdown-${CSS.escape(selection.id)}`,
  );
  const clearError = () => {
    if (error) error.textContent = "";
  };
  dropdown?.addEventListener("change", () => {
    clearError();
    options.onChanged();
  });
  root
    .querySelectorAll<HTMLInputElement>(
      `input[name="selection-${CSS.escape(selection.id)}"]`,
    )
    .forEach((input) => input.addEventListener("change", clearError));
  root
    .querySelector<HTMLButtonElement>("#selection-cancel")
    ?.addEventListener("click", () => options.onSubmit([]));
  root
    .querySelector<HTMLButtonElement>("#selection-select")
    ?.addEventListener("click", () => {
      const indexes = selection.useDropdown
        ? (dropdown?.value ?? "") === ""
          ? []
          : [Number(dropdown!.value)]
        : [
            ...root.querySelectorAll<HTMLInputElement>(
              `.selection-card input[name="selection-${CSS.escape(selection.id)}"]:checked`,
            ),
          ].map((input) => Number(input.value));
      const validationError = options.validate(indexes);
      if (validationError) {
        if (error) error.textContent = validationError;
        return;
      }
      options.onSubmit(indexes);
    });
}

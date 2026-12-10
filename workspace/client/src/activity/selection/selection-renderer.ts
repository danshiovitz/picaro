import type { Selection } from "../../types";

export function renderSelectionCard(
  selection: Selection,
  esc: (value: unknown) => string,
  error = "",
) {
  const maxChoices = selection.maxChoices ?? 1;
  const instruction =
    selection.minChoices === 0
      ? maxChoices === 1
        ? "Choose one option or cancel."
        : `Choose up to ${maxChoices} options.`
      : selection.minChoices === maxChoices
        ? `Choose ${maxChoices} option${maxChoices === 1 ? "" : "s"}.`
        : `Choose between ${selection.minChoices ?? 1} and ${maxChoices} options.`;
  const choices = selection.useDropdown
    ? `<label class="selection-choice selection-dropdown"><select id="selection-dropdown-${esc(selection.id)}" name="selection-${esc(selection.id)}">${selection.minChoices === 0 ? '<option value="">Choose an option</option>' : ""}${selection.choices.map((choice) => `<option value="${esc(choice.index)}">${esc(choice.description)}</option>`).join("")}</select></label>`
    : selection.choices
        .map(
          (choice) =>
            `<label class="selection-choice"><input type="${maxChoices === 1 ? "radio" : "checkbox"}" name="selection-${esc(selection.id)}" value="${esc(choice.index)}" data-choice-index="${esc(choice.index)}" /><span>${esc(choice.description)}</span></label>`,
        )
        .join("");
  const description = selection.description
    ? `<p class="selection-description">${esc(selection.description)}</p>`
    : "";
  const errorHtml = error
    ? `<div class="selection-error" role="alert">${esc(error)}</div>`
    : `<div class="selection-error" role="alert"></div>`;
  return `<article class="play-card selection-card"><h3>${esc(selection.title)}</h3><div class="play-card-body selection-body">${description}<p class="selection-instruction">${esc(instruction)}</p><div class="selection-choice-list">${choices}</div></div></article>${errorHtml}<div class="selection-controls"><button id="selection-select" class="card-ok" type="button">Select</button>${selection.minChoices === 0 ? '<button id="selection-cancel" class="card-ok" type="button">Cancel</button>' : ""}</div>`;
}

import { hexDistance } from "@common/hexmap.js";
import type { Selection } from "../../types";
import type { GameStore } from "../../cache/game-store";

export function validateSelection(
  selection: Selection,
  selectedIndexes: number[],
  store: GameStore,
) {
  const min = selection.minChoices ?? 1;
  const max = selection.maxChoices ?? 1;
  if (selectedIndexes.length < min || selectedIndexes.length > max)
    return `Select between ${min} and ${max} choices.`;
  if (selection.hexSelection) {
    const origin = store.hexes.get(selection.hexSelection.originHex);
    if (!origin) return "Selected origin hex is not valid.";
    const choice = selection.choices.find(
      (item) => item.index === selectedIndexes[0],
    );
    if (!choice) return "Selection choice not found.";
    const target = store.hexes.get(choice.data);
    if (!target) return "Selected hex is not valid.";
    if (hexDistance(origin, target) > selection.hexSelection.radius)
      return "Selected hex is out of range.";
  }
  return null;
}

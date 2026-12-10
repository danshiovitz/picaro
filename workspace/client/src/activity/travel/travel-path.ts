import {
  hexDistance,
  shortestHexPath,
  hexIndexByCoord,
} from "@common/hexmap.js";
import type { Hex } from "../../types";

export function adjacent(a: Hex, b: Hex) {
  return hexDistance(a, b) === 1;
}

export function shortestPathByName(
  hexes: Hex[],
  from: string,
  to: string,
): string[] {
  const start = hexes.findIndex((hex) => hex.name === from);
  const end = hexes.findIndex((hex) => hex.name === to);
  if (start < 0 || end < 0) return [from];
  return shortestHexPath(hexes, hexIndexByCoord(hexes), start, end).map(
    (index) => hexes[index].name,
  );
}

import type { Hex, AvailableSpecialAction } from "../types";

export interface TooltipHexData {
  terrain: string;
  regionName?: string;
  regionDifficulty?: number;
  claims: string;
  entities: Array<{ id: string; name: string }>;
}

export interface TooltipActionGroup {
  entityId: string;
  name: string;
  actions: AvailableSpecialAction[];
}

export interface TooltipEncounter {
  id: string;
  title: string;
}

export function buildMapTooltipLines(
  hex: Hex,
  data: TooltipHexData,
  encounter: TooltipEncounter | undefined,
  specialActions: AvailableSpecialAction[],
  nearbyGroups: TooltipActionGroup[],
  esc: (value: unknown) => string,
): [string, string][] {
  const regionStars = data.regionDifficulty
    ? "★".repeat(data.regionDifficulty)
    : "";
  const lines: [string, string][] = [
    ["Terrain", esc(data.terrain)],
    [
      "Region",
      esc(`${data.regionName ?? ""}${regionStars ? ` ${regionStars}` : ""}`),
    ],
  ];
  if (data.claims) lines.push(["Claims", data.claims]);
  if (data.entities.length) {
    lines.push([
      "Entities",
      data.entities
        .map(
          (entity) =>
            `<a class="encyclopedia-entity-link" href="#" data-encyclopedia-entity-id="${esc(entity.id)}">${esc(entity.name)}</a>`,
        )
        .join(", "),
    ]);
  }
  if (encounter)
    lines.push([
      "Encounter",
      `<a class="encounter-link" href="#" data-encounter-id="${esc(encounter.id)}">${esc(encounter.title)}</a>`,
    ]);
  if (specialActions.length)
    lines.push([
      "Special Actions",
      specialActions
        .map(
          (action) =>
            `<a class="special-action-popup-link" href="#" data-action-id="${esc(action.id)}" data-target-hex="${esc(hex.name)}">${esc(action.name)}</a>`,
        )
        .join("<br/>"),
    ]);
  if (nearbyGroups.length)
    lines.push([
      "Nearby Actions",
      nearbyGroups
        .map(
          (group) =>
            `<div>${esc(group.name)} ${group.actions
              .map(
                (action) =>
                  `<a class="special-action-popup-link" href="#" data-action-id="${esc(action.id)}" data-target-hex="${esc(hex.name)}" data-target-name="${esc(group.name)}" data-entity-id="${esc(group.entityId)}">${esc(action.name)}</a>`,
              )
              .join(" ")}</div>`,
        )
        .join("<br/>"),
    ]);
  return lines;
}

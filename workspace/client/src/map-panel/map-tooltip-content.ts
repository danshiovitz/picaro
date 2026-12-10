import type { Entity } from "../types";

export function renderClaims(
  claimIds: string[],
  getEntity: (id: string) => Entity | undefined,
  esc: (value: unknown) => string,
) {
  const counts = new Map<string, number>();
  for (const id of claimIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts.entries()]
    .map(([id, count]) => {
      const entity = getEntity(id);
      if (!entity) return "";
      const name = `<a class="encyclopedia-entity-link" href="#" data-encyclopedia-entity-id="${esc(entity.id)}">${esc(entity.name)}</a>`;
      const icon = `<img class="claim-icon" src="/images/claims/${esc(entity.claimIcon)}.svg" alt="" />`;
      return `${name} ${icon}${count > 1 ? ` (x${count})` : ""}`;
    })
    .filter(Boolean)
    .join(", ");
}

export function renderMapTooltip(
  title: string,
  hexName: string,
  details: Array<[string, string]>,
  esc: (value: unknown) => string,
) {
  const body = details
    .map(([label, value]) => `<p><b>${label}:</b> ${value}</p>`)
    .join("");
  return `<button id="close">×</button><h3><a class="hex-name-link" href="#" data-hex-name="${esc(hexName)}">${esc(title)}</a></h3>${body}<a id="move-here" class="move-here-link" href="#">Move here</a>`;
}

export interface EncyclopediaRenderHelpers {
  esc(value: unknown): string;
}

export function renderNameList(
  items: { id: string; name: string }[],
  esc: EncyclopediaRenderHelpers["esc"],
) {
  return items.length
    ? `<ul class="encyclopedia-list">${items.map((item) => `<li><a href="#" class="encyclopedia-link" data-encyclopedia-entity-id="${esc(item.id)}">${esc(item.name)}</a></li>`).join("")}</ul>`
    : `<p class="encyclopedia-empty">None</p>`;
}

export function renderCollapsibleSection(
  key: string,
  title: string,
  body: string,
  collapsed: boolean,
  esc: EncyclopediaRenderHelpers["esc"],
) {
  return `<section class="summary-section ${collapsed ? "collapsed" : "expanded"}" data-encyclopedia-section="${esc(key)}"><div class="summary-section-header"><span>${esc(title)}</span><button class="summary-toggle" type="button" data-encyclopedia-toggle="${esc(key)}" aria-label="${collapsed ? "Expand" : "Collapse"} ${esc(title)}">${collapsed ? "+" : "−"}</button></div><div class="summary-section-body">${body}</div></section>`;
}

export function renderClock(
  clock: { currentValue: number; maxValue: number },
  esc: EncyclopediaRenderHelpers["esc"],
) {
  const size = 44;
  const center = size / 2;
  const radius = size / 2 - 1;
  const slices = Array.from({ length: clock.maxValue }, (_, index) => {
    const start = -Math.PI / 2 + (index * 2 * Math.PI) / clock.maxValue;
    const end = -Math.PI / 2 + ((index + 1) * 2 * Math.PI) / clock.maxValue;
    const x1 = center + radius * Math.cos(start);
    const y1 = center + radius * Math.sin(start);
    const x2 = center + radius * Math.cos(end);
    const y2 = center + radius * Math.sin(end);
    return `<path class="clock-slice ${index < clock.currentValue ? "filled" : "empty"}" d="M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2} Z"></path>`;
  }).join("");
  return `<svg class="clock-display" viewBox="0 0 ${size} ${size}" aria-label="${esc(clock.currentValue)} of ${esc(clock.maxValue)} segments">${slices}</svg>`;
}

export interface MapBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export function fitMapZoom(
  bounds: MapBounds,
  viewportWidth: number,
  viewportHeight: number,
  padding = 90,
) {
  const width = Math.max(1, bounds.maxX - bounds.minX + padding * 2);
  const height = Math.max(1, bounds.maxY - bounds.minY + padding * 2);
  return Math.max(
    0.05,
    Math.min(
      1.6,
      Math.min(
        Math.max(1, viewportWidth - 24) / width,
        Math.max(1, viewportHeight - 24) / height,
      ),
    ),
  );
}

export function centerMapScroll(
  scroll: HTMLElement,
  point: { x: number; y: number },
  bounds: MapBounds,
  zoom: number,
  tableauHeight: number,
  padding = 90,
) {
  const left = (point.x - (bounds.minX - padding)) * zoom;
  const top = (point.y - (bounds.minY - padding)) * zoom;
  const viewportWidth = Math.max(1, scroll.clientWidth);
  const viewportHeight = Math.max(1, scroll.clientHeight - tableauHeight);
  const clamp = (value: number, max: number) =>
    Math.max(0, Math.min(value, max));
  scroll.scrollLeft = clamp(
    left - viewportWidth / 2,
    Math.max(0, scroll.scrollWidth - viewportWidth),
  );
  scroll.scrollTop = clamp(
    top - viewportHeight / 2,
    Math.max(0, scroll.scrollHeight - viewportHeight),
  );
}

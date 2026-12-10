import type { Hex, Terrain, Token } from "../types";

const SVG_NS = "http://www.w3.org/2000/svg";

export interface MapRendererOptions {
  root: HTMLElement;
  hexes: Hex[];
  terrains: ReadonlyMap<string, Terrain>;
  tokensAt(hexName: string): Token[];
  claimEntity(id: string): { claimIcon?: string } | undefined;
  hasEncounter(hexName: string): boolean;
  hasSpecialAction(hexName: string): boolean;
  route: string[] | null;
  zoom: number;
  size: number;
  origin: { x: number; y: number };
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  selectionHex?: string;
  showRegionBorders: boolean;
  regionId(hex: Hex): string | number | undefined;
  sharedEdge(
    a: Hex,
    b: Hex,
  ): [{ x: number; y: number }, { x: number; y: number }] | null;
  neighborIndex(hex: Hex): number | undefined;
  onHexClick(hex: Hex, anchor: DOMRect): void;
  onHexHover(hex: Hex, anchor: DOMRect): void;
}

function center(hex: Hex, size: number, origin: { x: number; y: number }) {
  return {
    x: Math.sqrt(3) * size * (hex.q + hex.r / 2) + origin.x,
    y: size * 1.5 * hex.r + origin.y,
  };
}

export function renderMap(options: MapRendererOptions) {
  const { root, hexes, size, origin, bounds, zoom } = options;
  root.innerHTML = "";
  const padding = 90;
  const width = Math.max(1, bounds.maxX - bounds.minX + padding * 2);
  const height = Math.max(1, bounds.maxY - bounds.minY + padding * 2);
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.style.width = `${width * zoom}px`;
  svg.style.height = `${height * zoom}px`;
  svg.setAttribute(
    "viewBox",
    `${bounds.minX - padding} ${bounds.minY - padding} ${width} ${height}`,
  );
  const defs = document.createElementNS(SVG_NS, "defs");
  options.terrains.forEach((terrain) => {
    defs.innerHTML += `<pattern id="p-${terrain.icon}" width="12" height="12" patternUnits="userSpaceOnUse"><image href="/images/terrain/${terrain.icon}.svg" width="12" height="12"/></pattern>`;
  });
  svg.append(defs);

  for (const hex of hexes) {
    const { x, y } = center(hex, size, origin);
    const terrain = options.terrains.get(hex.terrain);
    if (!terrain) continue;
    const group = document.createElementNS(SVG_NS, "g");
    group.classList.add("hex");
    if (options.selectionHex === hex.name)
      group.classList.add("selected-selection-hex");
    group.dataset.name = hex.name;
    const points = Array.from({ length: 6 }, (_, i) => {
      const angle = (Math.PI / 180) * (60 * i - 30);
      return `${x + size * Math.cos(angle)},${y + size * Math.sin(angle)}`;
    }).join(" ");
    group.innerHTML = `<polygon points="${points}" fill="${terrain.color}" stroke="#222"/><polygon points="${points}" fill="url(#p-${terrain.icon})" opacity=".35" stroke="#222"/>`;
    if (zoom > 0.45)
      group.innerHTML += `<text x="${x}" y="${y - 24}" text-anchor="middle" class="name">${hex.name}</text>`;
    const tokens = options.tokensAt(hex.name);
    tokens.forEach((token, index) => {
      const separate = zoom > 0.38;
      group.innerHTML += `<image href="/images/tokens/${token.icon}.svg" x="${x - 18 + (separate ? (index - (tokens.length - 1) / 2) * 24 : 0)}" y="${y - 18}" width="36" height="36"/>`;
    });
    if (zoom > 0.55)
      hex.claims.forEach((id, index) => {
        const claimer = options.claimEntity(id);
        if (claimer?.claimIcon)
          group.innerHTML += `<image href="/images/claims/${claimer.claimIcon}.svg" x="${x - 24 + index * 16}" y="${y + 22}" width="14" height="14"/>`;
      });
    if (options.hasEncounter(hex.name) || options.hasSpecialAction(hex.name))
      group.innerHTML += `<text x="${x}" y="${y + 10}" text-anchor="middle" class="encounter-star" aria-hidden="true">★</text>`;
    group.onclick = (event) => {
      event.stopPropagation();
      options.onHexClick(hex, group.getBoundingClientRect());
    };
    let timer: ReturnType<typeof setTimeout>;
    group.onmouseenter = () => {
      timer = setTimeout(
        () => options.onHexHover(hex, group.getBoundingClientRect()),
        700,
      );
    };
    group.onmouseleave = () => clearTimeout(timer);
    svg.append(group);
  }

  if (options.showRegionBorders && zoom >= 0.45) {
    const overlay = document.createElementNS(SVG_NS, "g");
    overlay.classList.add("region-border-overlay");
    hexes.forEach((hex, index) => {
      for (const [dq, dr] of [
        [1, 0],
        [1, -1],
        [0, -1],
        [-1, 0],
        [-1, 1],
        [0, 1],
      ] as const) {
        const neighbor = options.neighborIndex({
          ...hex,
          q: hex.q + dq,
          r: hex.r + dr,
        } as Hex);
        if (neighbor === undefined || neighbor <= index) continue;
        const other = hexes[neighbor];
        if (!other || options.regionId(hex) === options.regionId(other))
          continue;
        const edge = options.sharedEdge(hex, other);
        if (!edge) continue;
        const line = document.createElementNS(SVG_NS, "line");
        line.setAttribute("x1", String(edge[0].x));
        line.setAttribute("y1", String(edge[0].y));
        line.setAttribute("x2", String(edge[1].x));
        line.setAttribute("y2", String(edge[1].y));
        line.classList.add("region-border");
        overlay.append(line);
      }
    });
    svg.append(overlay);
  }

  if (options.route && options.route.length > 1) {
    const overlay = document.createElementNS(SVG_NS, "g");
    overlay.classList.add("route-overlay");
    for (let i = 1; i < options.route.length; i++) {
      const a = hexes.find((hex) => hex.name === options.route![i - 1]);
      const b = hexes.find((hex) => hex.name === options.route![i]);
      if (!a || !b) continue;
      const ac = center(a, size, origin),
        bc = center(b, size, origin);
      const line = document.createElementNS(SVG_NS, "line");
      line.setAttribute("x1", String(ac.x));
      line.setAttribute("y1", String(ac.y));
      line.setAttribute("x2", String(bc.x));
      line.setAttribute("y2", String(bc.y));
      overlay.append(line);
    }
    svg.append(overlay);
  }
  root.append(svg);
}

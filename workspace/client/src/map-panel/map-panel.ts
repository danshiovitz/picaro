import { hexCenter, sharedHexEdge } from "@common/hexmap.js";
import type { Hex, Terrain, Token } from "../types";
import { bindMapControls } from "./map-controls";
import { renderMap } from "./map-renderer";
import { centerMapScroll, fitMapZoom } from "./map-viewport";

export interface MapPanelState {
  zoom: number;
  manualZoom: boolean;
  showRegionBorders: boolean;
  centerAfterDrawHex: string | null;
}

export interface MapPanelOptions {
  map: HTMLElement;
  mapScroll: HTMLElement;
  tableauHeight(): number;
  zoomLabel?: HTMLElement | null;
  size: number;
  origin: { x: number; y: number };
  getHexes(): Hex[];
  getTerrains(): ReadonlyMap<string, Terrain>;
  tokensAt(name: string): Token[];
  claimEntity(id: string): { claimIcon?: string } | undefined;
  hasEncounter(name: string): boolean;
  hasSpecialAction(name: string): boolean;
  getRoute(): string[] | null;
  getSelectionHex(): string | undefined;
  regionId(hex: Hex): string | number | undefined;
  isInteractionBlocked(): boolean;
  isTravelActive(): boolean;
  isSelectionActive(): boolean;
  selectSelectionHex(hexName: string): void;
  selectRouteHex(hex: Hex): void;
  showTooltip(hex: Hex, anchor: DOMRect): void;
  onSnap(): void;
  onToggleBorders?(enabled: boolean): void;
}

/** Owns map viewport state, drawing, sizing, and map control wiring. */
export function createMapPanel(options: MapPanelOptions) {
  const state: MapPanelState = {
    zoom: 0.72,
    manualZoom: false,
    showRegionBorders: false,
    centerAfterDrawHex: null,
  };
  const indexByCoord = () =>
    new Map(
      options
        .getHexes()
        .map((hex, index) => [`${hex.q},${hex.r}`, index] as const),
    );
  const mapBounds = () =>
    options.getHexes().reduce(
      (acc, hex) => {
        const { x, y } = hexCenter(hex, stateSize(), options.origin);
        return {
          minX: Math.min(acc.minX, x - stateSize()),
          minY: Math.min(acc.minY, y - stateSize()),
          maxX: Math.max(acc.maxX, x + stateSize()),
          maxY: Math.max(acc.maxY, y + stateSize()),
        };
      },
      { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity },
    );
  const stateSize = () => options.size;

  function fit() {
    state.zoom = fitMapZoom(
      mapBounds(),
      options.mapScroll.clientWidth,
      options.mapScroll.clientHeight - options.tableauHeight(),
    );
  }

  function centerOnHex(hexName: string) {
    const hex = options.getHexes().find((item) => item.name === hexName);
    if (!hex) return;
    centerMapScroll(
      options.mapScroll,
      hexCenter(hex, stateSize(), options.origin),
      mapBounds(),
      state.zoom,
      options.tableauHeight(),
    );
  }

  function syncInteractionMode() {
    options.map.classList.toggle(
      "travel-mode",
      options.isTravelActive() || options.isSelectionActive(),
    );
  }

  function draw() {
    syncInteractionMode();
    options.zoomLabel &&
      (options.zoomLabel.textContent = `${Math.round(state.zoom * 100)}%`);
    const bounds = mapBounds();
    const indexes = indexByCoord();
    renderMap({
      root: options.map,
      hexes: options.getHexes(),
      terrains: options.getTerrains(),
      tokensAt: options.tokensAt,
      claimEntity: options.claimEntity,
      hasEncounter: options.hasEncounter,
      hasSpecialAction: options.hasSpecialAction,
      route: options.getRoute(),
      zoom: state.zoom,
      size: stateSize(),
      origin: options.origin,
      bounds,
      selectionHex: options.getSelectionHex(),
      showRegionBorders: state.showRegionBorders,
      regionId: options.regionId,
      neighborIndex: (hex) => indexes.get(`${hex.q},${hex.r}`),
      sharedEdge: (a, b) => {
        const edge = sharedHexEdge(a, b, stateSize(), options.origin);
        return edge ? [edge[0], edge[1]] : null;
      },
      onHexClick: (hex, anchor) => {
        if (options.isInteractionBlocked()) return;
        if (options.isSelectionActive()) {
          options.selectSelectionHex(hex.name);
        } else if (options.isTravelActive()) {
          options.selectRouteHex(hex);
        } else {
          options.showTooltip(hex, anchor);
        }
      },
      onHexHover: (hex, anchor) => {
        if (
          !options.isInteractionBlocked() &&
          !options.isTravelActive() &&
          !options.isSelectionActive()
        ) {
          options.showTooltip(hex, anchor);
        }
      },
    });
    const centerTarget = state.centerAfterDrawHex;
    if (centerTarget) {
      state.centerAfterDrawHex = null;
      requestAnimationFrame(() => centerOnHex(centerTarget));
    }
  }

  function redraw() {
    if (!state.manualZoom) fit();
    draw();
  }

  bindMapControls({
    map: options.map,
    onZoom(delta) {
      state.manualZoom = true;
      state.zoom = Math.max(0.22, Math.min(1.6, state.zoom + delta));
      draw();
    },
    onFit() {
      state.manualZoom = false;
      fit();
      draw();
    },
    onSnap: options.onSnap,
    onToggleBorders(enabled) {
      state.showRegionBorders = enabled;
      options.onToggleBorders?.(enabled);
      draw();
    },
    onResize: redraw,
  });

  return {
    state(): MapPanelState {
      return state;
    },
    redraw,
    draw,
    fit,
    centerOnHex,
    syncInteractionMode,
    snapToHex(hexName: string) {
      state.manualZoom = true;
      state.zoom = 1;
      state.centerAfterDrawHex = hexName;
      draw();
    },
    snapToPlayer: options.onSnap,
    zoomIn() {
      state.manualZoom = true;
      state.zoom = Math.min(1.6, state.zoom + 0.1);
      draw();
    },
    zoomOut() {
      state.manualZoom = true;
      state.zoom = Math.max(0.22, state.zoom - 0.1);
      draw();
    },
  };
}

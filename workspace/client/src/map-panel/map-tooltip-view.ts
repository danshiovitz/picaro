import type { Hex, AvailableSpecialAction } from "../types";
import type { GameStore } from "../cache/game-store";
import type { TableauCard } from "../types";
import { renderClaims, renderMapTooltip } from "./map-tooltip-content";
import { buildMapTooltipLines } from "./map-tooltip-data";
import { createMapTooltipController } from "./map-tooltip-controller";

export interface MapTooltipViewOptions {
  tip: HTMLElement;
  store: GameStore;
  getEncounter(hexName: string): TableauCard | undefined;
  getSpecialActions(hexName: string): AvailableSpecialAction[];
  getNearbyActionGroups(hexName: string): Array<{
    entityId: string;
    name: string;
    actions: AvailableSpecialAction[];
  }>;
  isMoveDisabled(): boolean;
  onSnapToHex(hexName: string): void;
  onMoveToHex(hexName: string): void;
  onOpenEncounter(id: string): void;
  onSpecialAction(
    actionId: string,
    targetHex?: string,
    entityId?: string,
    targetName?: string,
  ): void;
  onOpenEntity(id: string): void;
  esc(value: unknown): string;
}

/** Composes tooltip data from the game cache and renders the tooltip. */
export function createMapTooltipView(options: MapTooltipViewOptions) {
  const formatClaims = (claimIds: string[]) =>
    renderClaims(claimIds, (id) => options.store.entity(id), options.esc);

  return createMapTooltipController({
    tip: options.tip,
    render(hex: Hex) {
      const fullHex = options.store.fullHex(hex.name)!;
      const details = buildMapTooltipLines(
        hex,
        {
          terrain: fullHex.terrain,
          regionName: fullHex.regionObj?.name,
          regionDifficulty: fullHex.regionObj?.base_difficulty,
          claims: formatClaims(fullHex.claims),
          entities: fullHex.tokenObjs.map((obj) => ({
            id: obj.id,
            name: obj.name,
          })),
        },
        options.getEncounter(hex.name),
        options.getSpecialActions(hex.name),
        options.getNearbyActionGroups(hex.name),
        options.esc,
      );
      return renderMapTooltip(fullHex.name, hex.name, details, options.esc);
    },
    isMoveDisabled: options.isMoveDisabled,
    onSnapToHex: options.onSnapToHex,
    onMoveToHex: options.onMoveToHex,
    onOpenEncounter: options.onOpenEncounter,
    onSpecialAction: options.onSpecialAction,
    onOpenEntity: options.onOpenEntity,
  });
}

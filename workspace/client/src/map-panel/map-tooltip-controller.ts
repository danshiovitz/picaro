import type { Hex } from "../types";
import { bindTooltipInteractions } from "./map-interactions";

export interface MapTooltipControllerOptions {
  tip: HTMLElement;
  render(hex: Hex): string;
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
}

export function createMapTooltipController(
  options: MapTooltipControllerOptions,
) {
  function hide() {
    options.tip.style.display = "none";
  }
  function show(hex: Hex, anchor: DOMRect) {
    const tip = options.tip;
    tip.style.display = "block";
    tip.style.visibility = "hidden";
    tip.style.left = "0px";
    tip.style.top = "0px";
    tip.innerHTML = options.render(hex);
    const bounds = tip.getBoundingClientRect();
    const gap = 12;
    let x = anchor.right + gap;
    let y = anchor.top;
    if (x + bounds.width > window.innerWidth)
      x = anchor.left - bounds.width - gap;
    if (y + bounds.height > window.innerHeight)
      y = window.innerHeight - bounds.height - gap;
    tip.style.left = `${Math.max(gap, x)}px`;
    tip.style.top = `${Math.max(gap, y)}px`;
    tip.style.visibility = "visible";
    bindTooltipInteractions({
      tip,
      hex,
      disabled: options.isMoveDisabled(),
      onClose: hide,
      onSnapToHex: options.onSnapToHex,
      onMoveToHex: options.onMoveToHex,
      onOpenEncounter: options.onOpenEncounter,
      onSpecialAction: options.onSpecialAction,
      onOpenEntity: options.onOpenEntity,
    });
  }
  return { show, hide };
}

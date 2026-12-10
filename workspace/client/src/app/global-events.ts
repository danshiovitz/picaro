export interface GlobalEventOptions {
  onHexLink(hexName: string): void;
  isTipTarget(target: EventTarget | null): boolean;
  hideTip(): void;
}

/** Installs document-level interactions owned by the application shell. */
export function bindGlobalEvents(options: GlobalEventOptions): () => void {
  const onClick = (event: MouseEvent) => {
    const target = event.target;
    const link =
      target instanceof HTMLElement
        ? target.closest<HTMLAnchorElement>("[data-hex-name]")
        : null;
    if (link) {
      event.preventDefault();
      const hexName = link.dataset.hexName;
      if (hexName) options.onHexLink(hexName);
    }

    if (!options.isTipTarget(target)) options.hideTip();
  };

  document.addEventListener("click", onClick);
  return () => document.removeEventListener("click", onClick);
}

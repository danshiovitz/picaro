export interface MapControlOptions {
  map: HTMLElement;
  onZoom(delta: number): void;
  onFit(): void;
  onSnap(): void;
  onToggleBorders(enabled: boolean): void;
  onResize(): void;
}

export function bindMapControls(options: MapControlOptions) {
  options.map.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      options.onZoom(event.deltaY < 0 ? 0.08 : -0.08);
    },
    { passive: false },
  );
  document
    .querySelector("#plus")
    ?.addEventListener("click", () => options.onZoom(0.1));
  document
    .querySelector("#minus")
    ?.addEventListener("click", () => options.onZoom(-0.1));
  document.querySelector("#fit")?.addEventListener("click", options.onFit);
  document.querySelector("#snap")?.addEventListener("click", options.onSnap);
  document
    .querySelector("#show-region-borders")
    ?.addEventListener("change", (event) =>
      options.onToggleBorders((event.target as HTMLInputElement).checked),
    );
  window.addEventListener("resize", options.onResize);
}

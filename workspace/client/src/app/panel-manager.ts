export function createExistingPanelManager<T extends string>(
  tabs: HTMLButtonElement[],
  contents: HTMLElement[],
  initial: T,
  onActivated?: (tab: T) => void,
) {
  let active = initial;
  function setActive(tab: T) {
    active = tab;
    tabs.forEach((button) => {
      const selected = button.dataset.panelTab === tab;
      button.classList.toggle("active", selected);
      button.setAttribute("aria-selected", String(selected));
    });
    contents.forEach((panel) => {
      panel.hidden = panel.dataset.panelContent !== tab;
    });
    onActivated?.(tab);
  }
  tabs.forEach((button) =>
    button.addEventListener("click", () => {
      const tab = button.dataset.panelTab as T | undefined;
      if (tab) setActive(tab);
    }),
  );
  setActive(initial);
  return { setActive, getActive: () => active };
}

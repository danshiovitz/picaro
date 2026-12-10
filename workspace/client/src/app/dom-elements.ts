export type PanelTab = "character" | "activity" | "logs" | "encyclopedia";

export interface AppElements {
  map: HTMLElement;
  mapScroll: HTMLElement;
  tip: HTMLElement;
  stats: HTMLElement;
  activityPanel: HTMLElement;
  activityPanelBody: HTMLElement;
  activityActions: HTMLElement;
  encyclopediaPanel: HTMLElement;
  recentLogs: HTMLElement;
  logsResults: HTMLElement;
  logsSearch: HTMLFormElement;
  tableau: HTMLElement;
  zoomLabel: HTMLElement | null;
  panelTabs: HTMLButtonElement[];
  panelContents: HTMLElement[];
  actionButtons: HTMLButtonElement[];
  specialActions: HTMLElement;
  entityPopup: HTMLElement;
  entityPopupContent: HTMLElement;
  entityPopupClose: HTMLButtonElement;
}

function required<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element)
    throw new Error(`Required application element not found: ${selector}`);
  return element;
}

/** Resolves the shell's stable DOM contract in one place. Feature code should
 * receive these elements rather than knowing the application's selectors. */
export function findAppElements(): AppElements {
  return {
    map: required("#map"),
    mapScroll: required("#map-scroll"),
    tip: required("#tip"),
    stats: required("#character-stats"),
    activityPanel: required("#activity-panel"),
    activityPanelBody: required("#activity-panel-body"),
    activityActions: required("#activity-actions"),
    encyclopediaPanel: required("#encyclopedia-panel"),
    recentLogs: required("#recent-logs"),
    logsResults: required("#logs-results"),
    logsSearch: required("#logs-search"),
    tableau: required(".tableau"),
    zoomLabel: document.querySelector<HTMLElement>("#z"),
    panelTabs: [
      ...document.querySelectorAll<HTMLButtonElement>("[data-panel-tab]"),
    ],
    panelContents: [
      ...document.querySelectorAll<HTMLElement>("[data-panel-content]"),
    ],
    actionButtons: [
      ...document.querySelectorAll<HTMLButtonElement>(".action-button"),
    ],
    specialActions: required("#special-actions"),
    entityPopup: required("#entity-popup"),
    entityPopupContent: required("#entity-popup-content"),
    entityPopupClose: required("#entity-popup-close"),
  };
}

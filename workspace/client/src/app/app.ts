import { GameStore } from "../cache/game-store";
import { EffectType } from "../types";
import type {
  AnnotatedValue,
  Effect,
  Faction,
  GameData,
  Hex,
  Condition,
  Item,
  Token,
  PlayerEntity,
  Entity,
  AvailableSpecialAction,
  SpecialAction,
  TableauCard,
  TableauData,
} from "../types";

import type { ApiClient } from "../api/api-client";
import { labelForEffectType } from "../rules/effect-registry";
import { esc, finalValue, renderEntityValue } from "../ui/formatting";
import {
  formatEffects as formatActivityEffects,
  canAffordEffects,
} from "../activity/activity-costs";
import {
  renderActiveEncounterCard,
  renderEncounterPreview,
  renderDisguisedEncounter,
  renderEncounterSummary,
  renderEncounterResults,
} from "../activity/encounters/encounter-renderer";
import {
  actionsAtHex,
  nearbyEntityGroups,
} from "../activity/special-action-flow";
import { renderSpecialActionButton as renderActivitySpecialActionButton } from "../activity/special-action-renderer";
import {
  renderNotificationCard,
  renderActivityError,
} from "../activity/notification-flow-controller";
import {
  bindSpecialActionButtons,
  createSpecialActionsPanel,
  renderSpecialActionPrompt,
} from "../activity/special-actions-panel";
import {
  createActivityPanel,
  bindActivityActionButtons,
} from "../activity/activity-panel";
import { createActivityApi } from "../api/activity-api";
import { createGameApi } from "../api/game-api";
import { renderApplicationShell } from "../ui/layout";
import { createExistingPanelManager } from "./panel-manager";
import { createMapPanel } from "../map-panel/map-panel";
import { renderEntityPopup } from "../ui/entity-popup";
import { createEntityPopupController } from "../ui/entity-popup-controller";
import {
  displayEntityName,
  renderItemDetails,
} from "../panels/encyclopedia/encyclopedia-details";
import { createEncyclopediaPanel } from "../panels/encyclopedia/encyclopedia-panel";
import { createLogsPanel } from "../panels/logs/logs-panel";
import { createCharacterPanelRuntime } from "../panels/character/character-panel-runtime";
import { renderClock as renderEncyclopediaClock } from "../panels/encyclopedia/encyclopedia-renderers";
import { createActivityRuntime } from "../activity/activity-runtime";
import { createTravelCoordinator } from "../activity/travel/travel-coordinator";
import { createEncyclopediaController } from "../panels/encyclopedia/encyclopedia-controller";
import { renderSelectionCard as renderActivitySelectionCard } from "../activity/selection/selection-renderer";
import {
  renderActionCard,
  renderTravelCard,
} from "../activity/action-card-renderer";
import {
  renderTableauCard,
  createTableauPanel,
} from "../map-panel/tableau-renderer";
import { createMapTooltipView } from "../map-panel/map-tooltip-view";
import { StoreSynchronizer } from "../cache/store-sync";
import { createActivityRefresh } from "../cache/activity-refresh";
import { loadInitialData } from "./bootstrap";
import { findAppElements, type PanelTab } from "./dom-elements";
import { bindGlobalEvents } from "./global-events";
import {
  bindCharacterEntityClicks,
  bindMapTooltipDismissal,
  bindTableauEncounterClicks,
} from "./feature-events";

let activeEncounterId: string | null = null;

function labelForType(type: string) {
  return labelForEffectType(type);
}

const formatEffects = (effects: Effect[]) =>
  formatActivityEffects(effects, labelForType);

type EncounterCard = TableauCard;

function render(
  root: HTMLElement,
  api: ApiClient,
  gameApi: ReturnType<typeof createGameApi>,
  store: GameStore,
  player: PlayerEntity,
  tableau: TableauData,
  initialSpecialActions: AvailableSpecialAction[],
) {
  let tableauData = tableau;
  let encounterById = new Map(
    tableauData.encounters.map(
      (encounter) => [encounter.id, encounter] as const,
    ),
  );
  let encounterByLocation = new Map(
    tableauData.encounters.map(
      (encounter) => [encounter.location, encounter] as const,
    ),
  );
  const itemNameCache = new Map<string, string>();
  for (const item of player.inventory) itemNameCache.set(item.id, item.name);

  function renderHexLink(hexName: string) {
    const hex = store.hexes.get(hexName);
    const label = hex?.name ?? hexName;
    return `<a href="#" class="encyclopedia-hex-link" data-hex-name="${esc(hexName)}">${esc(label)}</a>`;
  }

  renderApplicationShell(root, {
    tableauHtml: tableauData.encounters
      .map((encounter) => renderEncounterCard(encounter, player.skills))
      .join(""),
    sourceOptionsHtml: store.playerIds
      .map((id) => {
        const source = store.entity(id);
        return `<option value="${esc(id)}">${esc(source?.name ?? id)}</option>`;
      })
      .join(""),
  });
  const {
    map,
    mapScroll,
    tip,
    stats,
    activityPanel,
    activityPanelBody,
    activityActions,
    encyclopediaPanel,
    recentLogs: recentLogsEl,
    logsResults: logsResultsEl,
    logsSearch,
    tableau: tableauEl,
    zoomLabel,
    panelTabs,
    panelContents,
    actionButtons,
    specialActions: specialActionsEl,
    entityPopup,
    entityPopupContent,
    entityPopupClose,
  } = findAppElements();
  const logsPanel = createLogsPanel({
    api,
    store,
    search: logsSearch,
    recent: recentLogsEl,
    results: logsResultsEl,
    onOpenSource(sourceId) {
      openEntity(sourceId);
    },
  });
  let activePanelTab: PanelTab = "character";
  const size = 44;
  const mapOrigin = { x: 70, y: 60 };
  let specialActions = initialSpecialActions;

  const encyclopediaController = createEncyclopediaController();

  function isHexSelectionActive() {
    return Boolean(activityPanelController.selection()?.hexSelection);
  }

  const panelManager = createExistingPanelManager<PanelTab>(
    panelTabs,
    panelContents,
    "character",
    (tab) => {
      activePanelTab = tab;
      if (tab === "logs") void logsPanel.load();
    },
  );
  const setActivePanelTab = (tab: PanelTab) => panelManager.setActive(tab);

  const activityPanelController = createActivityPanel({
    panel: activityPanel,
    body: activityPanelBody,
    actions: activityActions,
    activate: () => setActivePanelTab("activity"),
    actionButtons,
    tableau: tableauEl,
    selectionControls: activityPanelBody,
    specialActionRoots: [specialActionsEl, stats, encyclopediaPanel],
    renderSpecialActions: renderSpecialActionList,
  });
  function clearPlay() {
    activityPanelController.clearSelection();
    mapPanel.syncInteractionMode();
    activityPanelController.clear();
  }

  let travelCoordinator: ReturnType<typeof createTravelCoordinator>;
  function maybeContinueOngoingTravel() {
    return travelCoordinator.continueOngoingTravel();
  }

  const specialActionsForHex = (hexName: string) =>
    actionsAtHex(specialActions, hexName);
  const nearbyEntityGroupsForHex = (hexName: string) =>
    nearbyEntityGroups(specialActions, hexName, store);
  function renderSpecialActionButton(
    action: AvailableSpecialAction,
    options: {
      targetHex?: string;
      targetName?: string;
      entityId?: string;
    } = {},
  ) {
    return renderActivitySpecialActionButton(
      action,
      esc,
      activityPanelController.isBusy() ||
        activityPanelController.blocksControls(),
      options,
    );
  }

  let specialActionsPanel: ReturnType<typeof createSpecialActionsPanel>;
  function renderSpecialActionList() {
    specialActionsPanel?.renderList();
  }

  async function refreshSpecialActions() {
    try {
      specialActions = await gameApi.getSpecialActions(player.id);
      renderSpecialActionList();
    } catch (err) {
      console.error(err);
    }
  }

  function showSpecialActionPrompt(
    action: SpecialAction,
    targetName?: string,
    entityId?: string,
  ) {
    specialActionsPanel.showPrompt(action, targetName, entityId);
  }

  function startSpecialAction(
    action: SpecialAction,
    targetHex: string,
    entityId?: string,
    targetName?: string,
  ) {
    travelCoordinator.startSpecialAction(
      action,
      targetHex,
      entityId,
      targetName,
    );
  }

  async function performSpecialAction(
    specialActionId: string,
    entityId?: string,
  ) {
    await activityFlow.specialAction(specialActionId, entityId);
  }

  function renderSummary() {
    characterPanel.renderPlayerSummary(stats, player, renderSummary);
  }

  function snapToHex(hexName: string) {
    if (!store.hexes.has(hexName)) return;
    mapPanel.snapToHex(hexName);
  }

  function snapToPlayer() {
    snapToHex(player.location);
  }

  function valueEquals(a: unknown, b: unknown) {
    return JSON.stringify(a) === JSON.stringify(b);
  }

  const entityPopupController = createEntityPopupController({
    popup: entityPopup,
    content: entityPopupContent,
    closeButton: entityPopupClose,
    render: (entity) =>
      renderEntityPopup(entity, esc, renderEntityValue, valueEquals),
  });
  const showEntityPopup = entityPopupController.show;
  const hideEntityPopup = entityPopupController.hide;

  const entityDisplayName = displayEntityName;
  const renderItemDetailBody = (entity: Item | Condition) =>
    renderItemDetails(entity, esc, renderEntityValue, valueEquals);

  const characterPanel = createCharacterPanelRuntime({
    store,
    getSpecialActions: () => specialActions,
    renderSpecialAction: renderSpecialActionButton,
    esc,
  });
  const renderNearbyActionsForEntity =
    characterPanel.renderNearbyActionsForEntity;
  const renderPlayerSummary = characterPanel.renderPlayerSummary;

  function renderEncounterCard(
    card: EncounterCard,
    skills: Record<string, number | AnnotatedValue> | undefined,
  ) {
    const faction = card.factionId
      ? (store.entity(card.factionId) as Faction | undefined)
      : undefined;
    return renderTableauCard(card, skills, {
      esc,
      renderHexLink,
      activeEncounterId,
      faction,
      labelForType,
      renderValue: renderEntityValue,
    });
  }

  const tableauPanel = createTableauPanel(tableauEl, renderEncounterCard);

  const renderClock = (clock: { currentValue: number; maxValue: number }) =>
    renderEncyclopediaClock(clock, esc);

  const encyclopediaPanelController = createEncyclopediaPanel({
    root: encyclopediaPanel,
    store,
    state: encyclopediaController,
    esc,
    displayName: entityDisplayName,
    renderClock,
    renderHexLink,
    renderItemDetails: renderItemDetailBody,
    renderNearbyActions: renderNearbyActionsForEntity,
    renderPlayerSummary,
    getPlayer: gameApi.getPlayer,
    onSnapToHex: snapToHex,
  });
  const renderEncyclopediaPanel = () => encyclopediaPanelController.render();

  function openEncounter(encounterId: string) {
    const encounter = encounterById.get(encounterId);
    if (encounter) showEncounterPreview(encounter);
  }

  function openEntity(entityId: string) {
    encyclopediaController.openEntity(entityId);
    setActivePanelTab("encyclopedia");
    renderEncyclopediaPanel();
    mapTooltipController.hide();
  }

  function showActivityError(message: string) {
    activityPanelController.show(renderActivityError(message, esc), false);
    document.querySelector("#card-ok")!.addEventListener("click", clearPlay);
  }

  function syncTableau(next: TableauData) {
    tableauData = next;
    encounterById = new Map(
      tableauData.encounters.map(
        (encounter) => [encounter.id, encounter] as const,
      ),
    );
    encounterByLocation = new Map(
      tableauData.encounters.map(
        (encounter) => [encounter.location, encounter] as const,
      ),
    );
    tableauPanel.render(tableauData, player.skills);
  }

  function syncGameEntities(next: GameData) {
    for (const entity of next.entities) {
      if (entity.schemaId === "item" && "name" in entity)
        itemNameCache.set(entity.id, String(entity.name));
    }
    store.replaceGame(next, player as unknown as Entity);
  }

  const storeSynchronizer = new StoreSynchronizer(store, api, () => player.id);

  const refreshActivityState = createActivityRefresh({
    synchronizer: storeSynchronizer,
    store,
    player,
    itemNameCache,
    onGame: syncGameEntities,
    onTableau: syncTableau,
    onSpecialActions: refreshSpecialActions,
    onRerender: renderAfterActivityRefresh,
  });

  const activityApi = createActivityApi(api, () => player.id);

  const activityRuntime = createActivityRuntime({
    api: activityApi,
    refresh: async (dirtyEntityIds) =>
      refreshActivityState(player.location, dirtyEntityIds),
    results: {
      clear: clearPlay,
      continueTravel: maybeContinueOngoingTravel,
      onSelection() {
        activeEncounterId = null;
      },
    },
    setBusy(value) {
      activityPanelController.setBusy(value);
    },
    showError: showActivityError,
    notification: {
      root: activityPanelBody,
      store,
      itemNameCache,
      getEntity: gameApi.getEntity,
      getItem: gameApi.getItem,
      renderCard: (title, lines) => renderNotificationCard(title, lines, esc),
      show: activityPanelController.show,
    },
    selection: {
      root: activityPanelBody,
      store,
      getSelection: activityPanelController.selection,
      setSelection: activityPanelController.setSelection,
      render: (selection) => renderActivitySelectionCard(selection, esc),
      show: activityPanelController.show,
      onSelectionModeChanged: () => mapPanel.syncInteractionMode(),
      onRedraw: () => mapPanel.draw(),
    },
    specialAction: {
      getActions: () => specialActions,
      player,
      store,
      activate: () => setActivePanelTab("activity"),
      showPrompt: showSpecialActionPrompt,
      startTravel: startSpecialAction,
    },
    travel: {
      getHexes: () => store.data.hexes,
      getCurrentLocation: () => player.location,
      getSpeed: () => finalValue(player.speed),
      isBlocked: () =>
        activityPanelController.isBusy() ||
        activityPanelController.blocksControls(),
      onRouteChanged: () => mapPanel.syncInteractionMode(),
      onModeChanged: () => mapPanel.syncInteractionMode(),
      onRedraw: () => mapPanel.draw(),
      onHideTip: () => mapTooltipController.hide(),
      onTravelComplete(remainingRoute) {
        travelCoordinator.completeTravel(remainingRoute);
      },
    },
    action: {
      root: activityPanelBody,
      player,
      canAffordTurn: () =>
        canAffordEffects(
          player,
          [{ type: EffectType.Turns, amount: 1 }],
          store,
        ),
      renderAction: (title, subtitle, image, canAfford, goId, cancelId) =>
        renderActionCard(title, subtitle, image, canAfford, goId, cancelId),
      renderTravel: (route, speed, canAfford) =>
        renderTravelCard(route, speed, canAfford, esc),
      getRoute: () => activityRuntime.travel.state().route ?? [],
      getSpeed: () => finalValue(player.speed),
      show: activityPanelController.show,
      clear: clearPlay,
      cancelTravel: exitTravelMode,
    },
    encounter: {
      active: {
        root: activityPanelBody,
        render: (card) =>
          `${renderEncounterSummary(card, esc)}${renderActiveEncounterCard(card, player.skills, store.entity(card.factionId ?? "") as Faction | undefined, { esc, labelForType, renderValue: renderEntityValue })}${renderEncounterResults(card, renderEntityValue, esc)}`,
        show: activityPanelController.show,
        clear: clearPlay,
        onActiveChanged(id) {
          activeEncounterId = id;
          syncTableau(tableauData);
        },
      },
      flow: {
        root: activityPanelBody,
        canAffordEncounter: () =>
          canAffordEffects(
            player,
            [{ type: EffectType.Turns, amount: 1 }],
            store,
          ),
        renderPreview: (card, canAfford) =>
          renderEncounterPreview(
            renderEncounterCard(card, player.skills),
            canAfford,
          ),
        renderDisguise: (title) => renderDisguisedEncounter(title, esc),
        show: activityPanelController.show,
        clear: clearPlay,
      },
      onFinishComplete: () => {
        activeEncounterId = null;
      },
    },
  });
  const activityFlow = activityRuntime.flow;
  specialActionsPanel = createSpecialActionsPanel({
    root: specialActionsEl,
    promptRoot: activityPanelBody,
    player,
    store,
    esc,
    getActions: () => specialActions,
    isDisabled: () =>
      activityPanelController.isBusy() ||
      activityPanelController.blocksControls(),
    renderButton: renderSpecialActionButton,
    canAfford: (action) => canAffordEffects(player, action.cost ?? [], store),
    formatCost: (action) => formatEffects(action.cost ?? []),
    renderPrompt: (action, title, cost, canAfford) =>
      renderSpecialActionPrompt(action, title, cost, canAfford, esc),
    showActivity: activityPanelController.show,
    clearActivity: clearPlay,
    execute: (actionId, entityId) => {
      void activityFlow.specialAction(actionId, entityId);
    },
  });
  const selectionFlow = activityRuntime.selection;
  const specialActionFlow = activityRuntime.specialAction;
  const travelFlow = activityRuntime.travel;
  const actionFlow = activityRuntime.action;
  travelCoordinator = createTravelCoordinator({
    flow: travelFlow,
    player,
    store,
    getSpecialActions: () => specialActions,
    showPrompt: showSpecialActionPrompt,
    showTravelCard: () => actionFlow.showTravel(),
    enterTravelMode,
    selectRouteHex,
    snapToHex,
    clearActivity: clearPlay,
  });
  bindSpecialActionButtons(specialActionsEl, specialActionFlow.handle);
  bindSpecialActionButtons(stats, specialActionFlow.handle);
  bindSpecialActionButtons(encyclopediaPanel, specialActionFlow.handle);

  const encounterFlow = activityRuntime.encounter;
  const showEncounterPreview = (card: EncounterCard) =>
    encounterFlow.preview(card);

  function enterTravelMode() {
    travelFlow.enter();
    if (travelFlow.state().route) showTravelCard();
  }

  const showCampCard = actionFlow.showCamp;
  const showScoutCard = actionFlow.showScout;
  const showTravelCard = actionFlow.showTravel;

  function exitTravelMode() {
    travelCoordinator.exitTravelMode();
  }

  function selectRouteHex(hex: Hex) {
    if (!travelFlow.state().route) return;
    travelFlow.select(hex);
    showTravelCard();
  }

  const mapTooltipController = createMapTooltipView({
    tip,
    store,
    getEncounter: (hexName) => encounterByLocation.get(hexName),
    getSpecialActions: specialActionsForHex,
    getNearbyActionGroups: nearbyEntityGroupsForHex,
    esc,
    isMoveDisabled: () =>
      activityPanelController.isBusy() ||
      activityPanelController.blocksControls(),
    onSnapToHex: snapToHex,
    onMoveToHex(hexName) {
      enterTravelMode();
      const target = store.hexes.get(hexName);
      if (travelFlow.state().route && target) selectRouteHex(target);
    },
    onOpenEncounter: openEncounter,
    onSpecialAction: (actionId, targetHex, entityId, targetName) =>
      specialActionFlow.link(actionId, targetHex, entityId, targetName),
    onOpenEntity: openEntity,
  });
  const showTip = mapTooltipController.show;
  bindGlobalEvents({
    onHexLink: snapToHex,
    isTipTarget: (target) => target instanceof Node && tip.contains(target),
    hideTip: mapTooltipController.hide,
  });

  function renderAfterActivityRefresh() {
    renderSummary();
    renderEncyclopediaPanel();
    const activeEntityPopup = entityPopupController.active();
    if (activeEntityPopup) {
      const refreshedPopupEntity = store.entity<Item | Condition>(
        activeEntityPopup.id,
      );
      if (refreshedPopupEntity) showEntityPopup(refreshedPopupEntity);
      else hideEntityPopup();
    }
    mapPanel.draw();
  }

  bindTableauEncounterClicks(tableauEl, {
    isBlocked: () =>
      activityPanelController.isBusy() ||
      activityPanelController.blocksControls(),
    openEncounter,
  });
  bindCharacterEntityClicks(stats, player, { showEntity: showEntityPopup });
  bindMapTooltipDismissal(map, mapTooltipController.hide);
  const mapPanel = createMapPanel({
    map,
    mapScroll,
    tableauHeight: () => tableauEl.offsetHeight,
    zoomLabel,
    size,
    origin: mapOrigin,
    getHexes: () => store.data.hexes,
    getTerrains: () => store.terrains,
    tokensAt: (name) => store.tokensForHex(name) as Token[],
    claimEntity: (id) => store.entity(id) as { claimIcon?: string } | undefined,
    hasEncounter: (name) => encounterByLocation.has(name),
    hasSpecialAction: (name) =>
      specialActions.some((action) => action.locations?.includes(name)),
    getRoute: () => travelFlow.state().route,
    getSelectionHex: selectionFlow.selectedHexName,
    regionId: (hex) => hex.region_id,
    isInteractionBlocked: () =>
      (activityPanelController.blocksControls() ||
        activityPanelController.isBusy()) &&
      !isHexSelectionActive(),
    isTravelActive: () => Boolean(travelFlow.state().route),
    isSelectionActive: isHexSelectionActive,
    selectSelectionHex: selectionFlow.selectHex,
    selectRouteHex,
    showTooltip: showTip,
    onSnap: snapToPlayer,
  });
  bindActivityActionButtons({
    travel: enterTravelMode,
    camp: showCampCard,
    scout: showScoutCard,
  });

  renderSummary();
  renderEncyclopediaPanel();
  activityPanelController.refreshControls();
  mapPanel.fit();
  mapPanel.draw();
}

export interface AppOptions {
  api: ApiClient;
  root: HTMLElement;
  playerRef: { value: string };
}

/** Creates the application after bootstrap data is available. Feature modules are
 * initialized here; the entry point only owns dependency creation and error handling. */
export async function createApp(options: AppOptions) {
  const initial = await loadInitialData(options.api, options.playerRef);
  const gameApi = createGameApi(options.api);
  render(
    options.root,
    options.api,
    gameApi,
    initial.store,
    initial.player,
    initial.tableau,
    initial.specialActions,
  );
  return {
    async start() {
      // Rendering and event binding are synchronous today. Keeping startup behind
      // this method gives future panels a consistent lifecycle hook.
    },
  };
}

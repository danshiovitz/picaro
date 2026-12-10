I read:

- client/src/main.ts — ~3,000 lines, currently owns bootstrap, API access, application state, rendering, event wiring, map geometry/rendering, activity orchestration, character UI, encyclopedia UI, logs, travel, encounters, and synchronization.
- client/src/activity-ui.ts — already extracted, but it duplicates effect-label knowledge from main.ts.
- client/src/store.ts — small and useful, but currently mixes cache construction, indexes, mutation, and derived lookups.
- entity.ts, types.ts, and the rest of client/src/.

Main structural problem

main.ts is effectively all of these at once:

1.  Application bootstrap
2.  API client
3.  Server/cache synchronization
4.  Global application state
5.  Activity state machine
6.  Travel state machine
7.  Map renderer
8.  Map interaction controller
9.  Tableau renderer
10. Character renderer
11. Encyclopedia renderer
12. Log renderer
13. Popup/tooltip renderer
14. Effect formatting library
15. DOM event registration

Most functions are closures over the entire application state, which makes unrelated changes coupled. For example, adding an effect currently potentially requires changes to:

- effectLabel in main.ts
- formatEffects in main.ts
- canAffordEffects in main.ts
- renderEffectText in activity-ui.ts
- labelForType in both files
- possibly server/common types and behavior

The proposed layout should make main.ts a composition root rather than a feature implementation.

────────────────────────────────────────────────────────────────────────────────

Proposed directory layout

```text
  client/src/
    main.ts

    app/
      app.ts
      app-state.ts
      app-events.ts
      panel-manager.ts
      bootstrap.ts

    api/
      api-client.ts
      game-api.ts
      activity-api.ts
      logs-api.ts

    cache/
      game-store.ts
      store-indexes.ts
      store-sync.ts
      store-types.ts

    activity/
      activity-controller.ts
      activity-state.ts
      activity-actions.ts
      activity-result.ts
      activity-renderer.ts
      activity-types.ts

      encounters/
        encounter-controller.ts
        encounter-renderer.ts
        encounter-actions.ts

      selection/
        selection-controller.ts
        selection-renderer.ts
        selection-validation.ts

      travel/
        travel-controller.ts
        travel-state.ts
        travel-path.ts
        travel-renderer.ts

      special-actions/
        special-action-controller.ts
        special-action-renderer.ts

    map/
      map-panel.ts
      map-renderer.ts
      map-geometry.ts
      map-interactions.ts
      map-state.ts
      map-tooltip.ts
      map-types.ts

    panels/
      character/
        character-panel.ts
        character-renderer.ts
        character-state.ts
        character-summary.ts
        character-fields.ts

      logs/
        logs-panel.ts
        logs-renderer.ts
        logs-query.ts
        logs-types.ts

      encyclopedia/
        encyclopedia-panel.ts
        encyclopedia-renderer.ts
        encyclopedia-navigation.ts
        encyclopedia-sections.ts

      tableau/
        tableau-panel.ts
        tableau-renderer.ts

    ui/
      layout.ts
      tabs.ts
      entity-popup.ts
      html.ts
      formatting.ts
      controls.ts

    rules/
      effect-registry.ts
      effect-formatting.ts
      effect-affordability.ts
      effect-types.ts

    data/
      entity.ts
      schemas.ts
      types.ts
```

The exact number of files can be adjusted, but the important boundary is that each feature owns its rendering, state, and event handling instead of placing all of them in main.ts.

────────────────────────────────────────────────────────────────────────────────

1.  main.ts should become very small

Proposed responsibility:

```ts
import { createApiClient } from "./api/api-client";
import { createGameStore } from "./cache/game-store";
import { createApp } from "./app/app";

const api = createApiClient();
const app = createApp({ api });

void app.start();
```

It should not know about:

- encounter buttons
- SVG geometry
- effect types
- logs query parameters
- encyclopedia sections
- travel route construction
- entity rendering

A rough app.ts would coordinate startup:

```ts
  export async function createApp({ api }: AppDependencies) {
    const initialData = await loadInitialData(api);
    const store = new GameStore(initialData.game);

    const state = createAppState(initialData);
    const events = createAppEvents();

    const panels = createPanelManager(...);
    const map = createMapPanel(...);
    const activity = createActivityController(...);

    mountLayout(...);
    wireCrossFeatureEvents(...);

    return {
      async start() {
        await panels.start();
        await map.start();
        await activity.start();
      },
    };
  }
```

────────────────────────────────────────────────────────────────────────────────

2.  Put API concerns behind a typed API client

Currently apiJson, player URL handling, retry behavior, and endpoint paths live in main.ts.

Proposed files

### api/api-client.ts

Owns:

- API base URL
- player query parameter
- retries
- JSON/error handling

```ts
export interface ApiClient {
  get<T>(path: string, options?: RequestOptions): Promise<T>;
  post<T>(path: string, body?: unknown): Promise<T>;
}
```

### api/game-api.ts

Owns:

```ts
export interface GameApi {
  getGame(): Promise<GameData>;
  getPlayer(id: string): Promise<PlayerEntity>;
  getTableau(): Promise<TableauData>;
  getSpecialActions(id: string): Promise<AvailableSpecialAction[]>;
  getEntity(id: string): Promise<Entity>;
}
```

### api/activity-api.ts

Owns:

```ts
  runEncounter(id: string): Promise<ActivityNextActive>;
  continueEncounter(id: string): Promise<ActivityNextActive>;
  finishEncounter(id: string, conceding: boolean): Promise<ActivityNextActive | null>;
  travel(route: string[]): Promise<ActivityNextActive | null>;
  camp(): Promise<ActivityNextActive | null>;
  scout(): Promise<ActivityNextActive | null>;
  makeSelection(...): Promise<ActivityNextActive | null>;
  performSpecialAction(...): Promise<ActivityNextActive | null>;
  ackNotification(...): Promise<ActivityNextActive | null>;
```

This removes endpoint strings and request details from feature UI code.

────────────────────────────────────────────────────────────────────────────────

3.  Split GameStore into cache, indexes, and synchronization

store.ts is already comparatively clean, but it should become the central cache API rather than something main.ts partially mutates directly.

Currently main.ts directly replaces:

```ts
  store.entities = nextEntities;
  store.regions = ...
  store.hexTokens = ...
  store.playerIds = ...
```

That bypasses the store’s own invariants.

Proposed cache/game-store.ts

```ts
export class GameStore {
  private gameData: GameData;
  private entitiesById = new Map<string, Entity>();
  private hexesByName = new Map<string, Hex>();
  private regionsById = new Map<string, Region>();
  private clocksById = new Map<string, Clock>();
  private tokenIdsByHex = new Map<string, string[]>();

  replaceGame(data: GameData): void;
  updatePlayer(player: PlayerEntity): void;
  getEntity<T extends Entity>(id: string): T | undefined;
  getHex(name: string): Hex | undefined;
  getRegion(id: string): Region | undefined;
  getClock(id: string): Clock | undefined;
  getTokensAtHex(name: string): Token[];
  getFullHex(name: string): FullHex | undefined;
}
```

The store should expose operations such as:

```ts
store.replaceGame(updatedGame);
store.updateEntity(updatedEntity);
store.updatePlayer(player);
```

rather than public mutable maps.

cache/store-sync.ts

Owns the refresh policy:

```ts
export class StoreSynchronizer {
  async refreshAfterActivity(
    previous: ClientSnapshot,
    dirtyEntityIds: string[],
  ): Promise<RefreshResult>;
}
```

This is where the current refreshActivityState belongs.

The synchronizer can initially retain the full /api/game refresh behavior, but the rest of the application no longer needs to know whether refreshes are full or incremental.

────────────────────────────────────────────────────────────────────────────────

4.  Centralize effects in one registry

This is the most important change for the “new effect type” concern.

main.ts and activity-ui.ts currently each have separate type switches. Replace them with a registry-driven design.

rules/effect-registry.ts

Each effect type should have one definition:

```ts
export interface EffectDefinition<E extends Effect = Effect> {
  label: string;

  formatCost?: (
    effect: E,
    context: EffectFormatContext,
  ) => string | Promise<string>;

  formatResult?: (
    effect: E,
    context: EffectFormatContext,
  ) => string | Promise<string>;

  canAfford?: (effect: E, context: AffordabilityContext) => boolean;

  isFreeform?: boolean;
}
```

Example:

```ts
export const EFFECT_DEFINITIONS: Partial<Record<EffectType, EffectDefinition>> =
  {
    [EffectType.Gold]: {
      label: "Gold",
      formatResult: signedAnnotatedValue,
      canAfford: ({ effect, player }) => player.gold + effect.amount >= 0,
    },

    [EffectType.Resource]: {
      label: "Resource",
      formatResult: ({ effect }) =>
        `${effect.resourceType} ${formatSigned(effect.amount)}`,
      canAfford: ({ effect, player }) =>
        (player.resources[effect.resourceType] ?? 0) + effect.amount >= 0,
    },

    [EffectType.RemoveItems]: {
      label: "Items",
      formatCost: ({ effect }) =>
        `Remove items (${effect.itemIds.join(", ") || "none"})`,
      formatResult: resolveRemovedItemNames,
      canAfford: hasItems,
    },

    [EffectType.ControlledTeleport]: {
      label: "Teleport",
      formatCost: ({ effect }) => `Teleport (radius ${effect.radius})`,
      isFreeform: true,
    },
  };
```

Then expose stable functions:

```ts
export function formatEffectCost(effect: Effect, context: EffectFormatContext) {
  return (
    definitionFor(effect).formatCost?.(effect, context) ??
    defaultEffectCost(effect)
  );
}

export function formatEffectResult(
  effect: Effect,
  context: EffectFormatContext,
) {
  return (
    definitionFor(effect).formatResult?.(effect, context) ??
    defaultEffectResult(effect)
  );
}

export function canAffordEffect(effect: Effect, context: AffordabilityContext) {
  return definitionFor(effect).canAfford?.(effect, context) ?? true;
}
```

Benefits

A new effect type generally requires:

1.  Add the effect to the common type definition.
2.  Add one definition to effect-registry.ts.
3.  Add execution behavior on the server.

Client formatting, cost display, and affordability logic remain physically adjacent.

activity-ui.ts can then become either:

```ts
export { renderActivityLines } from "./activity/activity-renderer";
```

or be replaced entirely by rules/effect-formatting.ts plus activity-specific rendering.

────────────────────────────────────────────────────────────────────────────────

5.  Introduce an application state object

Currently state is distributed across closure variables in render():

- busy
- activeEncounterId
- activeSelection
- ongoingTravel
- route
- activityBlocksControls
- activePanelTab
- zoom
- encyclopedia selection
- collapsed sections
- popup state
- specialActions
- tableauData

Move these into explicitly owned state objects.

app/app-state.ts

```ts
export interface AppState {
  player: PlayerEntity;
  tableau: TableauData;
  specialActions: AvailableSpecialAction[];

  panel: {
    activeTab: PanelTab;
  };

  activity: ActivityState;
  map: MapState;
  encyclopedia: EncyclopediaState;
  character: CharacterState;
  popup: PopupState;
}
```

Feature-specific portions should be owned by their controllers, but a shared state model makes transitions explicit.

For example:

```ts
export interface ActivityState {
  status: "idle" | "busy" | "waiting";
  active: ActivityNextActive | null;
  blocksControls: boolean;
  activeEncounterId: string | null;
}
```

This is preferable to having setPlay, clearPlay, showNextActivity, and executeActivity all mutate several unrelated closure variables.

────────────────────────────────────────────────────────────────────────────────

6.  Make activity a state machine

The current activity logic is the most important behavioral area. It handles:

- actions
- encounter progression
- selections
- notifications
- dirty entity refresh
- follow-up activities
- multi-turn travel
- errors
- UI blocking

That should be a dedicated controller.

activity/activity-controller.ts

```ts
export interface ActivityController {
  start(): void;

  runAction(
    request: () => Promise<ActivityNextActive | null>,
    options?: ActivityRequestOptions,
  ): Promise<void>;

  show(result: ActivityNextActive | null): void;
  clear(): void;
}
```

Internally it should:

1.  Set activity status to busy.
2.  Execute the API request.
3.  Extract dirty entity IDs.
4.  Ask StoreSynchronizer to refresh.
5.  Update activity state.
6.  Continue or interrupt travel if appropriate.
7.  Render the next activity.
8.  Recover from errors.

The current executeActivity, showNextActivity, refreshActivityState, and much of setPlay belong here.

activity/activity-result.ts

Centralize discrimination of ActivityNextActive:

```ts
export function dirtyEntityIdsForResult(
  result: ActivityNextActive | null,
): string[] {
  if (!result) return [];

  switch (result.type) {
    case "encounter":
      return result.encounter.dirtyEntityIds ?? [];
    case "selection":
      return result.selection.dirtyEntityIds ?? [];
    case "notification":
      return result.notification.dirtyEntityIds ?? [];
  }
}
```

This is a good place for the unavoidable single switch over the activity union.

────────────────────────────────────────────────────────────────────────────────

7.  Keep travel as a separate sub-controller

Travel is currently embedded in the general activity closure. It deserves its own state and controller because it has distinct rules:

- user-selected route
- route truncation to speed
- repeated server requests
- pending destination action
- interruption by encounters, selections, and notifications
- resume after the interaction completes

activity/travel/travel-state.ts

```ts
export interface TravelState {
  mode: "inactive" | "selecting" | "submitting" | "interrupted";
  route: string[] | null;
  ongoing: OngoingTravel | null;
}
```

activity/travel/travel-controller.ts

```ts
export interface TravelController {
  enterSelectionMode(): void;
  selectHex(hexName: string): void;
  cancel(): void;
  submit(): Promise<void>;

  pauseForActivity(): void;
  resumeAfterActivity(): boolean;
}
```

The key behavior should be explicit:

```ts
  resumeAfterActivity(): ResumeDecision
```

For example:

```ts
type ResumeDecision =
  | { type: "nothing-to-resume" }
  | { type: "continue-travel"; route: string[] }
  | { type: "show-destination-action"; actionId: string; entityId?: string }
  | { type: "discard"; reason: string };
```

That makes the multi-turn behavior easier to test than the current maybeContinueOngoingTravel()
closure.

travel-path.ts should contain only path logic:

- adjacency
- shortest path
- route extension
- route truncation

No DOM or activity API code.

────────────────────────────────────────────────────────────────────────────────

8.  Split the map into rendering, geometry, and interaction

The map portion of main.ts contains several unrelated layers.

map/map-geometry.ts

Pure functions:

```ts
hexCenter(hex, dimensions);
hexCorner(center, corner);
hexCorners(center, dimensions);
regionBorderSegment(a, b);
isAdjacent(a, b);
shortestPath(store, from, to);
```

This file should be easy to unit test without a browser.

map/map-renderer.ts

Only creates SVG:

```ts
renderMap(container, {
  store,
  tableau,
  specialActions,
  route,
  selection,
  showRegionBorders,
  zoom,
});
```

It should not decide what an action means. It should emit semantic events through callbacks:

```ts
interface MapRendererOptions {
  onHexClick(hexName: string): void;
  onHexHover(hexName: string, anchor: DOMRect): void;
}
```

map/map-panel.ts

Owns:

- zoom
- fit
- snap
- scroll/centering
- map toolbar
- rendering lifecycle

map/map-tooltip.ts

Owns the current showTip() implementation, including:

- terrain/region details
- claims
- entities
- encounter links
- special action links
- “Move here”

The tooltip should communicate via callbacks rather than directly changing encyclopedia/activity state.

For example:

```ts
onOpenEncounter(encounterId);
onOpenEntity(entityId);
onStartTravel(hexName);
onPerformSpecialAction(actionId, target);
onSnapToHex(hexName);
```

────────────────────────────────────────────────────────────────────────────────

9.  Create feature-owned panel modules

The existing UI already has a natural panel structure. The code should follow it.

Character panel

panels/character/character-panel.ts owns:

- character summary rendering
- resources
- inventory
- conditions
- skills
- extra fields
- collapsed sections
- hide-zero toggles
- item/condition clicks

The current functions that belong here include:

- renderResources
- renderInventory
- renderConditions
- renderSkills
- renderExtraFields
- renderSummarySection
- renderPlayerSummaryHtml
- bindPlayerSummaryControls
- renderPlayerSummary

The character panel should accept dependencies:

```ts
  interface CharacterPanelDependencies {
    store: GameStore;
    getPlayer(): PlayerEntity;
    getSpecialActions(): AvailableSpecialAction[];
    onOpenEntity(entity: Item | Condition): void;
    onPerformSpecialAction(...): void;
    onSnapToHex(hexName: string): void;
  }
```

It should not know how the map is implemented.

Activity panel

Owns:

- action buttons
- activity cards
- selection UI
- encounter UI
- special action prompts
- notifications
- activity errors

The controller can delegate rendering to:

```text
  activity-renderer.ts
  encounters/encounter-renderer.ts
  selection/selection-renderer.ts
  special-actions/special-action-renderer.ts
```

Logs panel

Owns:

- query form
- query serialization
- loading recent logs
- pagination
- log line rendering

logQuery() and renderLogLines() belong here.

It should emit:

```ts
onOpenSourceEntity(entityId);
```

rather than directly manipulating encyclopedia state.

Encyclopedia panel

Owns:

- index/list view
- entity detail view
- clock detail view
- collapsible sections
- navigation selection
- entity-specific detail renderers

The large renderEncyclopediaPanel() should be split into:

```text
  encyclopedia-sections.ts
    renderPlayersSection
    renderCitiesSection
    renderArtifactsSection
    renderFactionsSection
    renderOtherEntitiesSection
    renderRegionsSection
    renderClocksSection

  encyclopedia-renderer.ts
    renderIndex
    renderEntityDetail
    renderClockDetail
    renderFactionDetail
    renderRegionDetail
    renderTokenDetail
    renderItemDetail
    renderPlayerDetail
```

A registry could also work for entity detail rendering:

```ts
const ENTITY_DETAIL_RENDERERS = {
  player: renderPlayerDetail,
  region: renderRegionDetail,
  item: renderItemDetail,
  faction: renderFactionDetail,
};
```

Token inheritance can be handled by a predicate fallback.

────────────────────────────────────────────────────────────────────────────────

10. Treat cross-feature interactions as events

The current implementation relies on closures and document-level click handlers. That creates implicit dependencies.

Introduce a small typed event layer.

app/app-events.ts

```ts
type AppEvent =
  | { type: "hex-selected"; hexName: string }
  | { type: "snap-to-hex"; hexName: string }
  | { type: "open-entity"; entityId: string }
  | { type: "open-clock"; clockId: string }
  | { type: "open-encounter"; encounterId: string }
  | { type: "start-travel"; destination: string }
  | { type: "perform-special-action"; actionId: string; target?: ActionTarget }
  | { type: "activity-started" }
  | { type: "activity-finished" };
```

Feature modules publish events:

```ts
events.emit({
  type: "snap-to-hex",
  hexName,
});
```

The app composition layer wires them:

```ts
events.on("snap-to-hex", ({ hexName }) => map.snapToHex(hexName));

events.on("open-entity", ({ entityId }) => {
  encyclopedia.openEntity(entityId);
  panels.activate("encyclopedia");
});

events.on("open-encounter", ({ encounterId }) => {
  activity.openEncounterPreview(encounterId);
  panels.activate("activity");
});
```

This directly addresses interactions such as:

- map hex → activity encounter
- encyclopedia hex link → map snap
- log source → encyclopedia entity
- character inventory → entity popup
- activity result → cache refresh → all panels rerender

The event layer should stay small and typed. It should not become a general-purpose opaque event bus.

────────────────────────────────────────────────────────────────────────────────

11. Separate HTML layout from feature rendering

The giant app.innerHTML = ... should move to ui/layout.ts.

```ts
export function renderApplicationShell(
  root: HTMLElement,
  options: LayoutOptions,
) {
  root.innerHTML = `
      <div class="layout">
        ${renderMapShell()}
        ${renderRightPanelShell(options.tabs)}
        ${renderRecentLogsShell()}
      </div>
      ${renderGlobalOverlays()}
    `;
}
```

The shell should contain structural elements only:

- map container
- tableau container
- tab buttons
- panel containers
- logs containers
- tooltip/popup containers

Feature modules fill those containers later.

This makes adding a future tab a small change:

1.  Add a tab definition.
2.  Add a panel module.
3.  Register it with the panel manager.

Rather than editing one enormous HTML string in main.ts.

────────────────────────────────────────────────────────────────────────────────

12. Panel tabs should be data-driven

Instead of hard-coding four separate buttons and panel sections in the layout, use a tab definition:

```ts
export interface PanelDefinition {
  id: PanelTab;
  label: string;
  mount(root: HTMLElement): PanelController;
}
```

```ts
const panels = [
  { id: "character", label: "Character", mount: mountCharacterPanel },
  { id: "activity", label: "Activity", mount: mountActivityPanel },
  { id: "logs", label: "Logs", mount: mountLogsPanel },
  { id: "encyclopedia", label: "Encyclopedia", mount: mountEncyclopediaPanel },
];
```

Adding a future tab would then be localized to its panel module and registration list.

────────────────────────────────────────────────────────────────────────────────

Suggested ownership after refactoring

┌─────────────────────────────────────────┬─────────────────────────────────┐
│ Concern │ New owner │
├─────────────────────────────────────────┼─────────────────────────────────┤
│ Fetching/retries/player query parameter │ api/api-client.ts │
├─────────────────────────────────────────┼─────────────────────────────────┤
│ Endpoint paths and request payloads │ api/_-api.ts │
├─────────────────────────────────────────┼─────────────────────────────────┤
│ Cached entities and indexes │ cache/game-store.ts │
├─────────────────────────────────────────┼─────────────────────────────────┤
│ Refreshing dirty state │ cache/store-sync.ts │
├─────────────────────────────────────────┼─────────────────────────────────┤
│ Application-wide state │ app/app-state.ts │
├─────────────────────────────────────────┼─────────────────────────────────┤
│ Tab selection │ app/panel-manager.ts │
├─────────────────────────────────────────┼─────────────────────────────────┤
│ Cross-feature communication │ app/app-events.ts │
├─────────────────────────────────────────┼─────────────────────────────────┤
│ Effect labels/formatting/affordability │ rules/effect-registry.ts │
├─────────────────────────────────────────┼─────────────────────────────────┤
│ Activity sequencing │ activity/activity-controller.ts │
├─────────────────────────────────────────┼─────────────────────────────────┤
│ Activity union handling │ activity/activity-result.ts │
├─────────────────────────────────────────┼─────────────────────────────────┤
│ Encounter flow │ activity/encounters/_ │
├─────────────────────────────────────────┼─────────────────────────────────┤
│ Selection flow │ activity/selection/* │
├─────────────────────────────────────────┼─────────────────────────────────┤
│ Travel flow │ activity/travel/* │
├─────────────────────────────────────────┼─────────────────────────────────┤
│ Map geometry │ map/map-geometry.ts │
├─────────────────────────────────────────┼─────────────────────────────────┤
│ SVG generation │ map/map-renderer.ts │
├─────────────────────────────────────────┼─────────────────────────────────┤
│ Map interactions │ map/map-interactions.ts │
├─────────────────────────────────────────┼─────────────────────────────────┤
│ Character UI │ panels/character/* │
├─────────────────────────────────────────┼─────────────────────────────────┤
│ Logs UI │ panels/logs/* │
├─────────────────────────────────────────┼─────────────────────────────────┤
│ Encyclopedia UI │ panels/encyclopedia/* │
├─────────────────────────────────────────┼─────────────────────────────────┤
│ Application shell │ ui/layout.ts │
└─────────────────────────────────────────┴─────────────────────────────────┘

────────────────────────────────────────────────────────────────────────────────

Recommended migration order

This can be done incrementally without rewriting the application.

Phase 1: Extract pure utilities

Create:

- ui/html.ts — esc
- ui/formatting.ts — annotated values, signed numbers, capitalization
- rules/effect-registry.ts
- map/map-geometry.ts
- activity/activity-result.ts

Update main.ts to use those modules, but keep behavior unchanged.

Phase 2: Extract the API and cache

Move:

- apiJson
- URL/player handling
- endpoint strings
- syncGameEntities
- refreshActivityState

into api/* and cache/*.

Make GameStore own replacement and update operations so main.ts no longer mutates its maps
directly.

Phase 3: Extract the panels

In this order:

1.  Logs
2.  Character
3.  Encyclopedia
4.  Tableau
5.  Activity

Logs and character have relatively clear boundaries. Activity should be extracted after the shared activity controller exists.

Phase 4: Extract map rendering and interactions

Move geometry first, then SVG generation, then tooltip behavior, then map interaction state.

Phase 5: Extract travel and activity orchestration

Create the explicit activity/travel state machines and replace the closure-based flow.

Phase 6: Reduce main.ts to composition

At the end, main.ts should mostly:

- create API
- load initial data
- create store
- mount layout
- create controllers
- connect events
- start the app

────────────────────────────────────────────────────────────────────────────────

Important design constraint

I would avoid making every UI element a framework-style component or introducing a large abstraction layer prematurely. The current code uses straightforward HTML strings and DOM events effectively in places. The main improvement should be ownership and dependency boundaries, not replacing the rendering technique.

The target architecture should preserve:

- simple HTML string rendering where appropriate
- direct DOM event binding inside feature modules
- a shared store
- explicit callbacks/events between features
- pure functions for geometry and formatting

while eliminating:

- one giant closure
- duplicated effect switches
- direct mutation of store internals
- document-level handlers that know about multiple features
- feature rendering mixed with server synchronization

The highest-value first extraction is the effect registry, followed by the API/cache boundary and activity controller. Those three changes address the stated priorities most directly.

Agreed on both points.

Revised high-level layout

The map area should be treated as one feature containing two vertically related pieces:

```text
  Map area
  ├── map controls
  ├── hexmap
  └── tableau
```

The tabbed side area remains separate:

```text
  Right-side tabbed panel
  ├── Character
  ├── Activity
  ├── Logs
  └── Encyclopedia
```

So I would change the earlier layout to:

```text
  client/src/
    main.ts

    app/
      app.ts
      app-state.ts
      app-events.ts
      panel-manager.ts
      bootstrap.ts

    api/
      api-client.ts
      game-api.ts
      activity-api.ts
      logs-api.ts

    cache/
      game-store.ts
      store-sync.ts

    map-panel/
      map-panel.ts
      map-state.ts
      map-renderer.ts
      map-interactions.ts
      map-tooltip.ts
      map-types.ts
      tableau-renderer.ts
      tableau-interactions.ts

    activity/
      activity-controller.ts
      activity-state.ts
      activity-result.ts
      activity-renderer.ts

      encounters/
        encounter-controller.ts
        encounter-renderer.ts

      selection/
        selection-controller.ts
        selection-renderer.ts
        selection-validation.ts

      travel/
        travel-controller.ts
        travel-state.ts
        travel-renderer.ts

      special-actions/
        special-action-controller.ts
        special-action-renderer.ts

    panels/
      character/
        character-panel.ts
        character-renderer.ts
        character-summary.ts

      logs/
        logs-panel.ts
        logs-renderer.ts
        logs-query.ts

      encyclopedia/
        encyclopedia-panel.ts
        encyclopedia-renderer.ts
        encyclopedia-sections.ts
        encyclopedia-navigation.ts

    rules/
      effect-registry.ts
      effect-formatting.ts
      effect-affordability.ts

    ui/
      layout.ts
      tabs.ts
      entity-popup.ts
      formatting.ts
      html.ts
```

tableau should not be under panels/; it should be owned by map-panel/, since its lifecycle and
interactions are coupled to the map area and it sits in the same visual panel.

────────────────────────────────────────────────────────────────────────────────

Move non-UI hex logic into common/src

The existing common/src/hexmap.ts is already a natural home for most of the geometry and
pathfinding currently embedded in main.ts.

It already contains:

- hexDistance
- hexDirs
- axial-to-pixel conversion
- hex center/corner calculations
- polygon point generation
- shared-edge calculation
- neighbor lookup
- shortest-path calculation

That means the client should not create a duplicate map/map-geometry.ts for these functions.

Candidates to use directly from common/src/hexmap.ts

The following current main.ts logic can likely be replaced with existing common functions:

```ts
  function hexCenter(...)
  function hexCorner(...)
  function hexCorners(...)
  function isAdjacent(...)
  function shortestPath(...)
  function regionBorderSegment(...)
```

Specifically:

```ts
import {
  hexCenter,
  hexCorners,
  hexDistance,
  hexDirs,
  sharedHexEdge,
  shortestHexPath,
} from "@common/hexmap.js";
```

The client can continue applying its own visual origin and map size:

```ts
const center = hexCenter(hex, size, { x: 70, y: 60 });
```

The region border code can use:

```ts
const segment = sharedHexEdge(hex, neighbor, size, origin);
```

and the client only needs to decide:

- which neighboring hexes to compare
- whether they belong to different regions
- how to render the resulting SVG line

Pathfinding adaptation

The current client pathfinding uses hex names:

```ts
  shortestPath(fromName, toName): string[]
```

The common implementation uses indexes:

```ts
  shortestHexPath(
    hexes,
    indexByCoord,
    startIndex,
    endIndex,
  ): number[]
```

Rather than duplicating BFS in the client, add a small client-specific adapter, perhaps in:

```text
  client/src/map-panel/map-paths.ts
```

```ts
export function shortestPathByName(
  hexes: Hex[],
  fromName: string,
  toName: string,
): string[] {
  const indexByCoord = new Map(
    hexes.map((hex, index) => [`${hex.q},${hex.r}`, index]),
  );

  const startIndex = hexes.findIndex((hex) => hex.name === fromName);
  const endIndex = hexes.findIndex((hex) => hex.name === toName);

  if (startIndex < 0 || endIndex < 0) return [fromName];

  return shortestHexPath(hexes, indexByCoord, startIndex, endIndex).map(
    (index) => hexes[index].name,
  );
}
```

This keeps the domain algorithm common while keeping name-based application behavior in the
client.

────────────────────────────────────────────────────────────────────────────────

Possible additions to common/src/hexmap.ts

The following would also be reasonable additions to common if they are useful on both server and
client.

Coordinate indexing

The client currently repeatedly creates:

```ts
new Map(hexes.map((hex, index) => [`${hex.q},${hex.r}`, index]));
```

A reusable helper could be:

```ts
export function hexIndexByCoord<T extends HexLike>(hexes: T[]) {
  return new Map(hexes.map((hex, index) => [`${hex.q},${hex.r}`, index]));
}
```

Then:

```ts
const indexByCoord = hexIndexByCoord(store.data.hexes);
```

Neighbor lookup by coordinate

If callers commonly want actual neighboring hexes rather than indexes:

```ts
export function hexNeighbors<T extends HexLike>(hexes: T[], hex: T): T[] {
  const byCoord = new Map(hexes.map((item) => [`${item.q},${item.r}`, item]));
  return hexDirs()
    .map(([dq, dr]) => byCoord.get(`${hex.q + dq},${hex.r + dr}`))
    .filter((item): item is T => Boolean(item));
}
```

This may be useful for route selection and map rendering.

Route extension

The client’s route selection has application-specific semantics:

- truncate if the clicked hex is already in the route
- append if adjacent
- otherwise append a shortest path

The shortest-path portion belongs in common, but the route-editing behavior probably remains
client-side because it represents UI intent.

────────────────────────────────────────────────────────────────────────────────

Keep SVG-specific code in the client

Not everything related to maps belongs in common.

These should remain in client/src/map-panel/:

- creating SVG elements
- terrain image patterns
- token image placement
- claim icon placement
- zoom-dependent labels
- route overlay rendering
- region-border SVG line creation
- click and hover handlers
- tooltip positioning
- map scrolling and centering

A useful distinction is:

```text
  common/src/hexmap.ts
    Coordinate geometry
    Grid relationships
    Pathfinding
    Pure data transformations

  client/src/map-panel/
    SVG
    DOM
    Zoom
    Scrolling
    Visual overlays
    User interaction
```

For example, regionBorderSegment() is pure geometry and belongs in common. But “show borders
only when zoom >= 0.45” belongs in the client.

────────────────────────────────────────────────────────────────────────────────

Revised map-panel ownership

map-panel.ts

Coordinates the whole upper-left panel:

- toolbar
- map renderer
- tableau renderer
- zoom state
- snap/fit controls
- shared disabled/busy state
- map/tableau cross-interactions

```ts
export interface MapPanel {
  mount(root: HTMLElement): void;
  render(): void;
  snapToHex(hexName: string): void;
  snapToPlayer(): void;
  enterTravelMode(): void;
  setBusy(busy: boolean): void;
}
```

map-renderer.ts

Only renders the current map state:

```ts
renderMap({
  root,
  hexes,
  tokens,
  terrain,
  claims,
  encounters,
  specialActions,
  route,
  selection,
  zoom,
  showRegionBorders,
});
```

It should use common geometry functions but not own application state.

map-interactions.ts

Owns:

- clicking a hex
- selecting a hex for a Selection
- extending a travel route
- opening a tooltip
- mouse wheel zoom
- hover behavior

map-tooltip.ts

Owns the current showTip() functionality and emits semantic callbacks:

```ts
interface MapTooltipCallbacks {
  onSnapToHex(hexName: string): void;
  onMoveToHex(hexName: string): void;
  onOpenEncounter(encounterId: string): void;
  onOpenEntity(entityId: string): void;
  onSpecialAction(actionId: string, target: ActionTarget): void;
}
```

tableau-renderer.ts

Owns:

- rendering encounter cards below the map
- active encounter highlighting
- encounter card display formatting

tableau-interactions.ts

Owns:

- clicking a tableau card
- checking disabled/busy state
- opening encounter previews

The tableau renderer and interaction handler can receive encounter data from the activity
controller without knowing how the right-side Activity tab is implemented.

────────────────────────────────────────────────────────────────────────────────

Revised cross-feature flow

With the map/tableau distinction, the interaction flow would look like this:

```text
  Map hex clicked
    ├── Selection active
    │     └── update selection
    ├── Travel mode active
    │     └── update travel route
    └── Normal mode
          └── show map tooltip

  Map tooltip encounter clicked
    └── emit open-encounter
          └── Activity controller opens encounter preview
                └── Activity tab becomes active

  Tableau encounter clicked
    └── same open-encounter event
          └── Activity controller opens encounter preview

  Encyclopedia hex link clicked
    └── emit snap-to-hex
          └── Map panel centers the map

  Log source clicked
    └── emit open-entity
          └── Encyclopedia tab becomes active

  Activity result received
    ├── refresh cache
    ├── update player/tableau/special actions
    ├── rerender map panel
    ├── rerender character panel
    ├── rerender encyclopedia if needed
    └── resume or interrupt travel
```

The map and tableau can share events without being treated as a tabbed panel.

────────────────────────────────────────────────────────────────────────────────

Revised common/client boundary

Move to common/src

Good candidates:

- hex distance
- hex directions
- axial coordinate conversion
- hex centers/corners
- shared edge calculation
- polygon point generation
- neighbor lookup
- shortest path
- coordinate indexing helpers
- route/path algorithms that are not UI-specific

Potentially also:

- generic effect formatting data, if the server needs the same semantic labels
- effect classification helpers, if they are domain rules rather than presentation rules

Keep in client/src

- HTML escaping
- annotated-value HTML rendering
- effect result HTML
- map SVG rendering
- terrain/token/claim visuals
- tooltip content and positioning
- zoom thresholds
- map scrolling
- tab management
- panel state
- activity cards
- encyclopedia navigation
- log query form
- UI-specific affordability display

The effect registry needs a little care here. A pure domain registry such as:

```ts
common / src / effects / effect - definitions.ts;
```

could define:

- effect categories
- whether an effect has an amount
- whether it is resource-like
- whether it is freeform
- generic domain affordability rules, if shared

But HTML formatting and entity-name resolution should remain client-side:

```text
  common/src/effects/
    effect-definitions.ts
    effect-kinds.ts

  client/src/rules/
    effect-registry.ts
    effect-formatting.ts
    effect-affordability.ts
```

For the first refactor, I would keep the registry client-side unless the server also needs the
same metadata. The hex geometry is clearly shared and should move sooner.

────────────────────────────────────────────────────────────────────────────────

Updated migration priority

I would adjust the earlier migration sequence to:

Phase 1: Reuse and extend common hex utilities

- Replace duplicated main.ts geometry with imports from common/src/hexmap.ts.
- Add any missing pure helpers there.
- Add a small client adapter only where the client uses names instead of indexes.

Phase 2: Extract the map panel as a combined map/tableau feature

- Move layout and controls.
- Move SVG rendering.
- Move tooltip behavior.
- Move tableau rendering and interaction.
- Preserve map/tableau as one feature boundary.

Phase 3: Extract API and cache synchronization

- api-client.ts
- typed endpoint modules
- GameStore.replaceGame()
- StoreSynchronizer

Phase 4: Extract activity and travel

- activity state machine
- encounter/selection renderers
- travel controller

Phase 5: Extract the tabbed panels

- character
- logs
- encyclopedia

Phase 6: Add event-based cross-feature wiring

This can happen earlier if useful, but it is most valuable once the feature boundaries exist.

The revised target is therefore not “map panel plus tableau panel.” It is:

```text
  MapPanel
    ├── Map
    └── Tableau

  TabbedPanel
    ├── CharacterPanel
    ├── ActivityPanel
    ├── LogsPanel
    └── EncyclopediaPanel
```

with shared pure hex algorithms living in common/src/hexmap.ts.

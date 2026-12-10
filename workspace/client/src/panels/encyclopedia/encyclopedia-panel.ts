import { getField } from "../../entity";
import { SCHEMAS, schemaExtends } from "../../schemas";
import type {
  Condition,
  Entity,
  Faction,
  Item,
  PlayerEntity,
  Region,
  Token,
} from "../../types";
import type { GameStore } from "../../cache/game-store";
import type { EncyclopediaSection } from "./encyclopedia-controller";
import { buildEncyclopediaIndex } from "./encyclopedia-data";
import {
  renderCollapsibleSection,
  renderNameList,
} from "./encyclopedia-renderers";

export interface EncyclopediaPanelOptions {
  root: HTMLElement;
  store: GameStore;
  state: {
    selectedEntityId: string | null;
    selectedClockId: string | null;
    collapsed: Record<EncyclopediaSection, boolean>;
  };
  esc(value: unknown): string;
  displayName(entity: Entity): string;
  renderClock(clock: { currentValue: number; maxValue: number }): string;
  renderHexLink(name: string): string;
  renderItemDetails(entity: Item | Condition): string;
  renderNearbyActions(entityId: string, targetHex?: string): string;
  renderPlayerSummary(
    root: HTMLElement,
    player: PlayerEntity,
    rerender: () => void,
  ): void;
  getPlayer(id: string): Promise<PlayerEntity>;
  onSnapToHex(name: string): void;
}

export function createEncyclopediaPanel(options: EncyclopediaPanelOptions) {
  const { root, store, state, esc } = options;
  let renderRevision = 0;
  function section(key: EncyclopediaSection, title: string, body: string) {
    return renderCollapsibleSection(
      key,
      title,
      body,
      state.collapsed[key],
      esc,
    );
  }
  function render() {
    const revision = ++renderRevision;
    const index = buildEncyclopediaIndex(store, options.displayName);
    const clockList = index.clocks.length
      ? `<ul class="encyclopedia-list clock-list">${index.clocks.map((clock) => `<li><div class="clock-entry">${options.renderClock(clock)}<span><a href="#" class="encyclopedia-link" data-encyclopedia-clock-id="${esc(clock.id)}"><b>${esc(clock.name)}</b></a><br/>${esc(clock.currentValue)} / ${esc(clock.maxValue)}</span></div></li>`).join("")}</ul>`
      : `<p class="encyclopedia-empty">None</p>`;
    if (state.selectedClockId) {
      const clock = store.clocks.get(state.selectedClockId);
      if (!clock) {
        state.selectedClockId = null;
        return render();
      }
      const owner = store.entity(clock.owningEntityId);
      root.innerHTML = `<div class="encyclopedia-detail"><a href="#" data-encyclopedia-back>Back to index</a><hr class="encyclopedia-rule" /><h3>${esc(clock.name)}</h3><div class="clock-entry">${options.renderClock(clock)}<span>${esc(clock.currentValue)} / ${esc(clock.maxValue)}</span></div><p><b>Owner:</b> ${owner ? `<a href="#" class="encyclopedia-link" data-encyclopedia-entity-id="${esc(owner.id)}">${esc(owner.name)}</a>` : "Unknown"}</p></div>`;
    } else if (!state.selectedEntityId) {
      root.innerHTML = `<div class="encyclopedia-panel">${section("players", "Players", renderNameList(index.players, esc))}${section("cities", "Cities", renderNameList(index.cities, esc))}${section("artifacts", "Artifacts", renderNameList(index.artifacts, esc))}${section("factions", "Factions", renderNameList(index.factions, esc))}${section("otherEntities", "Other Entities", renderNameList(index.otherEntities, esc))}${section("clocks", "Clocks", clockList)}${section("regions", "Regions", renderNameList(index.regions, esc))}</div>`;
    } else {
      const entity =
        store.entity(state.selectedEntityId) ??
        store.regions.get(state.selectedEntityId);
      if (!entity) {
        state.selectedEntityId = null;
        return render();
      }
      const title = options.displayName(entity);
      let detail = "";
      if (entity.schemaId === "player")
        detail = `<div class="encyclopedia-player-summary"></div>`;
      else if (entity.schemaId === "region") {
        const region = entity as Region;
        const hexes = [...store.hexes.values()]
          .filter((hex) => hex.region_id === region.id)
          .sort((a, b) => a.name.localeCompare(b.name));
        detail = `<h3>${esc(title)}</h3><p><b>Base difficulty:</b> ${esc(region.base_difficulty)}</p><p><b>Hexes:</b> ${hexes.length ? hexes.map((hex) => options.renderHexLink(hex.name)).join(", ") : "None"}</p>`;
      } else if (entity.schemaId === "item") {
        const item = entity as Item;
        detail = `<h3>${esc(title)}</h3><p><b>Location:</b> ${options.renderHexLink((item as { location?: string }).location ?? "Unknown")}</p>${options.renderItemDetails(item)}`;
      } else if (schemaExtends(SCHEMAS, entity.schemaId, "token")) {
        const token = entity as Token;
        detail = `<h3>${esc(title)}</h3><p><b>Location:</b> ${options.renderHexLink(token.location)}</p><p><b>Special actions:</b></p>${options.renderNearbyActions(token.id, token.location)}`;
      } else if (entity.schemaId === "faction") {
        const faction = entity as Faction;
        const agents = [...store.entities.values()].filter(
          (e) =>
            e.schemaId === "factionAgent" &&
            getField(e, "factionId") === faction.id,
        ) as unknown as Faction[];
        const locations = [...store.entities.values()].filter(
          (e) =>
            e.schemaId === "factionLocation" &&
            getField(e, "factionId") === faction.id,
        ) as unknown as Faction[];
        detail = `<h3>${esc(title)}</h3><p>${esc(faction.strategy)}, level ${esc(faction.level)}</p><p><b>Agents:</b> ${agents.length ? agents.map((agent) => `${esc(agent.name)} (${options.renderHexLink(agent.location)})`).join(", ") : "<i>None</i>"}</p><p><b>Locations:</b> ${locations.length ? locations.map((location) => `${esc(location.name)} (${options.renderHexLink(location.location)})`).join(", ") : "<i>None</i>"}</p>`;
      } else detail = `<h3>${esc(title)}</h3>`;
      root.innerHTML = `<div class="encyclopedia-detail"><a href="#" data-encyclopedia-back>Back to index</a><hr class="encyclopedia-rule" />${detail}</div>`;
      if (entity.schemaId === "player") {
        const playerRoot = root.querySelector<HTMLElement>(
          ".encyclopedia-player-summary",
        );
        if (playerRoot)
          void options
            .getPlayer(entity.id)
            .then((player) => {
              if (
                revision !== renderRevision ||
                state.selectedEntityId !== entity.id
              )
                return;
              const renderSummary = () =>
                options.renderPlayerSummary(playerRoot, player, renderSummary);
              renderSummary();
            })
            .catch((error) => {
              if (
                revision === renderRevision &&
                state.selectedEntityId === entity.id
              ) {
                console.error(
                  "Failed to load encyclopedia player summary",
                  error,
                );
                playerRoot.textContent = "Unable to load player details.";
              }
            });
      }
    }
    bind();
  }
  function bind() {
    root
      .querySelectorAll<HTMLAnchorElement>("[data-encyclopedia-clock-id]")
      .forEach((link) =>
        link.addEventListener("click", (event) => {
          event.preventDefault();
          state.selectedClockId = link.dataset.encyclopediaClockId ?? null;
          state.selectedEntityId = null;
          render();
        }),
      );
    root
      .querySelectorAll<HTMLAnchorElement>("[data-encyclopedia-entity-id]")
      .forEach((link) =>
        link.addEventListener("click", (event) => {
          event.preventDefault();
          state.selectedEntityId = link.dataset.encyclopediaEntityId ?? null;
          state.selectedClockId = null;
          render();
        }),
      );
    root
      .querySelectorAll<HTMLAnchorElement>("[data-hex-name]")
      .forEach((link) =>
        link.addEventListener("click", (event) => {
          event.preventDefault();
          const name = link.dataset.hexName;
          if (name) options.onSnapToHex(name);
        }),
      );
    root
      .querySelector("[data-encyclopedia-back]")
      ?.addEventListener("click", (event) => {
        event.preventDefault();
        state.selectedEntityId = null;
        state.selectedClockId = null;
        render();
      });
    root
      .querySelectorAll<HTMLButtonElement>("[data-encyclopedia-toggle]")
      .forEach((button) =>
        button.addEventListener("click", () => {
          const key = button.dataset.encyclopediaToggle as
            EncyclopediaSection | undefined;
          if (key) {
            state.collapsed[key] = !state.collapsed[key];
            render();
          }
        }),
      );
  }
  return { render };
}

export type EncyclopediaSection =
  | "players"
  | "cities"
  | "artifacts"
  | "factions"
  | "otherEntities"
  | "regions"
  | "clocks";

export interface EncyclopediaState {
  selectedEntityId: string | null;
  selectedClockId: string | null;
  collapsed: Record<EncyclopediaSection, boolean>;
}

export function createEncyclopediaController(): EncyclopediaState & {
  openEntity(id: string): void;
  openClock(id: string): void;
  back(): void;
  toggleSection(section: EncyclopediaSection): void;
} {
  const state: EncyclopediaState = {
    selectedEntityId: null,
    selectedClockId: null,
    collapsed: {
      players: false,
      cities: false,
      artifacts: false,
      factions: false,
      otherEntities: false,
      regions: true,
      clocks: false,
    },
  };
  return Object.assign(state, {
    openEntity(id: string) {
      state.selectedEntityId = id;
      state.selectedClockId = null;
    },
    openClock(id: string) {
      state.selectedClockId = id;
      state.selectedEntityId = null;
    },
    back() {
      state.selectedEntityId = null;
      state.selectedClockId = null;
    },
    toggleSection(section: EncyclopediaSection) {
      state.collapsed[section] = !state.collapsed[section];
    },
  });
}

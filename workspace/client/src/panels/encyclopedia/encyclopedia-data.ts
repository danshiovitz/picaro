import type {
  Entity,
  Faction,
  Item,
  PlayerEntity,
  Region,
  Token,
  Clock,
} from "../../types";
import type { GameStore } from "../../cache/game-store";

export interface EncyclopediaIndex {
  players: PlayerEntity[];
  cities: Token[];
  factions: Faction[];
  artifacts: Item[];
  otherEntities: Entity[];
  regions: Region[];
  clocks: Clock[];
}

export function buildEncyclopediaIndex(
  store: GameStore,
  displayName: (entity: Entity) => string,
): EncyclopediaIndex {
  const entities = [...store.entities.values()];
  const sorted = <T extends { name: string }>(items: T[]) =>
    items.sort((a, b) => a.name.localeCompare(b.name));
  const players = sorted(
    entities.filter(
      (e) => e.schemaId === "player",
    ) as unknown as PlayerEntity[],
  );
  const cities = sorted(
    entities.filter((e) => e.schemaId === "city") as unknown as Token[],
  );
  const factions = sorted(
    entities.filter((e) => e.schemaId === "faction") as unknown as Faction[],
  );
  const artifacts = sorted(
    entities.filter(
      (e) => e.schemaId === "item" && Boolean((e as Item).is_artifact),
    ) as unknown as Item[],
  );
  const otherEntities = entities
    .filter(
      (e) =>
        !["player", "city", "faction", "hex", "region", "item"].includes(
          e.schemaId,
        ),
    )
    .sort((a, b) => displayName(a).localeCompare(displayName(b)));
  const regions = sorted([...store.regions.values()] as Region[]);
  const clocks = sorted([...store.clocks.values()]);
  return {
    players,
    cities,
    factions,
    artifacts,
    otherEntities,
    regions,
    clocks,
  };
}

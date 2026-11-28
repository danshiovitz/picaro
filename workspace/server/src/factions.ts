import { hexDistance } from "@common/hexmap.js";
import { getRng } from "@common/random.js";
import type { EntityOf } from "@common/schemas.js";

import { createEntity, getField, setField } from "./entity.js";
import { getApiState, moveToken } from "./data.js";
import type { CityEntity, Hex } from "./types.js";

export type FactionEntity = EntityOf<"faction">;
export type FactionAgentEntity = EntityOf<"factionAgent">;
export type FactionLocationEntity = EntityOf<"factionLocation">;
export type WarlordData = {
  armyDestinations: Record<string, string>;
};

function removeTokenEntity(entity: FactionAgentEntity | FactionLocationEntity) {
  const state = getApiState();
  const location = getField(entity, "location");
  const tokens = state.hexTokens.get(location);
  if (tokens) {
    const next = tokens.filter((id) => id !== entity.id);
    if (next.length > 0) state.hexTokens.set(location, next);
    else state.hexTokens.delete(location);
  }
  state.entities.delete(entity.id);
}

function parseWarlordData(faction: FactionEntity): WarlordData {
  const raw = getField(faction, "data");
  if (!raw) return { armyDestinations: {} };
  try {
    const parsed = JSON.parse(raw) as Partial<WarlordData>;
    return {
      armyDestinations: parsed.armyDestinations ?? {},
    };
  } catch {
    return { armyDestinations: {} };
  }
}

function writeWarlordData(faction: FactionEntity, data: WarlordData) {
  setField(faction, "data", JSON.stringify(data));
}

function pickRandomHex(): Hex {
  const state = getApiState();
  return getRng().pick(state.hexes);
}

function pickNearestCities(originHex: Hex, count: number): CityEntity[] {
  const state = getApiState();
  return state.entities
    .getBySchema<CityEntity>("city")
    .filter((city) => !getField(city, "destroyed"))
    .map((city) => ({
      city,
      hex: state.hexByName.get(getField(city, "location")),
    }))
    .filter((entry): entry is { city: CityEntity; hex: Hex } =>
      Boolean(entry.hex),
    )
    .sort((a, b) => {
      const distA = hexDistance(originHex, a.hex);
      const distB = hexDistance(originHex, b.hex);
      if (distA !== distB) return distA - distB;
      return a.city.name.localeCompare(b.city.name);
    })
    .slice(0, count)
    .map((entry) => entry.city);
}

function assignDestinations(
  faction: FactionEntity,
  originLocation: string,
  armyIds: string[],
  data: WarlordData,
) {
  const state = getApiState();
  const originHex = state.hexByName.get(originLocation);
  if (!originHex) return;
  const cities = pickNearestCities(originHex, armyIds.length);
  for (const armyId of armyIds) delete data.armyDestinations[armyId];
  armyIds.forEach((armyId, index) => {
    const city = cities[index];
    if (!city) return;
    data.armyDestinations[armyId] = getField(city, "location");
  });
  writeWarlordData(faction, data);
}

function warlordInitialize(faction: FactionEntity, startLocation?: string) {
  const state = getApiState();
  for (const entity of state.entities.getBySchema<FactionAgentEntity>(
    "factionAgent",
  )) {
    if (getField(entity, "factionId") === faction.id) removeTokenEntity(entity);
  }
  for (const entity of state.entities.getBySchema<FactionLocationEntity>(
    "factionLocation",
  )) {
    if (getField(entity, "factionId") === faction.id) removeTokenEntity(entity);
  }

  const startHex =
    startLocation !== undefined
      ? (state.hexByName.get(startLocation) ?? pickRandomHex())
      : pickRandomHex();

  const armyCount = getField(faction, "level");
  const armyIds: string[] = [];
  for (let i = 0; i < armyCount; i++) {
    const army = createEntity<FactionAgentEntity>("factionAgent", {
      name: "Dark Army",
      icon: "faction-army",
      location: startHex.name,
      factionId: faction.id,
      size: 3,
      health: 10,
    });
    state.entities.add(army);
    moveToken(army.id, "", startHex.name);
    armyIds.push(army.id);
  }

  const data: WarlordData = { armyDestinations: {} };
  const cities = pickNearestCities(startHex, armyCount);
  cities.forEach((city, index) => {
    const armyId = armyIds[index];
    if (!armyId) return;
    data.armyDestinations[armyId] = getField(city, "location");
  });
  writeWarlordData(faction, data);
}

function moveArmyTowardsDestination(
  army: FactionAgentEntity,
  destination: string,
) {
  const state = getApiState();
  let current = state.hexByName.get(getField(army, "location"));
  const target = state.hexByName.get(destination);
  if (!current || !target) return;

  let steps = 3;
  while (steps > 0 && current.name !== target.name) {
    const neighbors = state.hexes.filter(
      (hex) => hexDistance(current!, hex) === 1,
    );
    if (neighbors.length === 0) break;
    let bestDistance = Infinity;
    const bestNeighbors: Hex[] = [];
    for (const hex of neighbors) {
      const dist = hexDistance(hex, target);
      if (dist < bestDistance) {
        bestDistance = dist;
        bestNeighbors.splice(0, bestNeighbors.length, hex);
      } else if (dist === bestDistance) {
        bestNeighbors.push(hex);
      }
    }
    if (bestNeighbors.length === 0) break;
    const nextHex = getRng().pick(bestNeighbors);
    moveToken(army.id, current.name, nextHex.name);
    current = nextHex;
    steps -= 1;
  }
}

function warlordAct(faction: FactionEntity) {
  const state = getApiState();
  if (getField(faction, "defeated")) {
    for (const army of state.entities.getBySchema<FactionAgentEntity>(
      "factionAgent",
    )) {
      if (getField(army, "factionId") === faction.id) removeTokenEntity(army);
    }
    return;
  }

  const data = parseWarlordData(faction);
  const armyIds = Object.keys(data.armyDestinations);
  for (const armyId of armyIds) {
    const army = state.entities.getById<FactionAgentEntity>(armyId);
    const destination = data.armyDestinations[armyId];
    if (!army) {
      delete data.armyDestinations[armyId];
      continue;
    }
    if (!destination) {
      delete data.armyDestinations[armyId];
      continue;
    }

    const currentLocation = getField(army, "location");
    if (currentLocation === destination) {
      const city = state.entities
        .getBySchema<CityEntity>("city")
        .find((entry) => getField(entry, "location") === currentLocation);
      if (city) {
        setField(city, "destroyed", true);
        setField(city, "icon", "city-destroyed");
      }
      setField(faction, "level", getField(faction, "level") + 1);

      const spawnedArmy = createEntity<FactionAgentEntity>("factionAgent", {
        name: "Dark Army",
        icon: "faction-army",
        location: currentLocation,
        factionId: faction.id,
        size: 3,
        health: 10,
      });
      state.entities.add(spawnedArmy);
      moveToken(spawnedArmy.id, "", currentLocation);

      assignDestinations(
        faction,
        currentLocation,
        [army.id, spawnedArmy.id],
        data,
      );
    } else {
      moveArmyTowardsDestination(army, destination);
    }
  }

  writeWarlordData(faction, data);
}

export function factionInitialize(
  faction: FactionEntity,
  startLocation?: string,
) {
  switch (getField(faction, "strategy")) {
    case "warlord":
      warlordInitialize(faction, startLocation);
      return;
    default:
      throw new Error(
        `Unknown faction strategy: ${getField(faction, "strategy")}`,
      );
  }
}

export function factionAct(faction: FactionEntity) {
  switch (getField(faction, "strategy")) {
    case "warlord":
      warlordAct(faction);
      return;
    default:
      throw new Error(
        `Unknown faction strategy: ${getField(faction, "strategy")}`,
      );
  }
}

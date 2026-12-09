import { randomUUID } from "node:crypto";
import { hexDistance } from "@common/hexmap.js";
import { getRng } from "@common/random.js";
import type { EntityOf } from "@common/schemas.js";

import { createEntity, getField, setField } from "./entity.js";
import { getApiState, moveToken, registerFunction } from "./data.js";
import { FunctionParamType, FunctionType, PlayerEntity } from "./types.js";
import { adjustClockSegment } from "./commands.js";
import { addLog, LogLevel } from "./log.js";
import { CityEntity, Clock, ClockSegmentFillType, Hex } from "./types.js";

export type FactionEntity = EntityOf<"faction">;
export type FactionAgentEntity = EntityOf<"factionAgent">;
export type FactionLocationEntity = EntityOf<"factionLocation">;
export type WarlordData = {
  armyDestinations: Record<string, string>;
  armySieges: Record<string, { cityId: string; clockId: string }>;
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
  if (!raw) return { armyDestinations: {}, armySieges: {} };
  try {
    const parsed = JSON.parse(raw) as Partial<WarlordData>;
    return {
      armyDestinations: parsed.armyDestinations ?? {},
      armySieges: parsed.armySieges ?? {},
    };
  } catch {
    return { armyDestinations: {}, armySieges: {} };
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
  for (const armyId of armyIds) {
    delete data.armyDestinations[armyId];
    delete data.armySieges[armyId];
  }
  armyIds.forEach((armyId, index) => {
    const city = cities[index];
    if (!city) return;
    data.armyDestinations[armyId] = getField(city, "location");
  });
  writeWarlordData(faction, data);
}

function warlordInitialize(
  faction: FactionEntity,
  startLocation?: string,
): string[] {
  const state = getApiState();
  const dirtyEntityIds = [faction.id];
  for (const entity of state.entities.getBySchema<FactionAgentEntity>(
    "factionAgent",
  )) {
    if (getField(entity, "factionId") === faction.id) {
      removeTokenEntity(entity);
      dirtyEntityIds.push(entity.id);
    }
  }
  for (const entity of state.entities.getBySchema<FactionLocationEntity>(
    "factionLocation",
  )) {
    if (getField(entity, "factionId") === faction.id) {
      removeTokenEntity(entity);
      dirtyEntityIds.push(entity.id);
    }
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
    dirtyEntityIds.push(army.id);
  }

  const data: WarlordData = { armyDestinations: {}, armySieges: {} };
  const cities = pickNearestCities(startHex, armyCount);
  cities.forEach((city, index) => {
    const armyId = armyIds[index];
    if (!armyId) return;
    data.armyDestinations[armyId] = getField(city, "location");
  });
  writeWarlordData(faction, data);
  addLog(
    LogLevel.Major,
    `${faction.name} (level ${getField(faction, "level")}) begins in hex ${startHex.name}`,
    faction.id,
  );
  return dirtyEntityIds;
}

function moveArmyTowardsDestination(
  faction: FactionEntity,
  army: FactionAgentEntity,
  destination: string,
): string[] {
  const state = getApiState();
  const dirtyEntityIds = [army.id];
  let current = state.hexByName.get(getField(army, "location"));
  const target = state.hexByName.get(destination);
  if (!current || !target) return dirtyEntityIds;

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
    if (!nextHex.claims.includes(faction.id)) nextHex.claims.push(faction.id);
    dirtyEntityIds.push(nextHex.id);
    current = nextHex;
    steps -= 1;
  }
  return dirtyEntityIds;
}

function startWarlordSiege(
  faction: FactionEntity,
  army: FactionAgentEntity,
  data: WarlordData,
): CityEntity | undefined {
  const state = getApiState();
  const location = getField(army, "location");
  const city = state.entities
    .getBySchema<CityEntity>("city")
    .find((entry) => getField(entry, "location") === location);
  if (!city || data.armySieges[army.id]) return;

  const clock = {
    id: randomUUID(),
    name: `Siege on ${city.name}`,
    owningEntityId: faction.id,
    currentValue: 0,
    maxValue: 3,
    increment: ClockSegmentFillType.Penalty,
    decrement: ClockSegmentFillType.Reward,
    fullCallback: "warlord-siege-complete",
  } satisfies Clock;
  state.clocks.push(clock);
  data.armySieges[army.id] = { cityId: city.id, clockId: clock.id };
  return city;
}

function completeWarlordSiege(clock: Clock) {
  const state = getApiState();
  const clockId = clock.id;
  const faction = state.entities.getById<FactionEntity>(clock.owningEntityId);
  if (!faction) return;
  const data = parseWarlordData(faction);
  const siege = Object.entries(data.armySieges).find(
    ([, entry]) => entry.clockId === clockId,
  );
  if (!siege) return;
  const [armyId, entry] = siege;
  const army = state.entities.getById<FactionAgentEntity>(armyId);
  const city = state.entities.getById<CityEntity>(entry.cityId);
  if (!army || !city) return;

  setField(city, "destroyed", true);
  setField(city, "icon", "city-destroyed");
  setField(faction, "level", getField(faction, "level") + 1);
  state.clocks = state.clocks.filter((candidate) => candidate.id !== clockId);
  delete data.armySieges[armyId];

  const spawnedArmy = createEntity<FactionAgentEntity>("factionAgent", {
    name: "Dark Army",
    icon: "faction-army",
    location: getField(army, "location"),
    factionId: faction.id,
    size: 3,
    health: 10,
  });
  state.entities.add(spawnedArmy);
  moveToken(spawnedArmy.id, "", getField(army, "location"));
  assignDestinations(
    faction,
    getField(army, "location"),
    [army.id, spawnedArmy.id],
    data,
  );
}

export function initFactionFunctions() {
  registerFunction(
    "warlord-siege-complete",
    FunctionType.ClockCallback,
    completeWarlordSiege,
    [FunctionParamType.Clock],
  );
}

function warlordAct(faction: FactionEntity): string[] {
  const state = getApiState();
  const dirtyEntityIds = [faction.id];
  if (getField(faction, "defeated")) {
    for (const army of state.entities.getBySchema<FactionAgentEntity>(
      "factionAgent",
    )) {
      if (getField(army, "factionId") === faction.id) {
        removeTokenEntity(army);
        dirtyEntityIds.push(army.id);
      }
    }
    return dirtyEntityIds;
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
    let siegeStarted: CityEntity | undefined;
    if (currentLocation === destination) {
      const siege = data.armySieges[army.id];
      if (siege) {
        // This is the army's turn-start action while it occupies the city.
        const clock = state.clocks.find((entry) => entry.id === siege.clockId);
        if (clock) adjustClockSegment(clock.id, 1);
      } else {
        siegeStarted = startWarlordSiege(faction, army, data);
      }
    } else {
      dirtyEntityIds.push(
        ...moveArmyTowardsDestination(faction, army, destination),
      );
      if (getField(army, "location") === destination)
        siegeStarted = startWarlordSiege(faction, army, data);
    }
    const newLocation = getField(army, "location");
    if (newLocation !== currentLocation || siegeStarted) {
      addLog(
        LogLevel.Major,
        siegeStarted
          ? `Dark Army moves to hex ${newLocation} and besieges ${siegeStarted.name}`
          : `Dark Army moves to hex ${newLocation}`,
        faction.id,
      );
    }
  }

  writeWarlordData(faction, data);
  return dirtyEntityIds;
}

function warlordNearPlayer(faction: FactionEntity, player: PlayerEntity) {
  const state = getApiState();
  const data = parseWarlordData(faction);
  const armyIds = Object.keys(data.armyDestinations);
  const maxDistance = faction.level * 3;
  for (const armyId of armyIds) {
    const army = state.entities.getById<FactionAgentEntity>(armyId);
    if (!army) continue;
    const armyHex = state.hexByName.get(army.location);
    const playerHex = state.hexByName.get(player.location);
    if (!armyHex || !playerHex) continue;
    if (hexDistance(armyHex, playerHex) <= maxDistance) return true;
  }
  return false;
}

export function factionInitialize(
  faction: FactionEntity,
  startLocation?: string,
): string[] {
  if (!getField(faction, "claimIcon")) {
    const colors = ["red", "yellow", "blue", "green", "purple", "orange"];
    const used = new Set(
      getApiState()
        .entities.getBySchema<FactionEntity>("faction")
        .map((entry) => getField(entry, "claimIcon"))
        .filter(Boolean),
    );
    const available = colors.filter((color) => !used.has(color));
    setField(
      faction,
      "claimIcon",
      getRng().pick(available.length ? available : colors),
    );
  }
  switch (getField(faction, "strategy")) {
    case "warlord":
      return warlordInitialize(faction, startLocation);
    default:
      throw new Error(
        `Unknown faction strategy: ${getField(faction, "strategy")}`,
      );
  }
}

export function factionAct(faction: FactionEntity): string[] {
  switch (getField(faction, "strategy")) {
    case "warlord":
      return warlordAct(faction);
    default:
      throw new Error(
        `Unknown faction strategy: ${getField(faction, "strategy")}`,
      );
  }
}

export function factionNearPlayer(
  faction: FactionEntity,
  player: PlayerEntity,
) {
  switch (getField(faction, "strategy")) {
    case "warlord":
      return warlordNearPlayer(faction, player);
    default:
      throw new Error(
        `Unknown faction strategy: ${getField(faction, "strategy")}`,
      );
  }
}

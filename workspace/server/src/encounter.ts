import { randomUUID } from "node:crypto";

import {
  EncounterSkillCheck,
  EncounterTemplate,
  Hex,
  PlayerEntity,
  Region,
  ActiveEncounter,
  RewardType,
  PenaltyType,
  ValueType,
} from "./types.js";
import { elementTypes, getApiState, skillNames } from "./data.js";
import { hexDistance } from "@common/hexmap.js";
import { getField } from "./entity.js";
import { computeEffectiveValue } from "./rule.js";
import { getRng } from "@common/random.js";

function pickEncounterType<T>(special: T[], common: Array<[T, number]>): T[] {
  let boundary = 0;
  const roll = getRng().next() * 100;
  for (const [item, weight] of common) {
    boundary += weight;
    if (roll < boundary) return [item];
  }
  if (special.length > 0) return [getRng().pick(special)];
  console.error(
    "Ran out of choices in encounter, roll=",
    roll,
    " #specials=",
    special.length,
  );
  return [common[0][0]];
}

export function difficultySwing() {
  return getRng().pick([0, 0, 0, 0, 0, 0, 1, 1, -1, -1, 2, -2]);
}

function hexesNearPlayer(player: PlayerEntity) {
  const state = getApiState();
  const origin = state.hexes.find(
    (hex) => hex.name === getField(player, "location"),
  );
  if (!origin) return [...state.hexes];
  const speed = computeEffectiveValue(player, ValueType.speed);
  const nearby = state.hexes.filter((hex) => hexDistance(origin, hex) <= speed);
  return nearby.length > 0 ? nearby : [...state.hexes];
}

function regionDifficultyForHex(hex: Hex | undefined) {
  const state = getApiState();
  if (!hex) return 0;
  return (
    state.regions.find((region) => region.id === hex.region_id)
      ?.base_difficulty ?? 0
  );
}

export function rollEncounterSkillChecks(
  skillSource: string[],
  difficulty: number,
): EncounterSkillCheck[] {
  const jobSkills = skillSource.slice(0, 3);
  const templateSkills = skillSource.slice(3);
  return [0, 1, 2].map(() => {
    const roll = getRng().next();
    const skillPool =
      roll < 0.45
        ? jobSkills
        : roll < 0.9
          ? templateSkills.length > 0
            ? templateSkills
            : jobSkills
          : skillNames;
    const target = 4 + difficulty + difficultySwing();
    return {
      name: getRng().pick(skillPool),
      target,
    };
  });
}

export function instantiateEncounterTemplate(
  template: EncounterTemplate,
  player: PlayerEntity,
  qualityModOverride: number | undefined = undefined,
): ActiveEncounter {
  const state = getApiState();
  const nearbyHexes = hexesNearPlayer(player);
  // Templates conventionally begin with the job's three common skills; the
  // remainder are encounter-specific. Keep this source split on the card so
  // subsequent rounds use the same distribution as the initial round.
  const skillSource = template.skills.length > 0 ? template.skills : skillNames;

  const locationCandidates = nearbyHexes.length > 0 ? nearbyHexes : state.hexes;
  const location =
    locationCandidates.length > 0
      ? getRng().pick(locationCandidates).name
      : getField(player, "location");
  const locationHex = state.hexes.find((hex) => hex.name === location);
  const difficulty =
    regionDifficultyForHex(locationHex) +
    template.difficulty_mod +
    difficultySwing();
  const qualityMod = qualityModOverride ?? difficultySwing();
  const successThreshold = 2;
  const criticalThreshold = 3;
  const failureThreshold = 3;
  const skillChecks = rollEncounterSkillChecks(skillSource, difficulty);
  const encounter: ActiveEncounter = {
    id: randomUUID(),
    title: template.title,
    element:
      getRng().next() < 0.9 ? template.element : getRng().pick(elementTypes),
    location,
    difficulty,
    qualityMod,
    successThreshold,
    criticalThreshold,
    failureThreshold,
    numSuccesses: 0,
    numFailures: 0,
    state: "tableau",
    rewards: pickEncounterType(template.specialRewards, [
      [RewardType.Gold, 30],
      [RewardType.Reputation, 30],
      [RewardType.Resource, 20],
    ]),
    criticalRewards: pickEncounterType(template.specialCriticalRewards, [
      [RewardType.Gold, 25],
      [RewardType.Reputation, 25],
      [RewardType.Resource, 25],
    ]),
    penalties: pickEncounterType(template.specialPenalties, [
      [PenaltyType.Health, 40],
      [PenaltyType.Reputation, 30],
      [PenaltyType.Gold, 15],
    ]),
    skillSource: [...skillSource],
    skillChecks,
    currentSkillChecks: skillChecks,
    implicitEffects: [],
    dirtyEntityIds: [],
  };

  const replacements = template.potentialReplacements ?? [];
  if (replacements.length > 0) {
    const roll = getRng().range(1, 100);
    let boundary = 0;
    for (const potential of replacements) {
      boundary += potential.weight;
      if (roll <= boundary) {
        const replacement = instantiateEncounterTemplate(
          potential.replacement,
          player,
          qualityModOverride,
        );
        replacement.id = encounter.id;
        replacement.disguise = encounter;
        return replacement;
      }
    }
  }
  return encounter;
}

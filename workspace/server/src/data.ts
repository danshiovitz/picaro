import { randomUUID } from "node:crypto";

import {
  ApiState,
  ActiveEncounter,
  Claim,
  EffectType,
  Effect,
  EncounterTemplate,
  PotentialReplacement,
  CityEntity,
  Hex,
  Item,
  Token,
  PenaltyType,
  PendingActivity,
  PlayerEntity,
  JobData,
  Region,
  RewardType,
  Rule,
  RuleType,
  Selection,
  SelectionChoice,
  SpecialActionDefinition,
  RuleScope,
  Trigger,
  TriggerType,
  Notification,
  ValueType,
  FunctionType,
  FunctionParamType,
} from "./types.js";
import { EntityStore, getField, registerEntitySchema } from "./entity.js";
import { SCHEMAS } from "./schemas.js";
import { computeEffectiveValue } from "./rule.js";
import {
  applyEffects,
  makeNotification,
  queueActivity,
  RulesViolation,
} from "./commands.js";

export const terrainSpecs = [
  ["Forest", "#1a531e", "forest"],
  ["Deep Forest", "#14552a", "deep-forest"],
  ["Desert", "#d8b45f", "desert"],
  ["Water", "#3182bd", "water"],
  ["Plains", "#9fca62", "plains"],
  ["Mountain", "#8a8178", "mountain"],
  ["Hills", "#a68b55", "hills"],
  ["Swamp", "#a42d8e", "swamp"],
  ["Tundra", "#81cbe8", "tundra"],
  ["Jungle", "#15de4a", "jungle"],
  ["Badlands", "#b86945", "badlands"],
  ["Marsh", "#6c9272", "marsh"],
  ["Glacier", "#e9f6ff", "glacier"],
  ["Savannah", "#d7ae7f", "savannah"],
].map(([name, color, icon]) => ({ name, color, icon }));

export const terrainByName = new Map(
  terrainSpecs.map((terrain) => [terrain.name, terrain] as const),
);

export const claimColors = [
  "red",
  "yellow",
  "blue",
  "green",
  "purple",
  "orange",
];

export const resourceTypes = [
  "Silk",
  "Jewels",
  "Steel",
  "Bricks",
  "Spices",
  "Wood",
  "Wine",
];

export const elementTypes = ["Savage", "Civilized", "Eldritch"];

export const claims: Claim[] = claimColors.map((icon, i) => ({
  name: `Faction ${i + 1}`,
  icon,
}));

export const skillNames = [
  "Acrobatics",
  "Animal Training",
  "Appraisal",
  "Architecture",
  "Arctic Lore",
  "Brutal Fighting",
  "Carousing",
  "Charm",
  "Climb",
  "Command",
  "Debate",
  "Desert Lore",
  "Doctor",
  "Dueling",
  "Endurance",
  "Forest Lore",
  "Formation Fighting",
  "Hills Lore",
  "Jungle Lore",
  "Mechanisms",
  "Mesmerism",
  "Might",
  "Mountain Lore",
  "Navigation",
  "Observation",
  "Pickpocket",
  "Plains Lore",
  "Research",
  "Ride",
  "Sea Lore",
  "Shoot",
  "Skill X",
  "Skill Y",
  "Speed",
  "Spirit Binding",
  "Stealth",
  "Swamp Lore",
  "Thaumaturgy",
  "Throw",
];

const terrainLoreSkills: Record<string, string[]> = {
  Forest: ["Forest Lore", "Stealth", "Observation"],
  Desert: ["Desert Lore", "Endurance", "Navigation"],
  Water: ["Sea Lore", "Navigation", "Observation"],
  Plains: ["Plains Lore", "Ride", "Observation"],
  Mountain: ["Mountain Lore", "Climb", "Endurance"],
  Hills: ["Hills Lore", "Ride", "Observation"],
  Swamp: ["Swamp Lore", "Stealth", "Endurance"],
  Tundra: ["Arctic Lore", "Endurance", "Navigation"],
  Jungle: ["Jungle Lore", "Stealth", "Observation"],
  Badlands: ["Desert Lore", "Throw", "Might"],
  Marsh: ["Swamp Lore", "Stealth", "Observation"],
  Glacier: ["Arctic Lore", "Endurance", "Observation"],
  Savannah: ["Plains Lore", "Ride", "Observation"],
};

export const terrainEncounterTemplates: Record<string, EncounterTemplate[]> =
  Object.fromEntries(
    terrainSpecs.map((terrain) => [
      terrain.name,
      [
        {
          title: `Beast of the ${terrain.name}`,
          element: "Savage",
          difficulty_mod: 2,
          specialRewards: [RewardType.FreeXp],
          specialCriticalRewards: [RewardType.FreeXp],
          specialPenalties: [PenaltyType.Turns],
          skills: terrainLoreSkills[terrain.name] ?? [
            "Observation",
            "Speed",
            "Might",
          ],
        },
      ],
    ]),
  );

export const defaultReputation = 3;

function potentialReplacement(
  title: string,
  element: string,
  difficulty_mod: number,
  skills: string[],
): PotentialReplacement {
  return {
    weight: 25,
    replacement: {
      title,
      element,
      difficulty_mod,
      specialRewards: [RewardType.Luck],
      specialCriticalRewards: [RewardType.Luck],
      specialPenalties: [PenaltyType.Luck],
      skills,
    },
  };
}

const adventurerEncounterTemplates: EncounterTemplate[] = [
  {
    title: "Dungeon Raid",
    element: "Civilized",
    difficulty_mod: 0,
    specialRewards: [RewardType.GainItem],
    specialCriticalRewards: [RewardType.GainItem],
    specialPenalties: [PenaltyType.Resource],
    skills: [
      "Stealth",
      "Endurance",
      "Might",
      "Mechanisms",
      "Observation",
      "Acrobatics",
    ],
    potentialReplacements: [
      potentialReplacement("Wandering Sage", "Eldritch", 1, [
        "Research",
        "Observation",
        "Thaumaturgy",
      ]),
      potentialReplacement("Parley", "Civilized", 2, [
        "Charm",
        "Debate",
        "Command",
      ]),
    ],
  },
  {
    title: "Parley",
    element: "Civilized",
    difficulty_mod: 2,
    specialRewards: [RewardType.ControlledTeleport],
    specialCriticalRewards: [RewardType.ControlledTeleport],
    specialPenalties: [PenaltyType.RemoveItem],
    skills: [
      "Charm",
      "Debate",
      "Command",
      "Observation",
      "Research",
      "Mesmerism",
    ],
    potentialReplacements: [
      potentialReplacement("Dungeon Raid", "Civilized", 0, [
        "Stealth",
        "Might",
        "Observation",
      ]),
      potentialReplacement("Wandering Sage", "Eldritch", 1, [
        "Research",
        "Forest Lore",
        "Thaumaturgy",
      ]),
    ],
  },
  {
    title: "Wandering Sage",
    element: "Eldritch",
    difficulty_mod: 1,
    specialRewards: [RewardType.QualityEncounter],
    specialCriticalRewards: [RewardType.QualityEncounter],
    specialPenalties: [PenaltyType.RandomTeleport],
    skills: [
      "Research",
      "Observation",
      "Arctic Lore",
      "Forest Lore",
      "Spirit Binding",
      "Thaumaturgy",
    ],
    potentialReplacements: [
      potentialReplacement("Dungeon Raid", "Civilized", 0, [
        "Stealth",
        "Might",
        "Mechanisms",
      ]),
      potentialReplacement("Parley", "Civilized", 2, [
        "Charm",
        "Debate",
        "Research",
      ]),
    ],
  },
  {
    title: "Bandit Ambush",
    element: "Savage",
    difficulty_mod: 1,
    specialRewards: [RewardType.JobUpgrade],
    specialCriticalRewards: [RewardType.JobUpgrade],
    specialPenalties: [PenaltyType.JobDowngrade],
    skills: [
      "Brutal Fighting",
      "Climb",
      "Pickpocket",
      "Speed",
      "Throw",
      "Ride",
    ],
  },
  {
    title: "Ancient Ruins",
    element: "Eldritch",
    difficulty_mod: 2,
    specialRewards: [RewardType.FreeXp],
    specialCriticalRewards: [RewardType.FreeXp],
    specialPenalties: [PenaltyType.Turns],
    skills: [
      "Architecture",
      "Appraisal",
      "Mechanisms",
      "Research",
      "Observation",
      "Navigation",
    ],
  },
  {
    title: "Court Intrigue",
    element: "Civilized",
    difficulty_mod: 1,
    specialRewards: [RewardType.Luck],
    specialCriticalRewards: [RewardType.Luck],
    specialPenalties: [PenaltyType.Luck],
    skills: [
      "Charm",
      "Carousing",
      "Debate",
      "Command",
      "Mesmerism",
      "Appraisal",
    ],
  },
];

const pirateEncounterTemplates: EncounterTemplate[] = [
  {
    title: "Merchant Raid",
    element: "Civilized",
    difficulty_mod: 0,
    specialRewards: [RewardType.GainItem],
    specialCriticalRewards: [RewardType.GainItem],
    specialPenalties: [PenaltyType.Resource],
    skills: [
      "Stealth",
      "Endurance",
      "Might",
      "Mechanisms",
      "Observation",
      "Acrobatics",
    ],
    potentialReplacements: [
      potentialReplacement("Wandering Sage", "Eldritch", 1, [
        "Research",
        "Observation",
        "Thaumaturgy",
      ]),
      potentialReplacement("Parley", "Civilized", 2, [
        "Charm",
        "Debate",
        "Command",
      ]),
    ],
  },
  {
    title: "Rival Crew",
    element: "Civilized",
    difficulty_mod: 2,
    specialRewards: [RewardType.ControlledTeleport],
    specialCriticalRewards: [RewardType.ControlledTeleport],
    specialPenalties: [PenaltyType.RemoveItem],
    skills: [
      "Charm",
      "Debate",
      "Command",
      "Observation",
      "Research",
      "Mesmerism",
    ],
    potentialReplacements: [
      potentialReplacement("Pirate Brawl", "Civilized", 0, [
        "Stealth",
        "Might",
        "Observation",
      ]),
      potentialReplacement("Cursed Crew", "Eldritch", 1, [
        "Research",
        "Forest Lore",
        "Thaumaturgy",
      ]),
    ],
  },
  {
    title: "Tavern Rumors",
    element: "Eldritch",
    difficulty_mod: 1,
    specialRewards: [RewardType.QualityEncounter],
    specialCriticalRewards: [RewardType.QualityEncounter],
    specialPenalties: [PenaltyType.RandomTeleport],
    skills: [
      "Research",
      "Observation",
      "Arctic Lore",
      "Forest Lore",
      "Spirit Binding",
      "Thaumaturgy",
    ],
    potentialReplacements: [
      potentialReplacement("Merchant Raid", "Civilized", 0, [
        "Stealth",
        "Might",
        "Mechanisms",
      ]),
      potentialReplacement("Rival Crew", "Civilized", 2, [
        "Charm",
        "Debate",
        "Research",
      ]),
    ],
  },
  {
    title: "Navy Ambush",
    element: "Savage",
    difficulty_mod: 1,
    specialRewards: [RewardType.JobUpgrade],
    specialCriticalRewards: [RewardType.JobUpgrade],
    specialPenalties: [PenaltyType.JobDowngrade],
    skills: [
      "Brutal Fighting",
      "Climb",
      "Pickpocket",
      "Speed",
      "Throw",
      "Ride",
    ],
  },
  {
    title: "Ghost Ship",
    element: "Eldritch",
    difficulty_mod: 2,
    specialRewards: [RewardType.FreeXp],
    specialCriticalRewards: [RewardType.FreeXp],
    specialPenalties: [PenaltyType.Turns],
    skills: [
      "Architecture",
      "Appraisal",
      "Mechanisms",
      "Research",
      "Observation",
      "Navigation",
    ],
  },
  {
    title: "Pirate Court",
    element: "Civilized",
    difficulty_mod: 1,
    specialRewards: [RewardType.Luck],
    specialCriticalRewards: [RewardType.Luck],
    specialPenalties: [PenaltyType.Luck],
    skills: [
      "Charm",
      "Carousing",
      "Debate",
      "Command",
      "Mesmerism",
      "Appraisal",
    ],
  },
];

const captainEncounterTemplates: EncounterTemplate[] = [
  {
    title: "Organized Raid",
    element: "Civilized",
    difficulty_mod: 0,
    specialRewards: [RewardType.GainItem],
    specialCriticalRewards: [RewardType.GainItem],
    specialPenalties: [PenaltyType.Resource],
    skills: [
      "Stealth",
      "Endurance",
      "Might",
      "Mechanisms",
      "Observation",
      "Acrobatics",
    ],
    potentialReplacements: [
      potentialReplacement("Wandering Court of Sages", "Eldritch", 1, [
        "Research",
        "Observation",
        "Thaumaturgy",
      ]),
      potentialReplacement("Diplomatic Negotiation", "Civilized", 2, [
        "Charm",
        "Debate",
        "Command",
      ]),
    ],
  },
  {
    title: "Diplomatic Negotiation",
    element: "Civilized",
    difficulty_mod: 2,
    specialRewards: [RewardType.ControlledTeleport],
    specialCriticalRewards: [RewardType.ControlledTeleport],
    specialPenalties: [PenaltyType.RemoveItem],
    skills: [
      "Charm",
      "Debate",
      "Command",
      "Observation",
      "Research",
      "Mesmerism",
    ],
    potentialReplacements: [
      potentialReplacement("Organized Raid", "Civilized", 0, [
        "Stealth",
        "Might",
        "Observation",
      ]),
      potentialReplacement("Wandering Court of Sages", "Eldritch", 1, [
        "Research",
        "Forest Lore",
        "Thaumaturgy",
      ]),
    ],
  },
  {
    title: "Wandering Court of Sages",
    element: "Eldritch",
    difficulty_mod: 1,
    specialRewards: [RewardType.QualityEncounter],
    specialCriticalRewards: [RewardType.QualityEncounter],
    specialPenalties: [PenaltyType.RandomTeleport],
    skills: [
      "Research",
      "Observation",
      "Arctic Lore",
      "Forest Lore",
      "Spirit Binding",
      "Thaumaturgy",
    ],
    potentialReplacements: [
      potentialReplacement("Organized Raid", "Civilized", 0, [
        "Stealth",
        "Might",
        "Mechanisms",
      ]),
      potentialReplacement("Diplomatic Negotiation", "Civilized", 2, [
        "Charm",
        "Debate",
        "Research",
      ]),
    ],
  },
  {
    title: "Battle Goes Wrong",
    element: "Savage",
    difficulty_mod: 1,
    specialRewards: [RewardType.JobUpgrade],
    specialCriticalRewards: [RewardType.JobUpgrade],
    specialPenalties: [PenaltyType.JobDowngrade],
    skills: [
      "Brutal Fighting",
      "Climb",
      "Pickpocket",
      "Speed",
      "Throw",
      "Ride",
    ],
  },
  {
    title: "Path to Ancient Ruins",
    element: "Eldritch",
    difficulty_mod: 2,
    specialRewards: [RewardType.FreeXp],
    specialCriticalRewards: [RewardType.FreeXp],
    specialPenalties: [PenaltyType.Turns],
    skills: [
      "Architecture",
      "Appraisal",
      "Mechanisms",
      "Research",
      "Observation",
      "Navigation",
    ],
  },
  {
    title: "Political Intrigue",
    element: "Civilized",
    difficulty_mod: 1,
    specialRewards: [RewardType.Luck],
    specialCriticalRewards: [RewardType.Luck],
    specialPenalties: [PenaltyType.Luck],
    skills: [
      "Charm",
      "Carousing",
      "Debate",
      "Command",
      "Mesmerism",
      "Appraisal",
    ],
  },
];

const slaveEncounterTemplates: EncounterTemplate[] = [
  {
    title: "Push Big Wheel",
    element: "Civilized",
    difficulty_mod: 0,
    specialRewards: [RewardType.GainItem],
    specialCriticalRewards: [RewardType.GainItem],
    specialPenalties: [PenaltyType.Resource],
    skills: [
      "Stealth",
      "Endurance",
      "Might",
      "Mechanisms",
      "Observation",
      "Acrobatics",
    ],
  },
  {
    title: "Gambling At Night",
    element: "Civilized",
    difficulty_mod: 2,
    specialRewards: [RewardType.ControlledTeleport],
    specialCriticalRewards: [RewardType.ControlledTeleport],
    specialPenalties: [PenaltyType.RemoveItem],
    skills: [
      "Charm",
      "Debate",
      "Command",
      "Observation",
      "Research",
      "Mesmerism",
    ],
  },
  {
    title: "Weird Rumors",
    element: "Eldritch",
    difficulty_mod: 1,
    specialRewards: [RewardType.QualityEncounter],
    specialCriticalRewards: [RewardType.QualityEncounter],
    specialPenalties: [PenaltyType.RandomTeleport],
    skills: [
      "Research",
      "Observation",
      "Arctic Lore",
      "Forest Lore",
      "Spirit Binding",
      "Thaumaturgy",
    ],
  },
  {
    title: "Beating",
    element: "Savage",
    difficulty_mod: 1,
    specialRewards: [RewardType.JobUpgrade],
    specialCriticalRewards: [RewardType.JobUpgrade],
    specialPenalties: [PenaltyType.JobDowngrade],
    skills: [
      "Brutal Fighting",
      "Climb",
      "Pickpocket",
      "Speed",
      "Throw",
      "Ride",
    ],
  },
  {
    title: "Dreams",
    element: "Eldritch",
    difficulty_mod: 2,
    specialRewards: [RewardType.FreeXp],
    specialCriticalRewards: [RewardType.FreeXp],
    specialPenalties: [PenaltyType.Turns],
    skills: [
      "Architecture",
      "Appraisal",
      "Mechanisms",
      "Research",
      "Observation",
      "Navigation",
    ],
  },
  {
    title: "Ditch Digging",
    element: "Civilized",
    difficulty_mod: 1,
    specialRewards: [RewardType.Luck],
    specialCriticalRewards: [RewardType.Luck],
    specialPenalties: [PenaltyType.Luck],
    skills: [
      "Charm",
      "Carousing",
      "Debate",
      "Command",
      "Mesmerism",
      "Appraisal",
    ],
  },
];

export const jobs = new Map(
  [
    {
      name: "Adventurer",
      tier: 1,
      encounterTemplates: adventurerEncounterTemplates,
    },
    {
      name: "Pirate",
      tier: 1,
      encounterTemplates: pirateEncounterTemplates,
    },
    {
      name: "Captain",
      tier: 2,
      encounterTemplates: captainEncounterTemplates,
    },
    {
      name: "Slave",
      tier: 0,
      encounterTemplates: slaveEncounterTemplates,
    },
  ].map((jd) => [jd.name, jd]),
);

export function getAllJobNameTiers() {
  return [...jobs.values()].map((j) => ({ name: j.name, tier: j.tier }));
}

export function encounterTemplatesForPlayer(player: PlayerEntity) {
  return (
    jobs.get(getField(player, "job"))?.encounterTemplates ??
    jobs.get("Adventurer")!.encounterTemplates
  );
}

export function makeEmptySkills() {
  return Object.fromEntries(skillNames.map((skill) => [skill, 0] as const));
}

export function makeEmptyResources(): Record<string, number> {
  return Object.fromEntries(resourceTypes.map((type) => [type, 0] as const));
}

export const entityStore = new EntityStore();
for (const schema of Object.values(SCHEMAS)) registerEntitySchema(schema);

type RegisteredFunction = {
  type: FunctionType;
  fn: (...params: any[]) => unknown;
  paramTypes?: FunctionParamType[];
};

export const functionRegistry = new Map<string, RegisteredFunction>();
export const functionParamTypesByType = new Map<
  FunctionType,
  FunctionParamType[]
>([
  [
    FunctionType.RulePredicate,
    [FunctionParamType.Player, FunctionParamType.RawData],
  ],
  [
    FunctionType.RuleValue,
    [FunctionParamType.Player, FunctionParamType.RawData],
  ],
  [
    FunctionType.SelectionCallback,
    [
      FunctionParamType.Selection,
      FunctionParamType.Player,
      FunctionParamType.SelectionChoices,
    ],
  ],
  [FunctionType.SpecialActionAvailability, [FunctionParamType.Player]],
  [FunctionType.SpecialActionExecute, [FunctionParamType.Player]],
  [FunctionType.TriggerCallback, [FunctionParamType.Player]],
  [FunctionType.ClockCallback, [FunctionParamType.Clock]],
]);

const triggerNames = new Set<string>();
const triggersByType = new Map<TriggerType, Trigger[]>();

function insertTrigger(list: Trigger[], trigger: Trigger) {
  const index = list.findIndex(
    (existing) => (existing.priority ?? 10) > (trigger.priority ?? 10),
  );
  if (index === -1) list.push(trigger);
  else list.splice(index, 0, trigger);
}

export function addTrigger(trigger: Trigger) {
  if (triggerNames.has(trigger.name)) {
    throw new Error(`Trigger name must be unique: ${trigger.name}`);
  }
  triggerNames.add(trigger.name);
  const list = triggersByType.get(trigger.type) ?? [];
  triggersByType.set(trigger.type, list);
  insertTrigger(list, trigger);
}

export function getTriggersForType(type: TriggerType) {
  return [...(triggersByType.get(type) ?? [])];
}

function isEntityWithSchema(value: unknown, schemaId: string) {
  return (
    !!value &&
    typeof value === "object" &&
    "schemaId" in value &&
    (value as { schemaId?: unknown }).schemaId === schemaId
  );
}

function validateFunctionParam(
  paramType: FunctionParamType,
  value: unknown,
  index: number,
) {
  switch (paramType) {
    case FunctionParamType.Player:
      if (!isEntityWithSchema(value, "player")) {
        throw new RulesViolation(`Parameter ${index} must be a player entity`);
      }
      return;
    case FunctionParamType.Clock:
      if (
        !value ||
        typeof value !== "object" ||
        typeof (value as { id?: unknown }).id !== "string"
      ) {
        throw new RulesViolation(`Parameter ${index} must be a clock`);
      }
      return;
    case FunctionParamType.Item:
      if (!isEntityWithSchema(value, "item")) {
        throw new RulesViolation(`Parameter ${index} must be an item entity`);
      }
      return;
    case FunctionParamType.Entity:
      if (
        !value ||
        typeof value !== "object" ||
        typeof (value as { schemaId?: unknown }).schemaId !== "string"
      ) {
        throw new RulesViolation(`Parameter ${index} must be an entity`);
      }
      return;
    case FunctionParamType.SelectionChoices:
      if (!Array.isArray(value) || !value.every((c) => "description" in c)) {
        throw new RulesViolation(
          `Parameter ${index} must be an array of selection choices`,
        );
      }
      return;
    case FunctionParamType.RawData:
      // can be whatever, is cast later
      return;
  }
}

export function registerFunction(
  name: string,
  type: FunctionType,
  fn: (...params: any[]) => unknown,
  paramTypes?: FunctionParamType[],
) {
  if (functionRegistry.has(name)) {
    throw new Error(`Function name must be unique: ${name}`);
  }
  functionRegistry.set(name, { type, fn, paramTypes });
}

export function invoke<T>(
  name: string,
  type: FunctionType,
  params: unknown[],
): T {
  const registered = functionRegistry.get(name);
  if (!registered) {
    throw new RulesViolation(`Function not found: ${name}`);
  }
  if (registered.type !== type) {
    throw new RulesViolation(
      `Function type mismatch for ${name}: expected ${type}, got ${registered.type}`,
    );
  }
  const expectedParams =
    registered.paramTypes ?? functionParamTypesByType.get(type) ?? [];
  if (expectedParams.length !== params.length) {
    throw new RulesViolation(
      `Function ${name} expected ${expectedParams.length} parameters, got ${params.length}`,
    );
  }
  params.forEach((param, index) =>
    validateFunctionParam(expectedParams[index], param, index),
  );
  return registered.fn(...params) as T;
}

let apiState: ApiState | undefined;
export function setApiState(
  hexes: Hex[],
  regions: Region[],
  entities: EntityStore,
) {
  const hexByName = new Map<string, Hex>();
  const hexTokens = new Map<string, string[]>();
  for (const hex of hexes) {
    hexByName.set(hex.name, hex);
  }
  for (const ent of entities.getBySchema<Token>("token")) {
    if (!ent.location || !hexByName.has(ent.location)) {
      continue;
    }
    let ents = hexTokens.get(ent.location);
    if (ents) {
      ents.push(ent.id);
    } else {
      hexTokens.set(ent.location, [ent.id]);
    }
  }

  apiState = {
    hexes,
    hexByName,
    hexTokens,
    regions,
    entities: entityStore,
    activitiesQueue: new Map<string, PendingActivity[]>(),
    curActivity: new Map<string, PendingActivity>(),
    tableau: new Map<string, ActiveEncounter[]>(),
    lostItems: [],
    clocks: [],
  };
}

export function getApiState() {
  if (!apiState) throw new Error("ApiState has not been initialized");
  return apiState;
}

export function moveToken(id: string, fromHex: string, toHex: string) {
  const state = getApiState();

  const entity = state.entities.get(id) as Token;
  if (!entity) {
    console.error("Can't find token to move:", id);
  }
  entity.location = toHex;
  const fromTokens = state.hexTokens.get(fromHex);
  if (fromTokens) {
    if (fromTokens.length == 1) {
      state.hexTokens.delete(fromHex);
    }
    {
      state.hexTokens.set(
        fromHex,
        fromTokens.filter((cid) => cid !== id),
      );
    }
  }

  const toTokens = state.hexTokens.get(toHex);
  if (toTokens) {
    if (toTokens.findIndex((i) => i === id) === -1) {
      toTokens.push(id);
    }
  } else {
    state.hexTokens.set(toHex, [id]);
  }
}

export function nearbyEntitiesForPlayer(player: PlayerEntity) {
  const state = getApiState();
  const location = getField(player, "location");
  return (state.hexTokens.get(location) ?? [])
    .filter((entId) => entId !== player.id)
    .map((entId) => state.entities.getById<Token>(entId))
    .filter((entity): entity is Token => Boolean(entity));
}

export const rulesByTypeKey = new Map<RuleType, Map<string, Rule[]>>();
const ruleNames = new Set<string>();

function insertRule(list: Rule[], rule: Rule) {
  const index = list.findIndex(
    (existing) => (existing.priority ?? 10) < (rule.priority ?? 10),
  );
  if (index === -1) list.push(rule);
  else list.splice(index, 0, rule);
}

function getRuleKey(rule: Rule) {
  if (rule.type == RuleType.BaseValue || rule.type == RuleType.ModifierValue) {
    if (rule.valueSubtype === undefined) {
      return rule.valueType;
    } else {
      return `${rule.valueType}/${rule.valueSubtype}`;
    }
  }
  return "UNKNOWN";
}

export function addRule(rule: Rule) {
  if (ruleNames.has(rule.name)) {
    throw new Error(`Rule name must be unique: ${rule.name}`);
  }
  ruleNames.add(rule.name);
  let key = getRuleKey(rule);
  const typeRules = rulesByTypeKey.get(rule.type) ?? new Map<string, Rule[]>();
  rulesByTypeKey.set(rule.type, typeRules);
  const ruleList = typeRules.get(key) ?? [];
  typeRules.set(key, ruleList);
  insertRule(ruleList, rule);
}

function hasItem(player: PlayerEntity, itemName: string) {
  return getField(player, "inventory").some((item) => item.name === itemName);
}

function hasItemNamed(player: PlayerEntity, itemName: string) {
  return hasItem(player, itemName);
}

registerFunction(
  "rule-item-speed-boost-predicate",
  FunctionType.RulePredicate,
  (_player, item) => getField(item, "speed_boost") != 0,
);
registerFunction(
  "rule-item-speed-boost-value",
  FunctionType.RuleValue,
  (_player, item) => getField(item, "speed_boost"),
);
registerFunction(
  "rule-endurance-shield-base-predicate",
  FunctionType.RulePredicate,
  (player) => hasItem(player, "shield"),
);
registerFunction(
  "rule-endurance-shield-base-value",
  FunctionType.RuleValue,
  () => 4,
);

addRule({
  id: "rule-item-speed-boost",
  name: "Item Speed Boost",
  valueType: ValueType.speed,
  type: RuleType.ModifierValue,
  scope: RuleScope.Item,
  predicate: "rule-item-speed-boost-predicate",
  value: "rule-item-speed-boost-value",
});

addRule({
  id: "rule-endurance-shield-base",
  name: "Shield Endurance Base",
  valueType: ValueType.skill,
  valueSubtype: "Endurance",
  type: RuleType.BaseValue,
  scope: RuleScope.General,
  predicate: "rule-endurance-shield-base-predicate",
  value: "rule-endurance-shield-base-value",
});

registerFunction(
  "special-medical-visit-availability",
  FunctionType.SpecialActionAvailability,
  (player) =>
    getField(player, "curHealth") <
    computeEffectiveValue(player, ValueType.maxHealth),
  [FunctionParamType.Player],
);
registerFunction(
  "special-medical-visit-execute",
  FunctionType.SpecialActionExecute,
  (_player) => [{ type: EffectType.Health, amount: 2 }],
  [FunctionParamType.Player],
);
registerFunction(
  "special-use-availability",
  FunctionType.SpecialActionAvailability,
  (_player, item) => getField(item, "use_function") !== "",
  [FunctionParamType.Player, FunctionParamType.Item],
);
registerFunction(
  "special-use-execute",
  FunctionType.SpecialActionExecute,
  (player, item) =>
    invoke<Effect[]>(
      getField(item, "use_function"),
      FunctionType.SpecialActionExecute,
      [player, item],
    ),
  [FunctionParamType.Player, FunctionParamType.Item],
);
registerFunction(
  "special-discard-availability",
  FunctionType.SpecialActionAvailability,
  () => true,
  [FunctionParamType.Player, FunctionParamType.Item],
);
registerFunction(
  "special-discard-execute",
  FunctionType.SpecialActionExecute,
  (_player, item) => [{ type: EffectType.RemoveItems, itemIds: [item.id] }],
  [FunctionParamType.Player, FunctionParamType.Item],
);
registerFunction(
  "special-trade-availability",
  FunctionType.SpecialActionAvailability,
  (_player, entity) => entity.schemaId === "city",
  [FunctionParamType.Player, FunctionParamType.Entity],
);
registerFunction(
  "special-trade-execute",
  FunctionType.SpecialActionExecute,
  (_player) => [{ type: EffectType.Gold, amount: 2 }],
  [FunctionParamType.Player, FunctionParamType.Entity],
);
registerFunction(
  "coke-use-execute",
  FunctionType.SpecialActionExecute,
  (_player, item) => [
    { type: EffectType.RemoveItems, itemIds: [item.id] },
    { type: EffectType.Health, amount: 2 },
  ],
  [FunctionParamType.Player, FunctionParamType.Item],
);
registerFunction(
  "special-wish-execute",
  FunctionType.SpecialActionExecute,
  (player) => {
    const selection: Selection = {
      id: `selection-wish-${Math.random().toString(36).slice(2)}`,
      title: "You Get Your Wish",
      description: "What would you like?",
      choices: [
        { description: "1 gold", data: "gold", index: 0 },
        { description: "1 luck", data: "luck", index: 1 },
        { description: "1 Silk", data: "Silk", index: 2 },
        { description: "1 item", data: "item", index: 3 },
      ],
      minChoices: 0,
      maxChoices: 1,
      callback: "selection-wish-callback",
      implicitEffects: [],
      dirtyEntityIds: [],
    };
    queueActivity(
      player,
      {
        type: "selection",
        selection,
      },
      0,
    );
    return [];
  },
  [FunctionParamType.Player],
);
registerFunction(
  "special-dark-omen-execute",
  FunctionType.SpecialActionExecute,
  () => [
    {
      type: EffectType.CreateFaction,
      name: "Dark Warlord",
      strategy: "warlord",
      level: 1,
    },
  ],
  [FunctionParamType.Player],
);
registerFunction(
  "special-availability-true",
  FunctionType.SpecialActionAvailability,
  () => true,
  [FunctionParamType.Player],
);
registerFunction(
  "special-dark-tidings-execute",
  FunctionType.SpecialActionExecute,
  () => [{ type: EffectType.MoveFaction, factionId: "any" }],
  [FunctionParamType.Player],
);
registerFunction(
  "special-career-change-execute",
  FunctionType.SpecialActionExecute,
  () => [{ type: EffectType.ChangeJob }],
  [FunctionParamType.Player],
);
registerFunction(
  "selection-wish-callback",
  FunctionType.SelectionCallback,
  (_selection, player, choices) => {
    if (choices.length !== 1) {
      const notification = makeNotification(
        "Wish Granted",
        "No selection made",
      );
      queueActivity(player, { type: "notification", notification }, 0);
      return;
    }
    let effects: Effect[] = [];
    switch (choices[0].data) {
      case "gold":
        effects = [{ type: EffectType.Gold, amount: 1 }];
        break;
      case "luck":
        effects = [{ type: EffectType.Luck, amount: 1 }];
        break;
      case "Silk":
        effects = [
          { type: EffectType.Resource, amount: 1, resourceType: "Silk" },
        ];
        break;
      case "item":
        effects = [{ type: EffectType.GainRandomItem, quality: 1 }];
        break;
      default:
        throw new RulesViolation("Unknown wish type");
    }
    applyEffects(player, effects, makeNotification("Wish Granted"));
  },
);

registerFunction(
  "trigger-wasting-disease",
  FunctionType.TriggerCallback,
  (player) => {
    applyEffects(
      player,
      [{ type: EffectType.Health, amount: -1 }],
      makeNotification("The Disease Ravages Your Body"),
    );
  },
  [FunctionParamType.Player],
);
registerFunction(
  "selection-discard-excess-items",
  FunctionType.SelectionCallback,
  (selection: Selection, player: PlayerEntity, choices: SelectionChoice[]) => {
    const itemIds = choices.map((choice) => choice.data as string);
    if (itemIds.length === 0) return;
    applyEffects(
      player,
      [{ type: EffectType.RemoveItems, itemIds }],
      makeNotification(selection.title),
    );
  },
  [
    FunctionParamType.Selection,
    FunctionParamType.Player,
    FunctionParamType.SelectionChoices,
  ],
);
registerFunction(
  "trigger-discard-excess-items",
  FunctionType.TriggerCallback,
  (player) => {
    const itemLimit = 3;
    const inventory = player.inventory as Item[];
    const excess = inventory.length - itemLimit;
    if (excess <= 0) return;
    const selection: Selection = {
      id: `selection-discard-excess-items-${Math.random().toString(36).slice(2)}`,
      title: "Discard Items",
      description: `You must discard down to ${itemLimit} items.`,
      choices: inventory.map((item, index) => ({
        description: item.name,
        data: item.id,
        index,
      })),
      minChoices: excess,
      maxChoices: excess,
      callback: "selection-discard-excess-items",
      implicitEffects: [],
      dirtyEntityIds: [],
    };
    queueActivity(
      player,
      {
        type: "selection",
        selection,
      },
      0,
    );
  },
  [FunctionParamType.Player],
);

// Disable for now, it's extra steps in the UI
// addTrigger({
//   id: "trigger-wasting-disease",
//   name: "Wasting Disease",
//   priority: 0,
//   type: TriggerType.EndOfTurn,
//   callback: "trigger-wasting-disease",
// });
addTrigger({
  id: "trigger-discard-excess-items",
  name: "Discard Excess Items",
  priority: 10,
  type: TriggerType.EndOfTurn,
  callback: "trigger-discard-excess-items",
});

export const specialActions: SpecialActionDefinition[] = [
  {
    id: "medical-visit",
    name: "Medical Visit",
    type: RuleScope.General,
    locations: ["C10"],
    cost: [{ type: EffectType.Gold, amount: -2 }],
    availability: "special-medical-visit-availability",
    execute: "special-medical-visit-execute",
  },
  {
    id: "use",
    name: "Use",
    type: RuleScope.Item,
    cost: [],
    availability: "special-use-availability",
    execute: "special-use-execute",
  },
  {
    id: "discard",
    name: "Discard",
    type: RuleScope.Item,
    cost: [],
    availability: "special-discard-availability",
    execute: "special-discard-execute",
  },
  {
    id: "trade",
    name: "Trade",
    type: RuleScope.NearbyEntity,
    cost: [],
    availability: "special-trade-availability",
    execute: "special-trade-execute",
  },
  {
    id: "wish",
    name: "Wish",
    type: RuleScope.General,
    cost: [],
    availability: "special-availability-true",
    execute: "special-wish-execute",
  },
  {
    id: "dark-omen",
    name: "Dark Omen",
    type: RuleScope.General,
    cost: [],
    availability: "special-availability-true",
    execute: "special-dark-omen-execute",
  },
  {
    id: "dark-tidings",
    name: "Dark Tidings",
    type: RuleScope.General,
    cost: [],
    availability: "special-availability-true",
    execute: "special-dark-tidings-execute",
  },
  {
    id: "career-change",
    name: "Career Change",
    type: RuleScope.General,
    cost: [],
    availability: "special-availability-true",
    execute: "special-career-change-execute",
  },
];

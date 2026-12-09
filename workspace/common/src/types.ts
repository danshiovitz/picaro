import type { Entity, EntityOf } from "./schemas.js";

export type Terrain = { name: string; color: string; icon: string };
export type Region = EntityOf<"region">;
export type AxialPoint = { q: number; r: number };
export type Item = EntityOf<"item">;
export type Condition = EntityOf<"condition">;
export type Hex = EntityOf<"hex">;
export type Token = EntityOf<"token">;
export type Faction = EntityOf<"faction">;
export type FactionAgent = EntityOf<"factionAgent">;
export type FactionLocation = EntityOf<"factionLocation">;
export type PlayerEntity = EntityOf<"player">;
export type PlayerSummary = { id: string; name: string };
export enum FunctionType {
  RulePredicate = "rule_predicate",
  RuleValue = "rule_value",
  SelectionCallback = "selection_callback",
  SpecialActionAvailability = "special_action_availability",
  SpecialActionExecute = "special_action_execute",
  TriggerCallback = "trigger_callback",
  ClockCallback = "clock_callback",
}
export enum FunctionParamType {
  Player = "player",
  Item = "item",
  Entity = "entity",
  Selection = "selection",
  SelectionChoices = "choices",
  Clock = "clock",
  RawData = "rawData",
}
export type SingleValueEntry = { value: number; text: string };
export type AnnotatedValue = {
  finalValue: number;
  baseValue: SingleValueEntry;
  modifierValues: SingleValueEntry[];
};
export type PlayerEntityDto = Omit<
  PlayerEntity,
  "maxHealth" | "maxLuck" | "speed"
> & {
  maxHealth: AnnotatedValue;
  maxLuck: AnnotatedValue;
  speed: AnnotatedValue;
  skills: Record<string, AnnotatedValue>;
};

export enum ClockSegmentFillType {
  Reward = "reward",
  Penalty = "penalty",
  Manual = "manual",
}

export type Clock = {
  id: string;
  name: string;
  owningEntityId: string;
  currentValue: number;
  maxValue: number;
  increment: ClockSegmentFillType;
  decrement: ClockSegmentFillType;
  emptyCallback?: string;
  fullCallback?: string;
};

export type GameData = {
  clocks: Clock[];
  hexes: Hex[];
  terrains: Terrain[];
  regions: Region[];
  resourceTypes: string[];
  elementTypes: string[];
  entities: Entity[];
};
export enum RewardType {
  Gold = "gold",
  Reputation = "reputation",
  Luck = "luck",
  Resource = "resource",
  FreeXp = "free_xp",
  ControlledTeleport = "controlled_teleport",
  GainItem = "gain_item",
  QualityEncounter = "quality_encounter",
  JobUpgrade = "job_upgrade",
  ClockSegment = "clock_segment",
}
export enum PenaltyType {
  Gold = "gold",
  Reputation = "reputation",
  Health = "health",
  Turns = "turns",
  Luck = "luck",
  Resource = "resource",
  RemoveItem = "remove_item",
  RandomTeleport = "random_teleport",
  JobDowngrade = "job_downgrade",
  ClockSegment = "clock_segment",
}
export enum EffectType {
  AddLog = "add_log",
  Gold = "gold",
  Reputation = "reputation",
  Health = "health",
  Turns = "turns",
  Luck = "luck",
  Resource = "resource",
  FreeXp = "free_xp",
  ControlledTeleport = "controlled_teleport",
  SkillXp = "skill_xp",
  RemoveItems = "remove_items",
  GainRandomItem = "gain_random_item",
  RemoveRandomItem = "remove_random_item",
  AddTableauCard = "add_tableau_card",
  RefreshTableau = "refresh_tableau",
  Teleport = "teleport",
  CreateFaction = "create_faction",
  MoveFaction = "move_faction",
  ChangeJob = "change_job",
  ClockSegment = "clock_segment",
}

export type EncounterSkillCheck = { name: string; target: number };
export type PotentialReplacement = {
  weight: number;
  replacement: EncounterTemplate;
};
export type EncounterTemplate = {
  title: string;
  element: string;
  difficulty_mod: number;
  qualityMod?: number;
  specialRewards: RewardType[];
  specialPenalties: PenaltyType[];
  specialCriticalRewards: RewardType[];
  skills: string[];
  potentialReplacements?: PotentialReplacement[];
};

export type Effect =
  | { type: EffectType.Gold; amount: number; annotatedValue?: AnnotatedValue }
  | {
      type: EffectType.Reputation;
      amount: number;
      annotatedValue?: AnnotatedValue;
    }
  | { type: EffectType.Health; amount: number; annotatedValue?: AnnotatedValue }
  | { type: EffectType.Turns; amount: number; annotatedValue?: AnnotatedValue }
  | { type: EffectType.Luck; amount: number; annotatedValue?: AnnotatedValue }
  | {
      type: EffectType.Resource;
      resourceType: string;
      amount: number;
      annotatedValue?: AnnotatedValue;
    }
  | { type: EffectType.FreeXp; amount: number; annotatedValue?: AnnotatedValue }
  | {
      type: EffectType.ControlledTeleport;
      radius: number;
      annotatedValue?: AnnotatedValue;
    }
  | {
      type: EffectType.SkillXp;
      skill: string;
      amount: number;
      newLevel?: number;
      annotatedValue?: AnnotatedValue;
    }
  | {
      type: EffectType.RemoveItems;
      itemIds: string[];
    }
  | {
      type: EffectType.GainRandomItem;
      quality: number;
      itemId?: string;
    }
  | {
      type: EffectType.RemoveRandomItem;
      itemId?: string;
    }
  | {
      type: EffectType.AddTableauCard;
      encounterTemplate?: EncounterTemplate;
      qualityMod?: number;
    }
  | {
      type: EffectType.RefreshTableau;
      qualityMods?: number[];
    }
  | {
      type: EffectType.Teleport;
      radius: number;
      centerHex: string;
      annotatedValue?: AnnotatedValue;
    }
  | {
      type: EffectType.CreateFaction;
      name: string;
      strategy: string;
      level: number;
      factionId?: string;
    }
  | {
      type: EffectType.MoveFaction;
      factionId: string;
    }
  | {
      type: EffectType.ChangeJob;
      name?: string;
      tierModifier?: number;
    }
  | {
      type: EffectType.ClockSegment;
      clockId: string;
      amount: number;
      annotatedValue?: AnnotatedValue;
    }
  | {
      type: EffectType.AddLog;
      level: "major" | "minor" | "detail";
      content: string;
      source: string;
    };

export enum TriggerType {
  EndOfTurn = "end_of_turn",
  Death = "death",
  HexEntered = "hex_entered",
}

export type Trigger = {
  id: string;
  name: string;
  priority: number;
  type: TriggerType;
  callback: string;
};

export type Notification = {
  id: string;
  title: string;
  flavorText?: string;
  hidden: boolean;
  effects: Effect[];
  implicitEffects: Effect[];
  dirtyEntityIds: string[];
};

export type EncounterState =
  "tableau" | "active" | "lost" | "succeeded" | "critical";
export type ActiveEncounterSkillCheck = {
  name: string;
  target: number;
  roll?: number;
  modifier?: AnnotatedValue;
  total?: number;
  success?: boolean;
};
export type TableauCard = {
  id: string;
  title: string;
  element: string;
  factionId?: string;
  location: string;
  difficulty: number;
  qualityMod: number;
  successThreshold: number;
  criticalThreshold?: number;
  failureThreshold: number;
  rewards: RewardType[];
  criticalRewards: RewardType[];
  penalties: PenaltyType[];
  skillSource: string[];
  skillChecks: EncounterSkillCheck[];
};
export type TableauData = { encounters: TableauCard[] };
export enum RuleScope {
  General = "general",
  Item = "item",
  NearbyEntity = "nearby_entity",
}
export type SpecialAction = {
  id: string;
  name: string;
  type: RuleScope;
  locations?: string[];
  cost: Effect[];
};
export type AvailableSpecialAction = SpecialAction & {
  entityId?: string;
  execute?: string;
};
export type SelectionChoice = {
  description: string;
  data: string;
  index: number;
};
export type SelectionBase = {
  id: string;
  title: string;
  description?: string;
  choices: SelectionChoice[];
  minChoices?: number;
  maxChoices?: number;
  useDropdown?: boolean;
  hexSelection?: { originHex: string; radius: number };
  callbackData?: unknown;
  implicitEffects: Effect[];
  dirtyEntityIds: string[];
};
export type ActiveEncounter = {
  id: string;
  disguise?: ActiveEncounter;
  title: string;
  location: string;
  element: string;
  factionId?: string;
  state: EncounterState;
  successThreshold: number;
  criticalThreshold?: number;
  failureThreshold: number;
  difficulty: number;
  qualityMod: number;
  numSuccesses: number;
  numFailures: number;
  nextPenalty?: PenaltyType;
  rewards: RewardType[];
  criticalRewards: RewardType[];
  penalties: PenaltyType[];
  skillChecks: ActiveEncounterSkillCheck[];
  skillSource: string[];
  currentSkillChecks: ActiveEncounterSkillCheck[];
  implicitEffects: Effect[];
  dirtyEntityIds: string[];
};
export type ActivityNextActive<
  SelectionT extends SelectionBase = SelectionBase,
> =
  | { type: "encounter"; encounter: ActiveEncounter }
  | { type: "selection"; selection: SelectionT }
  | { type: "notification"; notification: Notification };

export type SpecialActionRequest = {
  specialActionId: string;
  entityId?: string;
};
export type ActivityResult<SelectionT extends SelectionBase = SelectionBase> =
  Notification;

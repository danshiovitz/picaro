import type {
  ActiveEncounter as CommonActiveEncounter,
  ActiveEncounterSkillCheck as CommonActiveEncounterSkillCheck,
  ActivityNextActive as CommonActivityNextActive,
  Notification as CommonNotification,
  Claim as CommonClaim,
  Condition as CommonCondition,
  EncounterSkillCheck,
  EncounterTemplate,
  Effect,
  GameData as CommonGameData,
  Hex as CommonHex,
  Item as CommonItem,
  Faction as CommonFaction,
  FactionAgent as CommonFactionAgent,
  FactionLocation as CommonFactionLocation,
  AnnotatedValue as CommonAnnotatedValue,
  Token as CommonToken,
  PlayerEntity as CommonPlayerEntity,
  PlayerEntityDto as CommonPlayerEntityDto,
  PlayerSummary as CommonPlayerSummary,
  SingleValueEntry as CommonSingleValueEntry,
  Region as CommonRegion,
  SelectionBase,
  SelectionChoice as CommonSelectionChoice,
  AvailableSpecialAction as CommonAvailableSpecialAction,
  SpecialAction as CommonSpecialAction,
  RuleScope as CommonRuleScope,
  TableauCard as CommonTableauCard,
  TableauData as CommonTableauData,
  Terrain as CommonTerrain,
  Clock as CommonClock,
} from "../../common/src/types.js";
import type { Entity as CommonEntity } from "../../common/src/schemas.js";

export type Entity = CommonEntity;
export type Terrain = CommonTerrain;
export type Region = CommonRegion;
export type Claim = CommonClaim;
export type Item = CommonItem;
export type Condition = CommonCondition;
export type Hex = CommonHex;
export type Token = CommonToken;
export type Faction = CommonFaction;
export type FactionAgent = CommonFactionAgent;
export type FactionLocation = CommonFactionLocation;
export type PlayerEntityDto = CommonPlayerEntityDto;
export type PlayerEntity = PlayerEntityDto;
export type AnnotatedValue = CommonAnnotatedValue;
export type SingleValueEntry = CommonSingleValueEntry;
export type PlayerSummary = CommonPlayerSummary;
export type GameData = CommonGameData;
export type Clock = CommonClock;
export { RewardType, PenaltyType, EffectType } from "../../common/src/types.js";
export type { EncounterSkillCheck, EncounterTemplate, Effect };

export type EncounterState = "active" | "lost" | "succeeded" | "critical";
export type ActiveEncounterSkillCheck = CommonActiveEncounterSkillCheck;
export type TableauCard = CommonTableauCard;
export type TableauData = CommonTableauData;
export type SpecialAction = CommonSpecialAction;
export type AvailableSpecialAction = CommonAvailableSpecialAction;
export { RuleScope } from "../../common/src/types.js";
export type SelectionChoice = CommonSelectionChoice;
export type Selection = SelectionBase;
export type Notification = CommonNotification;
export type ActivityNextActive = CommonActivityNextActive<Selection>;
export type ActiveEncounter = CommonActiveEncounter;

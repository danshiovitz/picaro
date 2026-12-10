import type {
  AnnotatedValue,
  Faction,
  TableauCard,
  TableauData,
} from "../types";
import { EffectType, PenaltyType, RewardType } from "../types";

export interface TableauRenderOptions {
  esc(value: unknown): string;
  renderHexLink(hexName: string): string;
  activeEncounterId: string | null;
  faction?: Faction;
  labelForType(type: string): string;
  renderValue(value: number | AnnotatedValue): string;
}

function outcome(card: TableauCard, label: (type: string) => string) {
  return [
    ...card.rewards.map((x) => `+${label(x)}`),
    ...card.criticalRewards.map((x) => `++${label(x)}`),
    ...card.penalties.map((x) => `-${label(x)}`),
  ].join(", ");
}

function pips(difficulty: number, qualityMod: number) {
  const black = Math.max(0, difficulty - Math.abs(qualityMod));
  const colored = Math.abs(qualityMod);
  const empty = Math.max(0, 5 - difficulty);
  const color =
    qualityMod > 0 ? " positive" : qualityMod < 0 ? " negative" : "";
  return `${'<span class="encounter-pip filled" aria-hidden="true"></span>'.repeat(black)}${Array.from({ length: colored }, () => `<span class="encounter-pip filled${color}" aria-hidden="true"></span>`).join("")}${'<span class="encounter-pip" aria-hidden="true"></span>'.repeat(empty)}`;
}

export function renderTableauCard(
  card: TableauCard,
  skills: Record<string, number | AnnotatedValue> | undefined,
  options: TableauRenderOptions,
) {
  const { esc, faction } = options;
  const checks = card.skillChecks
    .slice(0, 1)
    .map((check) => {
      const value = skills?.[check.name];
      const name =
        value === undefined
          ? esc(check.name)
          : `${esc(check.name)} ${options.renderValue(value)}`;
      return `<p class="encounter-check">${name}</p>`;
    })
    .join("");
  const activeClass =
    card.id === options.activeEncounterId ? " active-tableau-encounter" : "";
  const claim = faction?.claimIcon
    ? `<img class="encounter-faction-claim" src="/images/claims/${esc(faction.claimIcon)}.svg" alt="" title="${esc(faction.name)}" />`
    : "";
  const title = `${card.title}${card.element ? ` (${card.element[0]})` : ""}`;
  return `<article class="play-card encounter-card tableau-encounter${activeClass}" data-encounter-id="${esc(card.id)}"><div class="encounter-header"><div class="encounter-title-row"><span class="encounter-title">${esc(title)}${claim}</span></div><div class="encounter-meta-row"><span class="encounter-location">${options.renderHexLink(card.location)}</span><span class="encounter-ranks">${pips(card.difficulty, card.qualityMod ?? 0)}</span></div></div><div class="play-card-body encounter-body"><p>${esc(outcome(card, options.labelForType))}</p><div class="encounter-spacer"></div>${checks}</div></article>`;
}

export function createTableauPanel(
  root: HTMLElement,
  renderCard: (
    card: TableauCard,
    skills: Record<string, number | AnnotatedValue> | undefined,
  ) => string,
) {
  function render(
    data: TableauData,
    skills: Record<string, number | AnnotatedValue> | undefined,
  ) {
    root.innerHTML = data.encounters
      .map((card) => renderCard(card, skills))
      .join("");
  }
  return { render };
}

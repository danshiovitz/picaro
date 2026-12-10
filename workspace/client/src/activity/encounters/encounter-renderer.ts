import type {
  ActiveEncounter,
  AnnotatedValue,
  EncounterSkillCheck,
  Faction,
  PenaltyType,
  RewardType,
} from "../../types";

export function renderOutcomeLine(
  rewards: RewardType[],
  criticalRewards: RewardType[],
  penalties: PenaltyType[],
  label: (type: string) => string,
) {
  return [
    ...rewards.map((item) => `+${label(item)}`),
    ...criticalRewards.map((item) => `++${label(item)}`),
    ...penalties.map((item) => `-${label(item)}`),
  ].join(", ");
}

export function renderSkillLine(
  check: EncounterSkillCheck,
  skills: Record<string, number | AnnotatedValue> | undefined,
  renderValue: (value: unknown) => string,
  esc: (value: unknown) => string,
  showTarget = true,
) {
  const value = skills?.[check.name];
  const name =
    value === undefined
      ? esc(check.name)
      : `${esc(check.name)} ${renderValue(value)}`;
  return showTarget ? `${name} vs ${esc(check.target)}` : name;
}

export function renderEncounterPreview(cardHtml: string, canAfford: boolean) {
  const disabled = canAfford
    ? ""
    : ' disabled title="You\'re out of turns." aria-disabled="true"';
  return `${cardHtml}<div class="encounter-controls"><button id="encounter-ok" class="card-ok" type="button"${disabled}>OK</button><button id="encounter-cancel" class="card-ok" type="button">Cancel</button></div>`;
}

export function renderDisguisedEncounter(
  title: string,
  esc: (value: unknown) => string,
) {
  return `<article class="play-card notification-card"><h3>${esc(title)}</h3><div class="play-card-body"><p>This encounter is not what it seemed!</p></div></article><div class="notification-controls"><button id="card-ok" class="card-ok" type="button">OK</button></div>`;
}

export function renderActiveEncounterCard(
  card: ActiveEncounter,
  skills: Record<string, number | AnnotatedValue> | undefined,
  faction: Faction | undefined,
  options: {
    esc(value: unknown): string;
    labelForType(type: string): string;
    renderValue(value: unknown): string;
  },
) {
  const nextPenalty = card.nextPenalty
    ? `<p class="encounter-next-penalty">Next penalty: -${options.esc(options.labelForType(card.nextPenalty))}</p>`
    : "";
  const elementSuffix = card.element ? ` (${card.element[0]})` : "";
  const claimIcon = faction?.claimIcon
    ? `<img class="encounter-faction-claim" src="/images/claims/${options.esc(faction.claimIcon)}.svg" alt="" title="${options.esc(faction.name)}" />`
    : "";
  return `<article class="play-card encounter-card active-encounter-card" data-encounter-id="${options.esc(card.id)}"><div class="encounter-header"><div class="encounter-title-row"><span class="encounter-title">${options.esc(card.title + elementSuffix)}${claimIcon}</span></div></div><div class="play-card-body encounter-body"><p>${options.esc(renderOutcomeLine(card.rewards, card.criticalRewards, card.penalties, options.labelForType))}</p><div class="encounter-spacer"></div>${card.currentSkillChecks.map((check) => `<p class="encounter-check">${renderSkillLine(check, skills, options.renderValue, options.esc)}</p>`).join("")}${nextPenalty}</div></article>`;
}

export function renderEncounterSummary(
  card: ActiveEncounter,
  esc: (value: unknown) => string,
) {
  const successes =
    typeof card.numSuccesses === "number"
      ? card.numSuccesses
      : card.skillChecks.filter((check) => check.success).length;
  const failures =
    typeof card.numFailures === "number"
      ? card.numFailures
      : card.skillChecks.length - successes;
  const successThreshold =
    typeof card.successThreshold === "number"
      ? card.successThreshold
      : successes;
  const hasCriticalThreshold = typeof card.criticalThreshold === "number";
  const criticalThreshold = card.criticalThreshold ?? successThreshold;
  const failureThreshold =
    typeof card.failureThreshold === "number"
      ? card.failureThreshold
      : failures;
  const placeholder = "◦";
  const renderSegment = (filled: number, threshold: number) =>
    `${"✅".repeat(filled)}${placeholder.repeat(Math.max(0, threshold - filled))}`;
  const successSegments = [
    renderSegment(Math.min(successes, successThreshold), successThreshold),
  ];
  if (hasCriticalThreshold) {
    const criticalSpan = Math.max(0, criticalThreshold - successThreshold);
    if (criticalSpan > 0)
      successSegments.push(
        renderSegment(
          Math.min(Math.max(successes - successThreshold, 0), criticalSpan),
          criticalSpan,
        ),
      );
    if (successes > criticalThreshold)
      successSegments.push(`✅`.repeat(successes - criticalThreshold));
  } else if (successes > successThreshold) {
    successSegments.push(`✅`.repeat(successes - successThreshold));
  }
  const failureSegments = [
    `${"☠️".repeat(Math.min(failures, failureThreshold))}${placeholder.repeat(Math.max(0, failureThreshold - failures))}`,
  ];
  if (failures > failureThreshold)
    failureSegments.push(`☠️`.repeat(failures - failureThreshold));
  return `<dl class="encounter-summary"><div><dt>Successes</dt><dd>${esc(successSegments.join(" / "))}</dd></div><div><dt>Failures</dt><dd>${esc(failureSegments.join(" / "))}</dd></div></dl>`;
}

export function renderEncounterResults(
  card: ActiveEncounter,
  renderValue: (value: unknown) => string,
  esc: (value: unknown) => string,
) {
  return `<div class="encounter-results">${card.currentSkillChecks.map((check) => `<p class="encounter-result-line">1d10 (${esc(check.roll)}) + ${renderValue(check.modifier)} = ${esc(check.total)} .. ${esc(check.success ? "Success!" : "Failure!")}</p>`).join("")}</div>`;
}

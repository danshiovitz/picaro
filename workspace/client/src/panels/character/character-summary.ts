import type {
  AnnotatedValue,
  AvailableSpecialAction,
  Condition,
  Item,
  PlayerEntity,
} from "../../types";
import { finalValue, renderEntityValue } from "../../ui/formatting";
import {
  renderResources,
  renderInventory,
  renderConditions,
  renderSkills,
  renderExtraFields,
} from "./character-renderers";

interface CharacterPanelOptions {
  root: HTMLElement;
  rerender(): void;
  onToggleSection(key: string): void;
  onHideZeroResources(hidden: boolean): void;
  onHideZeroSkills(hidden: boolean): void;
}

function bindCharacterPanelControls(options: CharacterPanelOptions) {
  options.root
    .querySelectorAll<HTMLButtonElement>("[data-summary-toggle]")
    .forEach((button) => {
      button.addEventListener("click", () => {
        const key = button.dataset.summaryToggle;
        if (key) {
          options.onToggleSection(key);
          options.rerender();
        }
      });
    });
  options.root
    .querySelector<HTMLInputElement>("[data-hide-zero-resources]")
    ?.addEventListener("change", (event) => {
      options.onHideZeroResources((event.target as HTMLInputElement).checked);
      options.rerender();
    });
  options.root
    .querySelector<HTMLInputElement>("[data-hide-zero-skills]")
    ?.addEventListener("change", (event) => {
      options.onHideZeroSkills((event.target as HTMLInputElement).checked);
      options.rerender();
    });
}

export interface CharacterSummaryOptions {
  resourceTypes: string[];
  getSpecialActions(): AvailableSpecialAction[];
  renderSpecialAction(
    action: AvailableSpecialAction,
    options?: { targetHex?: string; targetName?: string; entityId?: string },
  ): string;
  renderHexLink(hexName: string): string;
  esc(value: unknown): string;
}

export function createCharacterSummary(options: CharacterSummaryOptions) {
  let collapsed: Record<string, boolean> = {
    resources: false,
    inventory: false,
    conditions: false,
    skills: false,
    extraFields: false,
  };
  let hideZeroResources = false;
  let hideZeroSkills = false;

  function section(key: string, title: string, body: string) {
    const isCollapsed = collapsed[key];
    return `<section class="summary-section ${isCollapsed ? "collapsed" : "expanded"}" data-summary-section="${options.esc(key)}"><div class="summary-section-header"><span>${options.esc(title)}</span><button class="summary-toggle" type="button" data-summary-toggle="${options.esc(key)}" aria-label="${isCollapsed ? "Expand" : "Collapse"} ${options.esc(title)}">${isCollapsed ? "+" : "−"}</button></div><div class="summary-section-body">${body}</div></section>`;
  }

  function render(target: PlayerEntity) {
    const resourceHtml = renderResources(
      options.resourceTypes,
      target.resources,
      hideZeroResources,
      options.esc,
    );
    const inventoryHtml = renderInventory(
      target.inventory as Item[],
      options.getSpecialActions(),
      {
        esc: options.esc,
        finalValue,
        renderValue: renderEntityValue,
        renderSpecialAction: (action, actionOptions) =>
          options.renderSpecialAction(
            action as AvailableSpecialAction,
            actionOptions,
          ),
      },
    );
    const conditionHtml = renderConditions(
      target.conditions as Condition[],
      options.esc,
    );
    const skillsHtml = renderSkills(
      target.skills,
      target.skill_xp,
      hideZeroSkills,
      {
        esc: options.esc,
        finalValue,
        renderValue: renderEntityValue,
        renderSpecialAction: () => "",
      },
    );
    return `<div class="summary-basic"><div><dd>${options.esc(target.name)}</dd></div><div><dt>Location</dt><dd>${options.renderHexLink(target.location)}</dd></div><div><dt>Job</dt><dd>${options.esc(target.job)}</dd></div><div><dt>Health</dt><dd>${target.curHealth}/${renderEntityValue(target.maxHealth)}</dd></div><div><dt>Luck</dt><dd>${target.curLuck}/${renderEntityValue(target.maxLuck)}</dd></div><div><dt>Speed</dt><dd>${renderEntityValue(target.speed)}</dd></div><div><dt>Gold</dt><dd>${target.gold}</dd></div><div><dt>Reputation</dt><dd>${target.reputation}</dd></div><div><dt>Turns</dt><dd>${target.turns}</dd></div></div>${section("resources", "Resources", `<label class="skills-filter"><input type="checkbox" data-hide-zero-resources${hideZeroResources ? " checked" : ""}/> hide 0 resources</label>${resourceHtml}`)}${section("inventory", "Inventory", inventoryHtml)}${section("conditions", "Conditions", conditionHtml)}${section("skills", "Skills", `<label class="skills-filter"><input type="checkbox" data-hide-zero-skills${hideZeroSkills ? " checked" : ""}/> hide 0 skills</label>${skillsHtml}`)}${section("extraFields", "Additional Fields", renderExtraFields(target, options.esc, renderEntityValue))}`;
  }

  function mount(
    root: HTMLElement,
    target: PlayerEntity,
    rerender: () => void,
  ) {
    root.innerHTML = render(target);
    bindCharacterPanelControls({
      root,
      rerender,
      onToggleSection(key) {
        collapsed = { ...collapsed, [key]: !collapsed[key] };
      },
      onHideZeroResources(value) {
        hideZeroResources = value;
      },
      onHideZeroSkills(value) {
        hideZeroSkills = value;
      },
    });
  }

  return { render, mount };
}

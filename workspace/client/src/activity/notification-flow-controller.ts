import type { Entity, Notification } from "../types";
import type { GameStore } from "../cache/game-store";
import { renderActivityLines } from "../rules/effect-formatting";

export function renderNotificationCard(
  title: string,
  lines: string[],
  esc: (value: unknown) => string,
) {
  return `<article class="play-card notification-card"><h3>${esc(title)}</h3><div class="play-card-body">${lines.map((line) => `<p>${line}</p>`).join("")}</div></article><div class="notification-controls"><button id="card-ok" class="card-ok" type="button">OK</button></div>`;
}

export function renderActivityError(
  message: string,
  esc: (value: unknown) => string,
) {
  return `<article class="play-card error-card"><h3>Error</h3><div class="play-card-body"><p>${esc(message)}</p></div></article><button id="card-ok" class="card-ok" type="button">OK</button>`;
}

function bindNotificationControls(root: ParentNode, onAcknowledge: () => void) {
  root.querySelector("#card-ok")?.addEventListener("click", onAcknowledge);
}

export interface NotificationFlowOptions {
  root: HTMLElement;
  store: GameStore;
  itemNameCache: Map<string, string>;
  getEntity(id: string): Promise<Entity>;
  getItem(id: string): Promise<{ id: string; name: string }>;
  renderCard(title: string, lines: string[]): string;
  show(html: string, blocksControls: boolean): void;
  acknowledge(id: string, dirtyEntityIds?: string[]): Promise<void>;
}

export function createNotificationFlowController(
  options: NotificationFlowOptions,
) {
  async function entityName(entityId: string): Promise<string | undefined> {
    const cachedEntity = options.store.entity<Entity>(entityId);
    if (
      cachedEntity &&
      "name" in cachedEntity &&
      typeof cachedEntity.name === "string"
    )
      return cachedEntity.name;
    const cachedName = options.itemNameCache.get(entityId);
    if (cachedName) return cachedName;
    try {
      const entity = await options.getEntity(entityId);
      if ("name" in entity && typeof entity.name === "string")
        return entity.name;
    } catch {}
    try {
      const item = await options.getItem(entityId);
      options.itemNameCache.set(entityId, item.name);
      return item.name;
    } catch {
      return undefined;
    }
  }

  async function show(notification: Notification) {
    if (notification.hidden) {
      await options.acknowledge(
        notification.id,
        notification.dirtyEntityIds ?? [],
      );
      return;
    }
    const lines = await renderActivityLines(notification, entityName);
    options.show(
      options.renderCard(notification.title ?? "Results", lines),
      true,
    );
    bindNotificationControls(options.root, () => {
      void options.acknowledge(notification.id);
    });
  }

  return { show };
}

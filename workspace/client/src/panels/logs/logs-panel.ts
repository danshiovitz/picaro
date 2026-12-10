import type { ApiClient } from "../../api/api-client";
import type { GameStore } from "../../cache/game-store";
import { buildLogQuery } from "./logs-query";

export type ClientLogLine = {
  id: number;
  timestamp: number;
  level: "major" | "minor" | "detail";
  content: string;
  source: string;
};

function esc(value: unknown) {
  return String(value).replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ]!,
  );
}

export interface LogsPanelOptions {
  api: ApiClient;
  store: GameStore;
  search: HTMLFormElement;
  recent: HTMLElement;
  results: HTMLElement;
  onOpenSource(sourceId: string): void;
}

export function createLogsPanel(options: LogsPanelOptions) {
  const { api, store, search, recent, results } = options;

  function formatTimestamp(timestamp: number) {
    const date = new Date(timestamp);
    const now = new Date();
    const today =
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate();
    return today ? date.toLocaleTimeString() : date.toLocaleString();
  }

  function render(lines: ClientLogLine[], target: HTMLElement, paged = false) {
    target.innerHTML = lines.length
      ? `<ul class="log-list">${lines
          .map((line) => {
            const source = store.entity(line.source);
            const name = source?.name ?? line.source;
            const sourceHtml =
              source?.schemaId === "player"
                ? `<a href="#" class="encyclopedia-link" data-log-source-id="${esc(source.id)}">${esc(name)}</a>`
                : esc(name);
            return `<li class="log-line log-${esc(line.level)}"><time>${esc(formatTimestamp(line.timestamp))}</time> <b>${sourceHtml}</b> ${esc(line.content)}</li>`;
          })
          .join(
            "",
          )}</ul>${paged && lines.length ? `<div class="log-pages"><a href="#" data-log-page="newer"${lines[0].id === 1 ? " class=disabled" : ""}>Newer</a> <a href="#" data-log-page="older">Older</a></div>` : ""}`
      : `<p class="encyclopedia-empty">None</p>`;

    target
      .querySelectorAll<HTMLAnchorElement>("[data-log-source-id]")
      .forEach((link) => {
        link.addEventListener("click", (event) => {
          event.preventDefault();
          const id = link.dataset.logSourceId;
          if (id) options.onOpenSource(id);
        });
      });
    target
      .querySelectorAll<HTMLAnchorElement>("[data-log-page]")
      .forEach((link) => {
        link.addEventListener("click", (event) => {
          event.preventDefault();
          if (!lines.length) return;
          const direction = link.dataset.logPage;
          if (direction === "older")
            void load(true, { maxId: lines[lines.length - 1].id - 1 });
          if (direction === "newer")
            void load(true, { minId: lines[0].id + 1 });
        });
      });
  }

  async function load(
    paged = false,
    page: { maxId?: number; minId?: number } = {},
  ) {
    const params = buildLogQuery(search, { count: 100, ...page });
    try {
      render(
        await api.get<ClientLogLine[]>(`/api/logs?${params}`),
        results,
        paged,
      );
    } catch (error) {
      results.textContent = String(error);
    }
  }

  async function loadRecent() {
    try {
      render(await api.get<ClientLogLine[]>("/api/logs?count=5"), recent);
    } catch (error) {
      console.error(error);
    }
  }

  search.addEventListener("submit", (event) => {
    event.preventDefault();
    void load();
  });
  void loadRecent();
  const interval = window.setInterval(() => void loadRecent(), 2000);

  return {
    load,
    loadRecent,
    dispose() {
      window.clearInterval(interval);
    },
  };
}

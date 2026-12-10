import { createApiClient } from "./api/api-client";
import { createApp } from "./app/app";

const root = document.querySelector<HTMLElement>("#app");
const playerRef = {
  value: new URL(window.location.href).searchParams.get("player") ?? "",
};
const api = createApiClient({
  getPlayerId: () => playerRef.value,
});

window.addEventListener("error", (event) => {
  console.error("[client error]", event.error ?? event.message);
  if (event.error instanceof Error && event.error.stack)
    console.error(event.error.stack);
});
window.addEventListener("unhandledrejection", (event) => {
  console.error("[client unhandledrejection]", event.reason);
  if (event.reason instanceof Error && event.reason.stack)
    console.error(event.reason.stack);
});

async function start() {
  if (!root) throw new Error("Application root #app was not found");
  try {
    const app = await createApp({ api, root, playerRef });
    await app.start();
  } catch (err) {
    console.error("[client bootstrap] Failed to load game data");
    console.error(err instanceof Error ? (err.stack ?? err) : err);
    root.innerHTML = `<main style="padding:24px"><h2>Unable to load game data</h2><p>${err instanceof Error ? err.message : String(err)}</p><p>Check that the API server is running on port 3001.</p></main>`;
  }
}

void start();

import { hydrateEntity } from "../entity";
import type { ApiClient } from "../api/api-client";
import { createGameApi } from "../api/game-api";
import type {
  AvailableSpecialAction,
  PlayerEntity,
  TableauData,
} from "../types";
import { GameStore } from "../cache/game-store";

export interface InitialAppData {
  store: GameStore;
  player: PlayerEntity;
  tableau: TableauData;
  specialActions: AvailableSpecialAction[];
  playerId: string;
}

/** Loads the small, stable data set needed before the feature panels can mount. */
export async function loadInitialData(
  api: ApiClient,
  playerRef: { value: string },
): Promise<InitialAppData> {
  const gameApi = createGameApi(api);
  const game = await gameApi.getGame();
  const store = new GameStore(game);
  if (!playerRef.value || !store.playerIds.includes(playerRef.value)) {
    playerRef.value = store.playerIds[0] ?? "";
    if (!playerRef.value) throw new Error("No players available");
    const url = new URL(window.location.href);
    url.searchParams.set("player", playerRef.value);
    history.replaceState(null, "", url);
  }
  const [playerRaw, tableau, specialActions] = await Promise.all([
    gameApi.getPlayer(playerRef.value),
    gameApi.getTableau(),
    gameApi.getSpecialActions(playerRef.value),
  ]);
  return {
    store,
    player: hydrateEntity(playerRaw),
    tableau,
    specialActions,
    playerId: playerRef.value,
  };
}

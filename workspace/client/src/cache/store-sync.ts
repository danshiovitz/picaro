import { hydrateEntity } from "../entity";
import type { Entity, GameData, PlayerEntity, TableauData } from "../types";
import { GameStore } from "./game-store";
import type { ApiClient } from "../api/api-client";

export interface RefreshResult {
  player: PlayerEntity;
  game?: GameData;
  tableau: TableauData;
}

/** Coordinates server refreshes without exposing cache mutation to UI features. */
export class StoreSynchronizer {
  constructor(
    private readonly store: GameStore,
    private readonly api: ApiClient,
    private readonly playerId: () => string,
  ) {}

  async refresh(dirtyEntityIds: string[] = []): Promise<RefreshResult> {
    const [rawPlayer, tableau] = await Promise.all([
      this.api.get<Entity>(
        `/api/entities/${encodeURIComponent(this.playerId())}`,
        20,
      ),
      this.api.get<TableauData>("/api/tableau", 20),
    ]);
    const player = hydrateEntity(rawPlayer) as unknown as PlayerEntity;
    let game: GameData | undefined;
    if (dirtyEntityIds.length) {
      // TODO: Replace this full game refresh with targeted dirty-entity requests
      // once the API exposes an efficient batch endpoint. Keep the current
      // behavior for now so all derived indexes remain correct.
      game = await this.api.get<GameData>("/api/game", 20);
      this.store.replaceGame(game);
    }
    return { player, game, tableau };
  }
}

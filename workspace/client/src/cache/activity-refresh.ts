import { entityEntries, getField, setField } from "../entity";
import type { GameData, PlayerEntity, TableauData } from "../types";
import type { GameStore } from "./game-store";
import type { StoreSynchronizer } from "./store-sync";

export interface ActivityRefreshOptions {
  synchronizer: StoreSynchronizer;
  store: GameStore;
  player: PlayerEntity;
  itemNameCache: Map<string, string>;
  onGame(game: GameData): void;
  onTableau(tableau: TableauData): void;
  onSpecialActions(): Promise<void>;
  onRerender(): void;
}

export function createActivityRefresh(options: ActivityRefreshOptions) {
  return async function refresh(
    previousLocation = options.player.location,
    dirtyEntityIds: string[] = [],
  ) {
    const refreshed = await options.synchronizer.refresh(dirtyEntityIds);
    for (const [key, value] of entityEntries(refreshed.player)) {
      setField(options.player, key as keyof PlayerEntity, value as never);
    }
    for (const item of getField(refreshed.player, "inventory"))
      options.itemNameCache.set(item.id, item.name);
    if (refreshed.player.location !== previousLocation)
      options.store.moveToken(
        options.player.id,
        previousLocation,
        refreshed.player.location,
      );
    if (refreshed.game) options.onGame(refreshed.game);
    options.onTableau(refreshed.tableau);
    await options.onSpecialActions();
    options.onRerender();
  };
}

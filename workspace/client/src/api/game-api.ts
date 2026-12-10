import type { ApiClient } from "./api-client";
import type {
  AvailableSpecialAction,
  GameData,
  PlayerEntity,
  TableauData,
  Entity,
} from "../types";

export function createGameApi(api: ApiClient) {
  return {
    getGame: () => api.get<GameData>("/api/game", 20),
    getPlayer: (id: string) =>
      api.get<PlayerEntity>(
        `/api/entities/${encodeURIComponent(id)}?player=${encodeURIComponent(id)}`,
        20,
      ),
    getTableau: () => api.get<TableauData>("/api/tableau", 20),
    getSpecialActions: (id: string) =>
      api.get<AvailableSpecialAction[]>(
        `/api/entities/${encodeURIComponent(id)}/special_actions`,
        20,
      ),
    getEntity: (id: string) =>
      api.get<Entity>(`/api/entities/${encodeURIComponent(id)}`, 20),
    getItem: (id: string) =>
      api.get<{ id: string; name: string }>(
        `/api/items/${encodeURIComponent(id)}`,
        20,
      ),
  };
}

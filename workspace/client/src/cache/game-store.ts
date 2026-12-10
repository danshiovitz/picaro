import { hydrateEntity } from "../entity";
import type { Clock, Entity, GameData, Hex, Region, Token } from "../types";
import { SCHEMAS, schemaExtends } from "@common/schemas.js";

/** Central game cache. Collections are exposed read-only; replacement happens
 * through store operations so indexes cannot drift from the snapshot. */
export class GameStore {
  private gameData: GameData;
  private terrainsByName = new Map<string, GameData["terrains"][number]>();
  private entitiesById = new Map<string, Entity>();
  private hexesByName = new Map<string, Hex>();
  private regionsById = new Map<string, GameData["regions"][number]>();
  private tokenIdsByHex = new Map<string, string[]>();
  private playerIdList: string[] = [];
  private tokenIdList: string[] = [];
  private clocksById = new Map<string, Clock>();

  get data(): GameData {
    return this.gameData;
  }
  get terrains(): ReadonlyMap<string, GameData["terrains"][number]> {
    return this.terrainsByName;
  }
  get entities(): ReadonlyMap<string, Entity> {
    return this.entitiesById;
  }
  get hexes(): ReadonlyMap<string, Hex> {
    return this.hexesByName;
  }
  get regions(): ReadonlyMap<string, GameData["regions"][number]> {
    return this.regionsById;
  }
  get hexTokens(): ReadonlyMap<string, string[]> {
    return this.tokenIdsByHex;
  }
  get playerIds(): readonly string[] {
    return this.playerIdList;
  }
  get tokenIds(): readonly string[] {
    return this.tokenIdList;
  }
  get clocks(): ReadonlyMap<string, Clock> {
    return this.clocksById;
  }

  constructor(data: GameData) {
    this.gameData = data;
    data.clocks.forEach((clock) => this.clocksById.set(clock.id, clock));
    data.terrains.forEach((terrain) =>
      this.terrainsByName.set(terrain.name, terrain),
    );
    for (const rawEntity of data.entities) {
      const entity = hydrateEntity(rawEntity);
      if (entity.schemaId === "hex")
        this.hexesByName.set(entity.name, entity as Hex);
      else if (entity.schemaId === "region")
        this.regionsById.set(entity.id, entity as Region);
      else {
        this.entitiesById.set(entity.id, entity);
        if (entity.schemaId === "player") this.playerIdList.push(entity.id);
        if (schemaExtends(SCHEMAS, entity.schemaId, "token"))
          this.tokenIdList.push(entity.id);
      }
    }
    for (const tokenId of this.tokenIdList) {
      const token = this.entitiesById.get(tokenId) as Token;
      if (!token || !this.hexesByName.has(token.location)) continue;
      const ids = this.tokenIdsByHex.get(token.location) ?? [];
      ids.push(token.id);
      this.tokenIdsByHex.set(token.location, ids);
    }
  }

  replaceGame(data: GameData, preserveEntity?: Entity): void {
    const replacement = new GameStore(data);
    this.gameData = replacement.gameData;
    this.terrainsByName = replacement.terrainsByName;
    this.entitiesById = replacement.entitiesById;
    this.hexesByName = replacement.hexesByName;
    this.regionsById = replacement.regionsById;
    this.tokenIdsByHex = replacement.tokenIdsByHex;
    this.playerIdList = replacement.playerIdList;
    this.tokenIdList = replacement.tokenIdList;
    this.clocksById = replacement.clocksById;
    if (preserveEntity) this.updateEntity(preserveEntity);
  }

  updateEntity(entity: Entity): void {
    this.entitiesById.set(entity.id, entity);
    if (entity.schemaId === "player" && !this.playerIdList.includes(entity.id))
      this.playerIdList.push(entity.id);
    if (schemaExtends(SCHEMAS, entity.schemaId, "token")) {
      const token = entity as Token;
      if (!this.tokenIdList.includes(token.id)) this.tokenIdList.push(token.id);
      const ids = this.tokenIdsByHex.get(token.location) ?? [];
      if (!ids.includes(token.id)) ids.push(token.id);
      this.tokenIdsByHex.set(token.location, ids);
    }
  }

  entity<T extends Entity = Entity>(id: string): T | undefined {
    return this.entitiesById.get(id) as T | undefined;
  }
  getEntity<T extends Entity = Entity>(id: string): T | undefined {
    return this.entity<T>(id);
  }
  getHex(name: string): Hex | undefined {
    return this.hexesByName.get(name);
  }
  getRegion(id: string): GameData["regions"][number] | undefined {
    return this.regionsById.get(id);
  }
  getTokensAtHex(name: string): Token[] {
    return this.tokensForHex(name) as Token[];
  }

  tokensForHex(name: string): Entity[] {
    return (this.tokenIdsByHex.get(name) ?? [])
      .map((id) => this.entitiesById.get(id))
      .filter((entity): entity is Entity => Boolean(entity));
  }

  moveToken(id: string, fromHex: string, toHex: string): void {
    const entity = this.entitiesById.get(id) as Token | undefined;
    if (!entity) {
      console.error("Can't find token to move:", id);
      return;
    }
    entity.location = toHex;
    const fromTokens = this.tokenIdsByHex.get(fromHex);
    if (fromTokens) {
      const remaining = fromTokens.filter((tokenId) => tokenId !== id);
      if (remaining.length) this.tokenIdsByHex.set(fromHex, remaining);
      else this.tokenIdsByHex.delete(fromHex);
    }
    const toTokens = this.tokenIdsByHex.get(toHex) ?? [];
    if (!toTokens.includes(id)) toTokens.push(id);
    this.tokenIdsByHex.set(toHex, toTokens);
  }

  fullHex(name: string) {
    const hex = this.hexesByName.get(name);
    return (
      hex && {
        ...hex,
        terrainObj: this.terrainsByName.get(hex.terrain),
        regionObj: this.regionsById.get(hex.region_id),
        tokenObjs: (this.tokenIdsByHex.get(name) ?? [])
          .map((id) => this.entitiesById.get(id))
          .filter((entity): entity is NonNullable<typeof entity> =>
            Boolean(entity),
          ),
      }
    );
  }
}

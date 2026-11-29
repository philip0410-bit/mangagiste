import { localDb } from '../../db/localDb';
import { cacheDb } from '../../db/cacheDb';
import { Collectible, CollectibleType } from '../../types';

// Version locale (sans serveur) : voir mangaRepository.

function toSummary(c: Collectible): Collectible {
  return { ...c, images: c.images.slice(0, 1), illustrations: undefined, videos: undefined, description: undefined, imgSig: undefined };
}

async function listByType(userId: string, type: CollectibleType): Promise<Collectible[]> {
  return localDb.collectibles.where('[userId+type]').equals([userId, type]).toArray();
}

export const collectibleRepository = {
  async getAllForUserAndType(userId: string, type: CollectibleType): Promise<Collectible[]> {
    return listByType(userId, type);
  },

  async getSummaryForUserAndType(userId: string, type: CollectibleType): Promise<Collectible[]> {
    return (await listByType(userId, type)).map(toSummary);
  },

  async getCached(userId: string, type: CollectibleType): Promise<Collectible[]> {
    try {
      return await cacheDb.collectibles.where('userId').equals(userId).and((c) => c.type === type).toArray();
    } catch {
      return [];
    }
  },

  async saveCache(userId: string, type: CollectibleType, items: Collectible[]): Promise<void> {
    try {
      await cacheDb.transaction('rw', cacheDb.collectibles, async () => {
        await cacheDb.collectibles.where('userId').equals(userId).and((c) => c.type === type).delete();
        if (items.length > 0) await cacheDb.collectibles.bulkPut(items);
      });
    } catch (e) {
      console.warn('Copie de la liste impossible (pas bloquant) :', e);
    }
  },

  async getById(id: number): Promise<Collectible | undefined> {
    return localDb.collectibles.get(id);
  },

  async countForUserAndType(userId: string, type: CollectibleType): Promise<number> {
    return localDb.collectibles.where('[userId+type]').equals([userId, type]).count();
  },

  async countAllTypesForUser(userId: string, types: CollectibleType[]): Promise<Record<string, number>> {
    const entries = await Promise.all(
      types.map(async (type) => [type, await this.countForUserAndType(userId, type)] as const)
    );
    return Object.fromEntries(entries);
  },

  async add(item: Collectible): Promise<number> {
    const { id: _ignored, ...data } = item as any;
    const id = (await localDb.collectibles.add(data)) as number;
    cacheDb.collectibles.put({ ...toSummary(item), id }).catch(() => {});
    return id;
  },

  async update(id: number, changes: Partial<Collectible>): Promise<void> {
    const { id: _ignored, ...rest } = changes as any;
    await localDb.collectibles.update(id, rest);
    const full = await localDb.collectibles.get(id);
    if (full) cacheDb.collectibles.put(toSummary(full)).catch(() => {});
  },

  async delete(id: number): Promise<void> {
    await localDb.collectibles.delete(id);
    cacheDb.collectibles.delete(id).catch(() => {});
  },

  async bulkAdd(items: Collectible[]): Promise<void> {
    if (items.length === 0) return;
    const rows = items.map((c) => {
      const { id: _ignored, ...data } = c as any;
      return data as Collectible;
    });
    await localDb.collectibles.bulkAdd(rows);
  },
};

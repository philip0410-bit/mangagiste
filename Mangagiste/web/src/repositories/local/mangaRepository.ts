import { localDb } from '../../db/localDb';
import { cacheDb } from '../../db/cacheDb';
import { Manga } from '../../types';
import { computeCoverImage } from '../../utils/mangaCover';

// Version locale (sans serveur) : mêmes fonctions que la version cloud,
// mais les données sont dans la base de l'appareil (IndexedDB).

function toSummary(m: Manga): Manga {
  return {
    ...m,
    volumes: [],
    memo: '',
    coverImage: computeCoverImage(m.volumes || [], m.coverVolumeNumero, m.coverImageIndex),
    volumesCount: (m.volumes || []).length,
    imgSig: undefined,
  };
}

async function ensureSummary(userId: string): Promise<void> {
  const [total, summaries] = await Promise.all([
    localDb.mangas.where('userId').equals(userId).count(),
    cacheDb.mangaSummary.where('userId').equals(userId).count(),
  ]);
  if (total === summaries) return;
  // Liste allégée absente ou périmée : on la reconstruit, un manga à la fois
  await cacheDb.mangaSummary.where('userId').equals(userId).delete();
  const batch: Manga[] = [];
  await localDb.mangas
    .where('userId')
    .equals(userId)
    .each((m) => {
      batch.push(toSummary(m));
    });
  if (batch.length > 0) await cacheDb.mangaSummary.bulkPut(batch);
}

export const mangaRepository = {
  isSummaryColumnsMissing(): boolean {
    return false;
  },

  async getAllForUser(userId: string): Promise<Manga[]> {
    return localDb.mangas.where('userId').equals(userId).toArray();
  },

  async getAllForUserSummary(userId: string): Promise<Manga[]> {
    await ensureSummary(userId);
    return cacheDb.mangaSummary.where('userId').equals(userId).toArray();
  },

  async getCachedSummary(userId: string): Promise<Manga[]> {
    try {
      return await cacheDb.mangaSummary.where('userId').equals(userId).toArray();
    } catch {
      return [];
    }
  },

  async saveSummaryCache(userId: string, mangas: Manga[]): Promise<void> {
    try {
      await cacheDb.transaction('rw', cacheDb.mangaSummary, async () => {
        await cacheDb.mangaSummary.where('userId').equals(userId).delete();
        if (mangas.length > 0) await cacheDb.mangaSummary.bulkPut(mangas);
      });
    } catch (e) {
      console.warn('Copie de la liste impossible (pas bloquant) :', e);
    }
  },

  async getById(id: number): Promise<Manga | undefined> {
    return localDb.mangas.get(id);
  },

  async count(userId: string): Promise<number> {
    return localDb.mangas.where('userId').equals(userId).count();
  },

  async add(manga: Manga): Promise<number> {
    const { id: _ignored, ...data } = manga as any;
    const id = (await localDb.mangas.add(data)) as number;
    await cacheDb.mangaSummary.put({ ...toSummary({ ...manga, id }), id }).catch(() => {});
    return id;
  },

  async update(id: number, changes: Partial<Manga>): Promise<void> {
    const { id: _ignored, ...rest } = changes as any;
    await localDb.mangas.update(id, rest);
    const full = await localDb.mangas.get(id);
    if (full) await cacheDb.mangaSummary.put(toSummary(full)).catch(() => {});
  },

  async delete(id: number): Promise<void> {
    await localDb.mangas.delete(id);
    await cacheDb.mangaSummary.delete(id).catch(() => {});
  },

  async bulkAdd(mangas: Manga[]): Promise<void> {
    if (mangas.length === 0) return;
    const rows = mangas.map((m) => {
      const { id: _ignored, ...data } = m as any;
      return data as Manga;
    });
    await localDb.mangas.bulkAdd(rows);
    // La liste allégée est reconstruite à la prochaine lecture
    const userIds = [...new Set(rows.map((r) => r.userId))];
    for (const u of userIds) await cacheDb.mangaSummary.where('userId').equals(u).delete();
  },
};

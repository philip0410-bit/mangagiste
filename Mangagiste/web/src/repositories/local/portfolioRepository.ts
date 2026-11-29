import { localDb } from '../../db/localDb';
import { cacheDb } from '../../db/cacheDb';
import { PortfolioProfile, PortfolioWork } from '../../types';

// Version locale (sans serveur) : voir mangaRepository.

function workSummary(w: PortfolioWork): PortfolioWork {
  return { ...w, images: w.images.slice(0, 1), imgSig: undefined };
}

export const portfolioRepository = {
  async getAllProfilesForUser(userId: string): Promise<PortfolioProfile[]> {
    return localDb.portfolioProfiles.where('userId').equals(userId).toArray();
  },

  async getCachedProfiles(userId: string): Promise<PortfolioProfile[]> {
    try {
      return await cacheDb.portfolioProfiles.where('userId').equals(userId).toArray();
    } catch {
      return [];
    }
  },

  async saveProfilesCache(userId: string, profiles: PortfolioProfile[]): Promise<void> {
    try {
      await cacheDb.transaction('rw', cacheDb.portfolioProfiles, async () => {
        await cacheDb.portfolioProfiles.where('userId').equals(userId).delete();
        if (profiles.length > 0) await cacheDb.portfolioProfiles.bulkPut(profiles);
      });
    } catch (e) {
      console.warn('Copie impossible (pas bloquant) :', e);
    }
  },

  async getCachedProfile(id: number): Promise<PortfolioProfile | undefined> {
    try {
      return await cacheDb.portfolioProfiles.get(id);
    } catch {
      return undefined;
    }
  },

  async getCachedWorks(portfolioId: number): Promise<PortfolioWork[]> {
    try {
      return await cacheDb.portfolioWorks.where('portfolioId').equals(portfolioId).toArray();
    } catch {
      return [];
    }
  },

  async saveWorksCache(portfolioId: number, works: PortfolioWork[]): Promise<void> {
    try {
      await cacheDb.transaction('rw', cacheDb.portfolioWorks, async () => {
        await cacheDb.portfolioWorks.where('portfolioId').equals(portfolioId).delete();
        if (works.length > 0) await cacheDb.portfolioWorks.bulkPut(works);
      });
    } catch (e) {
      console.warn('Copie impossible (pas bloquant) :', e);
    }
  },

  async getWorkCountsForUser(userId: string): Promise<Record<number, number>> {
    const counts: Record<number, number> = {};
    await localDb.portfolioWorks
      .where('userId')
      .equals(userId)
      .each((w) => {
        counts[w.portfolioId] = (counts[w.portfolioId] || 0) + 1;
      });
    return counts;
  },

  async getProfileById(id: number): Promise<PortfolioProfile | undefined> {
    return localDb.portfolioProfiles.get(id);
  },

  async addProfile(profile: PortfolioProfile): Promise<number> {
    const { id: _ignored, ...data } = profile as any;
    const id = (await localDb.portfolioProfiles.add(data)) as number;
    cacheDb.portfolioProfiles.put({ ...profile, id }).catch(() => {});
    return id;
  },

  async updateProfile(id: number, changes: Partial<PortfolioProfile>): Promise<void> {
    const { id: _ignored, ...rest } = changes as any;
    await localDb.portfolioProfiles.update(id, rest);
    const full = await localDb.portfolioProfiles.get(id);
    if (full) cacheDb.portfolioProfiles.put(full).catch(() => {});
  },

  async deleteProfile(id: number): Promise<void> {
    await localDb.portfolioWorks.where('portfolioId').equals(id).delete();
    await localDb.portfolioProfiles.delete(id);
    cacheDb.portfolioProfiles.delete(id).catch(() => {});
    cacheDb.portfolioWorks.where('portfolioId').equals(id).delete().catch(() => {});
  },

  async countProfilesForUser(userId: string): Promise<number> {
    return localDb.portfolioProfiles.where('userId').equals(userId).count();
  },

  async getAllWorksForPortfolio(portfolioId: number): Promise<PortfolioWork[]> {
    return localDb.portfolioWorks.where('portfolioId').equals(portfolioId).toArray();
  },

  async getWorksSummaryForPortfolio(portfolioId: number): Promise<PortfolioWork[]> {
    return (await localDb.portfolioWorks.where('portfolioId').equals(portfolioId).toArray()).map(workSummary);
  },

  async getWorkById(id: number): Promise<PortfolioWork | undefined> {
    return localDb.portfolioWorks.get(id);
  },

  async countWorksForPortfolio(portfolioId: number): Promise<number> {
    return localDb.portfolioWorks.where('portfolioId').equals(portfolioId).count();
  },

  async countAllWorksForUser(userId: string): Promise<number> {
    return localDb.portfolioWorks.where('userId').equals(userId).count();
  },

  async addWork(work: PortfolioWork): Promise<number> {
    const { id: _ignored, ...data } = work as any;
    const id = (await localDb.portfolioWorks.add(data)) as number;
    cacheDb.portfolioWorks.put({ ...workSummary(work), id }).catch(() => {});
    return id;
  },

  async updateWork(id: number, changes: Partial<PortfolioWork>): Promise<void> {
    const { id: _ignored, ...rest } = changes as any;
    await localDb.portfolioWorks.update(id, rest);
    const full = await localDb.portfolioWorks.get(id);
    if (full) cacheDb.portfolioWorks.put(workSummary(full)).catch(() => {});
  },

  async deleteWork(id: number): Promise<void> {
    await localDb.portfolioWorks.delete(id);
    cacheDb.portfolioWorks.delete(id).catch(() => {});
  },
};

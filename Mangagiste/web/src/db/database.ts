import Dexie, { Table } from 'dexie';
import { User, Manga, Collectible, PortfolioProfile, PortfolioWork } from '../types';

export class MangagisteDB extends Dexie {
  users!: Table<User>;
  mangas!: Table<Manga>;
  collectibles!: Table<Collectible>;
  portfolioProfile!: Table<PortfolioProfile>;
  portfolioWorks!: Table<PortfolioWork>;

  constructor() {
    super('MangagisteDB');

    this.version(1).stores({
      users: '++id, email, username',
      mangas: '++id, userId, [userId+complet], createdAt, updatedAt',
    });

    // v2 : ajout des autres collections (figurines, DVD, CD/vinyles)
    this.version(2).stores({
      users: '++id, email, username',
      mangas: '++id, userId, [userId+complet], createdAt, updatedAt',
      collectibles: '++id, userId, type, [userId+type], createdAt, updatedAt',
    });

    // v3 : ajout du portfolio (profil artiste + œuvres)
    this.version(3).stores({
      users: '++id, email, username',
      mangas: '++id, userId, [userId+complet], createdAt, updatedAt',
      collectibles: '++id, userId, type, [userId+type], createdAt, updatedAt',
      portfolioProfile: '++id, userId',
      portfolioWorks: '++id, userId, createdAt, updatedAt',
    });

    // v4 : plusieurs portfolios possibles par utilisateur (une activité créative
    // = un portfolio), les œuvres se rattachent désormais à un portfolio précis
    this.version(4).stores({
      users: '++id, email, username',
      mangas: '++id, userId, [userId+complet], createdAt, updatedAt',
      collectibles: '++id, userId, type, [userId+type], createdAt, updatedAt',
      portfolioProfile: '++id, userId',
      portfolioWorks: '++id, userId, portfolioId, createdAt, updatedAt',
    }).upgrade(async (tx) => {
      // Les profils créés avant cette version n'avaient pas de createdAt.
      const profilesNeedingDate = await tx.table('portfolioProfile').toArray();
      for (const p of profilesNeedingDate) {
        if (!(p as any).createdAt) {
          await tx.table('portfolioProfile').update((p as any).id, { createdAt: (p as any).updatedAt || new Date() });
        }
      }
      // Les œuvres créées avant cette version n'avaient pas de portfolioId :
      // on les rattache au premier portfolio de leur utilisateur (créé s'il n'existe pas).
      const works = await tx.table('portfolioWorks').toArray();
      const profiles = await tx.table('portfolioProfile').toArray();
      const firstProfileByUser = new Map<number, number>();
      profiles.forEach((p: any) => {
        if (!firstProfileByUser.has(p.userId)) firstProfileByUser.set(p.userId, p.id);
      });
      for (const work of works) {
        if ((work as any).portfolioId) continue;
        let portfolioId = firstProfileByUser.get((work as any).userId);
        if (!portfolioId) {
          portfolioId = await tx.table('portfolioProfile').add({
            userId: (work as any).userId,
            nom: '',
            titrePro: '',
            bio: '',
            categories: [],
            createdAt: new Date(),
            updatedAt: new Date(),
          });
          firstProfileByUser.set((work as any).userId, portfolioId as number);
        }
        await tx.table('portfolioWorks').update((work as any).id, { portfolioId });
      }
    });
  }
}

export const db = new MangagisteDB();

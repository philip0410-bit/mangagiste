import Dexie, { Table } from 'dexie';
import { Manga, Collectible, PortfolioProfile, PortfolioWork } from '../types';

// Base de données de la version "locale" (Play Store, sans serveur) :
// toutes les données restent sur l'appareil.
class MangagisteLocalDB extends Dexie {
  mangas!: Table<Manga, number>;
  collectibles!: Table<Collectible, number>;
  portfolioProfiles!: Table<PortfolioProfile, number>;
  portfolioWorks!: Table<PortfolioWork, number>;

  constructor() {
    super('MangagisteLocalDB');
    this.version(1).stores({
      mangas: '++id, userId',
      collectibles: '++id, userId, [userId+type]',
      portfolioProfiles: '++id, userId',
      portfolioWorks: '++id, userId, portfolioId',
    });
  }
}

export const localDb = new MangagisteLocalDB();

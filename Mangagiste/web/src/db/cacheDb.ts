import Dexie, { Table } from 'dexie';
import { Manga, Collectible, PortfolioProfile, PortfolioWork } from '../types';

// Base locale SÉPARÉE, uniquement pour accélérer l'affichage des listes.
// Elle ne touche jamais à l'ancienne base locale ("MangagisteDB") qui contient
// les données d'avant Supabase (utilisées par le transfert vers le cloud).
// Supabase reste la source de vérité : cette copie sert à afficher
// instantanément, puis elle est mise à jour en arrière-plan.
class MangagisteCacheDB extends Dexie {
  mangaSummary!: Table<Manga, number>;
  collectibles!: Table<Collectible, number>;
  portfolioProfiles!: Table<PortfolioProfile, number>;
  portfolioWorks!: Table<PortfolioWork, number>;

  constructor() {
    super('MangagisteCacheDB');
    this.version(1).stores({
      mangaSummary: 'id, userId',
    });
    this.version(2).stores({
      mangaSummary: 'id, userId',
      collectibles: 'id, userId, type',
      portfolioProfiles: 'id, userId',
      portfolioWorks: 'id, userId, portfolioId',
    });
  }
}

export const cacheDb = new MangagisteCacheDB();

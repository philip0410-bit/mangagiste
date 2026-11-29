import { db } from '../db/database';
import { mangaRepository } from '../repositories/mangaRepository';
import { collectibleRepository } from '../repositories/collectibleRepository';
import { portfolioRepository } from '../repositories/portfolioRepository';
import { Manga, Collectible, CollectibleType } from '../types';

const ALL_COLLECTIBLE_TYPES: CollectibleType[] = ['figurine', 'dvd', 'cd', 'jeu_video', 'carte', 'artbook'];

// Mêmes règles que pour l'import de sauvegarde : on évite les doublons en
// comparant les titres/créateurs plutôt que les anciens id internes.
function mangaSignature(m: Partial<Manga>): string[] {
  const titres = m.titres || {};
  return [titres.french, titres.korean, titres.japanese]
    .filter((t): t is string => !!t && t.trim().length > 0)
    .map((t) => t.trim().toLowerCase());
}

function collectibleSignature(c: Partial<Collectible>): string {
  return `${c.type}::${(c.titre || '').trim().toLowerCase()}::${(c.createur || '').trim().toLowerCase()}`;
}

export interface MigrationResult {
  mangasAdded: number;
  mangasSkipped: number;
  itemsAdded: number;
  itemsSkipped: number;
  portfoliosAdded: number;
  worksAdded: number;
}

/**
 * Transfère une bonne fois pour toutes les données de l'ancien stockage
 * local de l'appareil (Dexie/IndexedDB) vers Supabase, pour le compte
 * actuellement connecté. Peut être relancé sans risque de doublon : les
 * éléments déjà présents côté Supabase sont ignorés.
 */
export async function migrateLocalDataToCloud(newUserId: string): Promise<MigrationResult> {
  // --- 1. Mangas ---
  const oldMangas = await db.mangas.toArray();
  const existingMangas = await mangaRepository.getAllForUser(newUserId);
  const existingMangaSigs = new Set<string>();
  existingMangas.forEach((m) => mangaSignature(m).forEach((s) => existingMangaSigs.add(s)));

  let mangasAdded = 0;
  let mangasSkipped = 0;
  const mangasToAdd: Manga[] = [];
  for (const m of oldMangas as any[]) {
    const sigs = mangaSignature(m);
    if (sigs.length > 0 && sigs.some((s) => existingMangaSigs.has(s))) {
      mangasSkipped++;
      continue;
    }
    const { id, ...rest } = m;
    mangasToAdd.push({ ...rest, userId: newUserId });
    sigs.forEach((s) => existingMangaSigs.add(s));
    mangasAdded++;
  }
  if (mangasToAdd.length > 0) await mangaRepository.bulkAdd(mangasToAdd);

  // --- 2. Collectibles (figurines, DVD, CD, jeux, cartes, artbooks) ---
  const oldItems = await db.collectibles.toArray();
  const existingItemsLists = await Promise.all(
    ALL_COLLECTIBLE_TYPES.map((type) => collectibleRepository.getAllForUserAndType(newUserId, type))
  );
  const existingItemSigs = new Set(existingItemsLists.flat().map(collectibleSignature));

  let itemsAdded = 0;
  let itemsSkipped = 0;
  const itemsToAdd: Collectible[] = [];
  for (const c of oldItems as any[]) {
    const sig = collectibleSignature(c);
    if (existingItemSigs.has(sig)) {
      itemsSkipped++;
      continue;
    }
    const { id, ...rest } = c;
    itemsToAdd.push({ ...rest, userId: newUserId });
    existingItemSigs.add(sig);
    itemsAdded++;
  }
  if (itemsToAdd.length > 0) await collectibleRepository.bulkAdd(itemsToAdd);

  // --- 3. Portfolios (profils + œuvres, un par un pour relier correctement
  // chaque œuvre à son nouveau profil une fois recréé côté Supabase) ---
  const oldProfiles = await db.portfolioProfile.toArray();
  const oldWorks = await db.portfolioWorks.toArray();

  let portfoliosAdded = 0;
  let worksAdded = 0;
  for (const p of oldProfiles as any[]) {
    const { id: oldProfileId, ...profileRest } = p;
    const newProfileId = await portfolioRepository.addProfile({ ...profileRest, userId: newUserId });
    portfoliosAdded++;

    const worksForThisProfile = (oldWorks as any[]).filter((w) => w.portfolioId === oldProfileId);
    for (const w of worksForThisProfile) {
      const { id, portfolioId, ...workRest } = w;
      await portfolioRepository.addWork({ ...workRest, userId: newUserId, portfolioId: newProfileId });
      worksAdded++;
    }
  }

  return { mangasAdded, mangasSkipped, itemsAdded, itemsSkipped, portfoliosAdded, worksAdded };
}

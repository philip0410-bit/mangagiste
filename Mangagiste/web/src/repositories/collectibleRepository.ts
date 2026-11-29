import { supabase } from '../lib/supabaseClient';
import { Collectible, CollectibleType } from '../types';
import { chunkRowsBySize } from '../utils/chunking';
import { cacheDb } from '../db/cacheDb';

// Champs propres à certains types seulement : regroupés dans la colonne
// "details" (jsonb) côté base, pour ne pas avoir une table avec des dizaines
// de colonnes presque toujours vides.
const DETAIL_KEYS: (keyof Collectible)[] = [
  'theme', 'edition', 'etat', 'genres',
  'custom', 'gamme', 'echelle', 'materiaux', 'numeroSerie', 'accessoires', 'boite', 'certificatAuthenticite',
  'format', 'emplacement',
  'formatSupport',
  'plateforme', 'developpeur', 'region', 'completude',
  'numeroCollection', 'rarete', 'typeCouleur', 'variante', 'valeurEstimee', 'statutPossession',
  'editeur', 'isbn', 'langue', 'typeCouverture', 'fourreau', 'dimensions', 'orientation', 'couleurTranche',
  'illustrations',
];

function collectibleToRow(item: Partial<Collectible>): Record<string, any> {
  const row: Record<string, any> = {};
  if (item.userId !== undefined) row.user_id = item.userId;
  if (item.type !== undefined) row.type = item.type;
  // Colonnes sans NULL autorisé côté base : on remplace null/undefined par
  // une valeur de repli sûre (voir la même remarque dans mangaRepository.ts).
  if (item.titre !== undefined) row.titre = item.titre ?? '';
  if (item.createur !== undefined) row.createur = item.createur;
  if (item.annee !== undefined) row.annee = item.annee;
  if (item.origine !== undefined) row.origine = item.origine;
  if (item.note !== undefined) row.note = item.note ?? 0;
  if (item.memo !== undefined) row.memo = item.memo ?? '';
  if (item.description !== undefined) row.description = item.description;
  if (item.images !== undefined) row.images = item.images ?? [];
  if (item.videos !== undefined) row.videos = item.videos ?? [];
  if (item.aAcheter !== undefined) row.a_acheter = item.aAcheter ?? false;
  if (item.prixAchat !== undefined) row.prix_achat = item.prixAchat;
  if (item.dateAchat !== undefined) row.date_achat = item.dateAchat;
  if (item.lieuAchat !== undefined) row.lieu_achat = item.lieuAchat;
  if (item.valeurActuelle !== undefined) row.valeur_actuelle = item.valeurActuelle;
  if (item.updatedAt !== undefined) row.updated_at = item.updatedAt;
  if (item.createdAt !== undefined) row.created_at = item.createdAt;

  // Fusionne les champs "détails" avec ceux déjà éventuellement en base
  // (pour un update partiel, on ne veut pas écraser les autres détails)
  const details: Record<string, any> = {};
  let hasDetails = false;
  for (const key of DETAIL_KEYS) {
    if (item[key] !== undefined) {
      details[key] = item[key];
      hasDetails = true;
    }
  }
  if (hasDetails) row.details = details;

  return row;
}

// Version allégée pour les listes : seulement la première image (alias
// first_image) et quelques champs de "details" — on évite de rapatrier toutes
// les photos et toutes les pages d'artbook juste pour afficher une grille.
const SUMMARY_SELECT =
  'id,user_id,type,titre,createur,annee,origine,note,memo,a_acheter,created_at,updated_at,first_image:images->0,d_theme:details->theme,d_edition:details->edition,d_custom:details->custom';

function rowToCollectible(row: any): Collectible {
  const isSummary = row.first_image !== undefined || row.d_theme !== undefined;
  const details = isSummary
    ? {
        ...(row.d_theme != null ? { theme: row.d_theme } : {}),
        ...(row.d_edition != null ? { edition: row.d_edition } : {}),
        ...(row.d_custom != null ? { custom: row.d_custom } : {}),
      }
    : row.details || {};
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    titre: row.titre,
    createur: row.createur,
    annee: row.annee ?? undefined,
    origine: row.origine ?? undefined,
    note: row.note,
    memo: row.memo || '',
    description: row.description ?? undefined,
    images: isSummary ? (row.first_image ? [row.first_image] : []) : row.images || [],
    videos: row.videos || [],
    aAcheter: row.a_acheter,
    prixAchat: row.prix_achat ?? undefined,
    dateAchat: row.date_achat ?? undefined,
    lieuAchat: row.lieu_achat ?? undefined,
    valeurActuelle: row.valeur_actuelle ?? undefined,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
    ...details,
  };
}

export const collectibleRepository = {
  // Lecture complète (toutes les images) : export, sauvegarde...
  async getAllForUserAndType(userId: string, type: CollectibleType): Promise<Collectible[]> {
    const { data, error } = await supabase
      .from('collectibles')
      .select('*')
      .eq('user_id', userId)
      .eq('type', type);
    if (error) throw error;
    return (data || []).map(rowToCollectible);
  },

  // Lecture allégée pour l'affichage en liste/galerie (1re image seulement)
  async getSummaryForUserAndType(userId: string, type: CollectibleType): Promise<Collectible[]> {
    const { data, error } = await supabase
      .from('collectibles')
      .select(SUMMARY_SELECT)
      .eq('user_id', userId)
      .eq('type', type);
    if (error) {
      console.warn('Lecture allégée impossible, lecture complète à la place :', error.message);
      return this.getAllForUserAndType(userId, type);
    }
    return (data || []).map(rowToCollectible);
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
      console.warn('Copie locale impossible (pas bloquant) :', e);
    }
  },

  async getById(id: number): Promise<Collectible | undefined> {
    const { data, error } = await supabase.from('collectibles').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return data ? rowToCollectible(data) : undefined;
  },

  async countForUserAndType(userId: string, type: CollectibleType): Promise<number> {
    const { count, error } = await supabase
      .from('collectibles')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('type', type);
    if (error) throw error;
    return count || 0;
  },

  async countAllTypesForUser(userId: string, types: CollectibleType[]): Promise<Record<string, number>> {
    const entries = await Promise.all(
      types.map(async (type) => [type, await this.countForUserAndType(userId, type)] as const)
    );
    return Object.fromEntries(entries);
  },

  async add(item: Collectible): Promise<number> {
    const { data, error } = await supabase.from('collectibles').insert(collectibleToRow(item)).select('id').single();
    if (error) throw error;
    cacheDb.collectibles
      .put({ ...item, id: data.id, images: item.images.slice(0, 1), illustrations: undefined, imgSig: undefined })
      .catch(() => {});
    return data.id;
  },

  async update(id: number, changes: Partial<Collectible>): Promise<void> {
    // Pour fusionner "details" sans écraser les champs déjà en base,
    // on récupère d'abord la ligne existante.
    const hasDetailChange = DETAIL_KEYS.some((k) => changes[k] !== undefined);
    let row = collectibleToRow(changes);
    if (hasDetailChange) {
      const { data: existing } = await supabase.from('collectibles').select('details').eq('id', id).maybeSingle();
      row = { ...row, details: { ...(existing?.details || {}), ...row.details } };
    }
    const { error } = await supabase.from('collectibles').update(row).eq('id', id);
    if (error) throw error;
    // Mise à jour immédiate de la copie locale
    const localChanges: Partial<Collectible> = { ...changes, imgSig: undefined };
    if (changes.images) localChanges.images = changes.images.slice(0, 1);
    delete (localChanges as any).illustrations;
    cacheDb.collectibles.update(id, localChanges as any).catch(() => {});
  },

  async delete(id: number): Promise<void> {
    const { error } = await supabase.from('collectibles').delete().eq('id', id);
    if (error) throw error;
    cacheDb.collectibles.delete(id).catch(() => {});
  },

  async bulkAdd(items: Collectible[]): Promise<void> {
    if (items.length === 0) return;
    // Envoi par paquets dimensionnés selon leur poids réel (voir
    // mangaRepository.bulkAdd pour l'explication)
    const rows = items.map(collectibleToRow);
    for (const chunk of chunkRowsBySize(rows)) {
      const { error } = await supabase.from('collectibles').insert(chunk);
      if (error) throw error;
    }
  },
};

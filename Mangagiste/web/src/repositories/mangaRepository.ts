import { supabase } from '../lib/supabaseClient';
import { cacheDb } from '../db/cacheDb';
import { Manga, MangaVolume } from '../types';
import { chunkRowsBySize } from '../utils/chunking';

// --- Conversion entre l'objet JS (camelCase) et la ligne Postgres (snake_case) ---

// Même logique que l'affichage : la couverture "à montrer" pour ce manga
// (celle choisie manuellement, sinon le volume 1). Calculée ici pour être
// stockée à part et permettre une lecture rapide en liste (voir plus bas).
function computeCoverImage(
  volumes: MangaVolume[],
  coverVolumeNumero?: number,
  coverImageIndex?: number
): string | undefined {
  if (coverVolumeNumero != null) {
    const vol = volumes.find((v) => v.numero === coverVolumeNumero);
    const img = vol?.coverImages[coverImageIndex ?? 0];
    if (img) return img;
  }
  const firstVolume = volumes.find((v) => v.numero === 1) || volumes[0];
  if (firstVolume?.coverImages[0]) return firstVolume.coverImages[0];
  // Le volume 1 n'a pas d'image : on prend la première image trouvée ailleurs
  for (const v of [...volumes].sort((a, b) => a.numero - b.numero)) {
    const img = v.coverImages.find(Boolean);
    if (img) return img;
  }
  return undefined;
}


// Vrai si la dernière lecture de la liste a dû se rabattre sur la lecture
// complète (les colonnes cover_image / volumes_count n'existent pas dans Supabase).
let summaryColumnsMissing = false;

// Colonnes ajoutées après coup (cover_image, volumes_count) : si elles n'existent
// pas encore côté Supabase, on réessaie sans elles plutôt que d'échouer.
function isMissingOptionalColumn(error: any): boolean {
  const text = `${error?.code || ''} ${error?.message || ''}`;
  return /PGRST204|42703|cover_image|volumes_count/i.test(text);
}
function withoutOptionalColumns<T extends Record<string, any>>(row: T): T {
  const copy: Record<string, any> = { ...row };
  delete copy.cover_image;
  delete copy.volumes_count;
  return copy as T;
}

function mangaToRow(manga: Partial<Manga>): Record<string, any> {
  const row: Record<string, any> = {};
  if (manga.userId !== undefined) row.user_id = manga.userId;
  // Plusieurs colonnes ci-dessous n'acceptent pas NULL côté base (elles ont
  // une valeur par défaut, mais celle-ci ne s'applique que si la colonne est
  // absente de la requête — pas si on envoie explicitement `null`, ce que
  // faisaient certaines très anciennes fiches). On remplace donc tout
  // `null`/`undefined` par une valeur de repli sûre avant l'envoi.
  if (manga.titres !== undefined) row.titres = manga.titres ?? {};
  if (manga.titreAffiche !== undefined) row.titre_affiche = manga.titreAffiche ?? 'french';
  if (manga.auteur !== undefined) row.auteur = manga.auteur ?? '';
  if (manga.dessinateur !== undefined) row.dessinateur = manga.dessinateur ?? '';
  if (manga.anneeDebut !== undefined) row.annee_debut = manga.anneeDebut;
  if (manga.origine !== undefined) row.origine = manga.origine;
  if (manga.versions !== undefined) row.versions = manga.versions ?? [];
  if (manga.categories !== undefined) row.categories = manga.categories ?? [];
  if (manga.volumes !== undefined) row.volumes = manga.volumes ?? [];
  if (manga.volumesTotal !== undefined) {
    row.en_cours = manga.volumesTotal === 'en_cours';
    row.volumes_total = manga.volumesTotal === 'en_cours' ? null : manga.volumesTotal;
  }
  if (manga.volumesManquants !== undefined) row.volumes_manquants = manga.volumesManquants ?? [];
  if (manga.note !== undefined) row.note = manga.note ?? 0;
  if (manga.memo !== undefined) row.memo = manga.memo ?? '';
  if (manga.memoPublic !== undefined) row.memo_public = manga.memoPublic ?? false;
  if (manga.complet !== undefined) row.complet = manga.complet ?? false;
  if (manga.aAcheter !== undefined) row.a_acheter = manga.aAcheter ?? false;
  if (manga.coverVolumeNumero !== undefined) row.cover_volume_numero = manga.coverVolumeNumero;
  if (manga.coverImageIndex !== undefined) row.cover_image_index = manga.coverImageIndex;
  if (manga.updatedAt !== undefined) row.updated_at = manga.updatedAt;
  if (manga.createdAt !== undefined) row.created_at = manga.createdAt;
  return row;
}

function rowToManga(row: any): Manga {
  return {
    id: row.id,
    userId: row.user_id,
    titres: row.titres || {},
    titreAffiche: row.titre_affiche,
    auteur: row.auteur,
    dessinateur: row.dessinateur,
    anneeDebut: row.annee_debut,
    origine: row.origine,
    versions: row.versions || [],
    categories: row.categories || [],
    volumes: row.volumes || [],
    volumesTotal: row.en_cours ? 'en_cours' : row.volumes_total,
    volumesManquants: row.volumes_manquants || [],
    note: row.note,
    memo: row.memo || '',
    memoPublic: row.memo_public,
    complet: row.complet,
    aAcheter: row.a_acheter,
    coverVolumeNumero: row.cover_volume_numero ?? undefined,
    coverImageIndex: row.cover_image_index ?? undefined,
    coverImage: row.cover_image ?? undefined,
    volumesCount: row.volumes_count ?? undefined,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

// Champs utiles pour une liste (titres, statut, note...) mais SANS la
// colonne "volumes", qui embarque toutes les images de tous les volumes en
// base64 et peut représenter énormément de données pour rien quand on veut
// juste afficher des vignettes.
const SUMMARY_COLUMNS =
  'id, user_id, titres, titre_affiche, auteur, dessinateur, annee_debut, origine, versions, categories, volumes_total, en_cours, volumes_manquants, note, memo_public, complet, a_acheter, cover_volume_numero, cover_image_index, cover_image, volumes_count, created_at, updated_at';

/**
 * Toute lecture/écriture de mangas passe par ici plutôt que d'appeler
 * Supabase directement dans les composants — une seule couche à connaître,
 * peu importe d'où viennent les données.
 */
export const mangaRepository = {
  isSummaryColumnsMissing(): boolean {
    return summaryColumnsMissing;
  },

  async getAllForUser(userId: string): Promise<Manga[]> {
    const { data, error } = await supabase.from('mangas').select('*').eq('user_id', userId);
    if (error) throw error;
    return (data || []).map(rowToManga);
  },

  // À utiliser pour l'affichage en liste : ne récupère pas les images de
  // tous les volumes (juste la couverture déjà calculée), donc beaucoup
  // plus rapide qu'une collection volumineuse avec getAllForUser.
  async getAllForUserSummary(userId: string): Promise<Manga[]> {
    const { data, error } = await supabase.from('mangas').select(SUMMARY_COLUMNS).eq('user_id', userId);
    if (error) {
      // Colonnes cover_image / volumes_count pas encore créées côté Supabase :
      // on se rabat sur la lecture complète (plus lente, mais ça marche).
      if (error.code === '42703' || /does not exist/i.test(error.message || '')) {
        console.warn('Colonnes de liste absentes dans Supabase, lecture complète à la place :', error.message);
        summaryColumnsMissing = true;
        return this.getAllForUser(userId);
      }
      throw error;
    }
    summaryColumnsMissing = false;
    return (data || []).map(rowToManga);
  },

  // --- Copie locale sur l'appareil (uniquement les infos "liste", pas les
  // pages entières de couvertures des volumes) : sert à afficher la liste
  // instantanément à l'ouverture, pendant qu'on va rechercher les
  // nouveautés côté serveur en arrière-plan. Supabase reste la vraie source
  // de vérité — cette copie n'est là que pour la rapidité d'affichage.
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
      console.warn('Copie locale impossible (pas bloquant) :', e);
    }
  },

  async getById(id: number): Promise<Manga | undefined> {
    const { data, error } = await supabase.from('mangas').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return data ? rowToManga(data) : undefined;
  },

  async count(userId: string): Promise<number> {
    const { count, error } = await supabase
      .from('mangas')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId);
    if (error) throw error;
    return count || 0;
  },

  async add(manga: Manga): Promise<number> {
    const row = mangaToRow(manga);
    row.cover_image = computeCoverImage(manga.volumes, manga.coverVolumeNumero, manga.coverImageIndex);
    row.volumes_count = manga.volumes.length;
    let { data, error } = await supabase.from('mangas').insert(row).select('id').single();
    if (error && isMissingOptionalColumn(error)) {
      ({ data, error } = await supabase.from('mangas').insert(withoutOptionalColumns(row)).select('id').single());
    }
    if (error) throw error;
    cacheDb.mangaSummary
      .put({ ...manga, id: data!.id, volumes: [], coverImage: row.cover_image || undefined, volumesCount: row.volumes_count, imgSig: undefined })
      .catch(() => {});
    return data!.id;
  },

  async update(id: number, changes: Partial<Manga>): Promise<void> {
    const row = mangaToRow(changes);

    // Si les volumes ou le choix de couverture changent, on recalcule la
    // couverture et le nombre de volumes stockés à part (utilisés pour un
    // affichage rapide en liste).
    if (changes.volumes !== undefined || changes.coverVolumeNumero !== undefined || changes.coverImageIndex !== undefined) {
      let volumes = changes.volumes;
      let coverVolumeNumero = changes.coverVolumeNumero;
      let coverImageIndex = changes.coverImageIndex;

      if (volumes === undefined || coverVolumeNumero === undefined || coverImageIndex === undefined) {
        const { data: existing } = await supabase
          .from('mangas')
          .select('volumes, cover_volume_numero, cover_image_index')
          .eq('id', id)
          .maybeSingle();
        if (volumes === undefined) volumes = existing?.volumes || [];
        if (coverVolumeNumero === undefined) coverVolumeNumero = existing?.cover_volume_numero ?? undefined;
        if (coverImageIndex === undefined) coverImageIndex = existing?.cover_image_index ?? undefined;
      }

      row.cover_image = computeCoverImage(volumes || [], coverVolumeNumero, coverImageIndex);
      if (changes.volumes !== undefined) row.volumes_count = changes.volumes.length;
    }

    let { error } = await supabase.from('mangas').update(row).eq('id', id);
    if (error && isMissingOptionalColumn(error)) {
      ({ error } = await supabase.from('mangas').update(withoutOptionalColumns(row)).eq('id', id));
    }
    if (error) throw error;

    // Mise à jour immédiate de la copie locale (sans les volumes)
    const { volumes: _v, ...localChanges } = changes as any;
    if (row.cover_image !== undefined) {
      localChanges.coverImage = row.cover_image || undefined;
      localChanges.imgSig = undefined;
    }
    if (row.volumes_count !== undefined) localChanges.volumesCount = row.volumes_count;
    cacheDb.mangaSummary.update(id, localChanges).catch(() => {});
  },

  async delete(id: number): Promise<void> {
    const { error } = await supabase.from('mangas').delete().eq('id', id);
    if (error) throw error;
    cacheDb.mangaSummary.delete(id).catch(() => {});
  },

  async bulkAdd(mangas: Manga[]): Promise<void> {
    if (mangas.length === 0) return;
    // Envoi par paquets dimensionnés selon leur poids réel (pas juste un
    // nombre fixe d'éléments) : une sauvegarde avec beaucoup de couvertures
    // peut représenter plusieurs dizaines de Mo, ce qu'une seule requête
    // réseau supporte mal (surtout en connexion mobile) et peut faire
    // échouer silencieusement/timeout — un manga avec beaucoup de photos
    // pèse bien plus qu'un autre sans couverture.
    const rows = mangas.map((manga) => {
      const row = mangaToRow(manga);
      row.cover_image = computeCoverImage(manga.volumes, manga.coverVolumeNumero, manga.coverImageIndex);
      row.volumes_count = manga.volumes.length;
      return row;
    });
    for (const chunk of chunkRowsBySize(rows)) {
      let { error } = await supabase.from('mangas').insert(chunk);
      if (error && isMissingOptionalColumn(error)) {
        ({ error } = await supabase.from('mangas').insert(chunk.map(withoutOptionalColumns)));
      }
      if (error) throw error;
    }
  },
};

import { supabase } from '../lib/supabaseClient';
import { PortfolioProfile, PortfolioWork } from '../types';
import { cacheDb } from '../db/cacheDb';

function profileToRow(p: Partial<PortfolioProfile>): Record<string, any> {
  const row: Record<string, any> = {};
  if (p.userId !== undefined) row.user_id = p.userId;
  if (p.nom !== undefined) row.nom = p.nom;
  if (p.titrePro !== undefined) row.titre_pro = p.titrePro;
  if (p.bio !== undefined) row.bio = p.bio;
  if (p.photo !== undefined) row.photo = p.photo;
  if (p.categories !== undefined) row.categories = p.categories ?? [];
  if (p.updatedAt !== undefined) row.updated_at = p.updatedAt;
  if (p.createdAt !== undefined) row.created_at = p.createdAt;
  return row;
}

function rowToProfile(row: any): PortfolioProfile {
  return {
    id: row.id,
    userId: row.user_id,
    nom: row.nom || '',
    titrePro: row.titre_pro || '',
    bio: row.bio || '',
    photo: row.photo ?? undefined,
    categories: row.categories || [],
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

function workToRow(w: Partial<PortfolioWork>): Record<string, any> {
  const row: Record<string, any> = {};
  if (w.userId !== undefined) row.user_id = w.userId;
  if (w.portfolioId !== undefined) row.portfolio_id = w.portfolioId;
  if (w.titre !== undefined) row.titre = w.titre ?? '';
  if (w.client !== undefined) row.client = w.client;
  if (w.role !== undefined) row.role = w.role;
  if (w.date !== undefined) row.date = w.date;
  if (w.outils !== undefined) row.outils = w.outils;
  if (w.brief !== undefined) row.brief = w.brief;
  if (w.cible !== undefined) row.cible = w.cible;
  if (w.inspiration !== undefined) row.inspiration = w.inspiration;
  if (w.etapesCles !== undefined) row.etapes_cles = w.etapesCles;
  if (w.defis !== undefined) row.defis = w.defis;
  if (w.categories !== undefined) row.categories = w.categories ?? [];
  if (w.images !== undefined) row.images = w.images ?? [];
  if (w.updatedAt !== undefined) row.updated_at = w.updatedAt;
  if (w.createdAt !== undefined) row.created_at = w.createdAt;
  return row;
}

// Liste des œuvres allégée : seulement la première image
const WORK_SUMMARY_SELECT =
  'id,user_id,portfolio_id,titre,date,categories,created_at,updated_at,first_image:images->0';

function rowToWork(row: any): PortfolioWork {
  const isSummary = row.first_image !== undefined;
  return {
    id: row.id,
    userId: row.user_id,
    portfolioId: row.portfolio_id,
    titre: row.titre || '',
    client: row.client ?? undefined,
    role: row.role ?? undefined,
    date: row.date ?? undefined,
    outils: row.outils ?? undefined,
    brief: row.brief ?? undefined,
    cible: row.cible ?? undefined,
    inspiration: row.inspiration ?? undefined,
    etapesCles: row.etapes_cles ?? undefined,
    defis: row.defis ?? undefined,
    categories: row.categories || [],
    images: isSummary ? (row.first_image ? [row.first_image] : []) : row.images || [],
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export const portfolioRepository = {
  async getAllProfilesForUser(userId: string): Promise<PortfolioProfile[]> {
    const { data, error } = await supabase.from('portfolio_profiles').select('*').eq('user_id', userId);
    if (error) throw error;
    return (data || []).map(rowToProfile);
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
      console.warn('Copie locale impossible (pas bloquant) :', e);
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
      console.warn('Copie locale impossible (pas bloquant) :', e);
    }
  },

  // Nombre d'œuvres par portfolio, en une seule requête
  async getWorkCountsForUser(userId: string): Promise<Record<number, number>> {
    const { data, error } = await supabase.from('portfolio_works').select('portfolio_id').eq('user_id', userId);
    if (error) throw error;
    const counts: Record<number, number> = {};
    (data || []).forEach((r: any) => {
      counts[r.portfolio_id] = (counts[r.portfolio_id] || 0) + 1;
    });
    return counts;
  },

  async getProfileById(id: number): Promise<PortfolioProfile | undefined> {
    const { data, error } = await supabase.from('portfolio_profiles').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return data ? rowToProfile(data) : undefined;
  },

  async addProfile(profile: PortfolioProfile): Promise<number> {
    const { data, error } = await supabase
      .from('portfolio_profiles')
      .insert(profileToRow(profile))
      .select('id')
      .single();
    if (error) throw error;
    cacheDb.portfolioProfiles.put({ ...profile, id: data.id }).catch(() => {});
    return data.id;
  },

  async updateProfile(id: number, changes: Partial<PortfolioProfile>): Promise<void> {
    const { error } = await supabase.from('portfolio_profiles').update(profileToRow(changes)).eq('id', id);
    if (error) throw error;
    cacheDb.portfolioProfiles.update(id, changes as any).catch(() => {});
  },

  async deleteProfile(id: number): Promise<void> {
    // La suppression en cascade des œuvres est gérée par la base
    // (contrainte "on delete cascade" sur portfolio_works.portfolio_id).
    const { error } = await supabase.from('portfolio_profiles').delete().eq('id', id);
    if (error) throw error;
    cacheDb.portfolioProfiles.delete(id).catch(() => {});
    cacheDb.portfolioWorks.where('portfolioId').equals(id).delete().catch(() => {});
  },

  async countProfilesForUser(userId: string): Promise<number> {
    const { count, error } = await supabase
      .from('portfolio_profiles')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId);
    if (error) throw error;
    return count || 0;
  },

  async getAllWorksForPortfolio(portfolioId: number): Promise<PortfolioWork[]> {
    const { data, error } = await supabase.from('portfolio_works').select('*').eq('portfolio_id', portfolioId);
    if (error) throw error;
    return (data || []).map(rowToWork);
  },

  // Lecture allégée (1re image seulement) pour la galerie
  async getWorksSummaryForPortfolio(portfolioId: number): Promise<PortfolioWork[]> {
    const { data, error } = await supabase
      .from('portfolio_works')
      .select(WORK_SUMMARY_SELECT)
      .eq('portfolio_id', portfolioId);
    if (error) {
      console.warn('Lecture allégée impossible, lecture complète à la place :', error.message);
      return this.getAllWorksForPortfolio(portfolioId);
    }
    return (data || []).map(rowToWork);
  },

  async getWorkById(id: number): Promise<PortfolioWork | undefined> {
    const { data, error } = await supabase.from('portfolio_works').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return data ? rowToWork(data) : undefined;
  },

  async countWorksForPortfolio(portfolioId: number): Promise<number> {
    const { count, error } = await supabase
      .from('portfolio_works')
      .select('*', { count: 'exact', head: true })
      .eq('portfolio_id', portfolioId);
    if (error) throw error;
    return count || 0;
  },

  async countAllWorksForUser(userId: string): Promise<number> {
    const { count, error } = await supabase
      .from('portfolio_works')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId);
    if (error) throw error;
    return count || 0;
  },

  async addWork(work: PortfolioWork): Promise<number> {
    const { data, error } = await supabase.from('portfolio_works').insert(workToRow(work)).select('id').single();
    if (error) throw error;
    cacheDb.portfolioWorks.put({ ...work, id: data.id, images: work.images.slice(0, 1), imgSig: undefined }).catch(() => {});
    return data.id;
  },

  async updateWork(id: number, changes: Partial<PortfolioWork>): Promise<void> {
    const { error } = await supabase.from('portfolio_works').update(workToRow(changes)).eq('id', id);
    if (error) throw error;
    const local: Partial<PortfolioWork> = { ...changes, imgSig: undefined };
    if (changes.images) local.images = changes.images.slice(0, 1);
    cacheDb.portfolioWorks.update(id, local as any).catch(() => {});
  },

  async deleteWork(id: number): Promise<void> {
    const { error } = await supabase.from('portfolio_works').delete().eq('id', id);
    if (error) throw error;
    cacheDb.portfolioWorks.delete(id).catch(() => {});
  },
};

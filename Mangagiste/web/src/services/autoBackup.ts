import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { mangaRepository } from '../repositories/mangaRepository';
import { collectibleRepository } from '../repositories/collectibleRepository';
import { portfolioRepository } from '../repositories/portfolioRepository';
import { Manga, Collectible, CollectibleType, PortfolioProfile, PortfolioWork } from '../types';

const ALL_COLLECTIBLE_TYPES: CollectibleType[] = ['figurine', 'dvd', 'cd', 'jeu_video', 'carte', 'artbook'];

interface BackupData {
  exportDate: string;
  version: number;
  mangas: any[];
  collectibles?: any[];
  portfolioProfiles?: any[];
  portfolioWorks?: any[];
}

// Signature utilisée pour détecter les doublons entre un fichier importé
// et les données déjà présentes, sans dépendre des id internes (qui sont
// ré-attribués à chaque import).
function mangaSignature(m: Partial<Manga>): string[] {
  const titres = m.titres || {};
  return [titres.french, titres.korean, titres.japanese]
    .filter((t): t is string => !!t && t.trim().length > 0)
    .map((t) => t.trim().toLowerCase());
}

function collectibleSignature(c: Partial<Collectible>): string {
  return `${c.type}::${(c.titre || '').trim().toLowerCase()}::${(c.createur || '').trim().toLowerCase()}`;
}

// Lecture complète élément par élément : une seule requête "select *" sur
// toute la collection (avec toutes les images) dépasse le délai du serveur.
async function mapLimit<T, R>(items: T[], limit: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      let lastErr: unknown;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          out[i] = await fn(items[i]);
          lastErr = undefined;
          break;
        } catch (e) {
          lastErr = e;
          await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
        }
      }
      if (lastErr) throw lastErr;
    }
  });
  await Promise.all(workers);
  return out;
}

async function getAllMangasFull(userId: string): Promise<Manga[]> {
  const list = await mangaRepository.getAllForUserSummary(userId);
  const full = await mapLimit(list, 4, async (m) => (m.id != null ? await mangaRepository.getById(m.id as number) : m));
  return full.filter((m): m is Manga => !!m);
}

async function getPortfolioFull(userId: string): Promise<{ profiles: PortfolioProfile[]; works: PortfolioWork[] }> {
  const profiles = await portfolioRepository.getAllProfilesForUser(userId);
  const works: PortfolioWork[] = [];
  for (const p of profiles) {
    if (p.id == null) continue;
    const list = await portfolioRepository.getWorksSummaryForPortfolio(p.id);
    const full = await mapLimit(list, 4, async (w) => (w.id != null ? await portfolioRepository.getWorkById(w.id) : w));
    full.forEach((w) => w && works.push(w));
  }
  return { profiles, works };
}

async function buildBackup(userId: string): Promise<BackupData> {
  const mangas = await getAllMangasFull(userId);
  const collectibles = await getAllCollectiblesForUser(userId);
  let portfolio: { profiles: PortfolioProfile[]; works: PortfolioWork[] } = { profiles: [], works: [] };
  try {
    portfolio = await getPortfolioFull(userId);
  } catch (e) {
    console.warn('Portfolios non inclus dans la sauvegarde :', e);
  }
  return {
    exportDate: new Date().toISOString(),
    version: 4,
    mangas,
    collectibles,
    portfolioProfiles: portfolio.profiles,
    portfolioWorks: portfolio.works,
  };
}

// Union de listes de chaînes (images), l'existant gardé en premier
function unionStrings(existing: string[] | undefined, incoming: string[] | undefined): string[] {
  const out = [...(existing || [])];
  const seen = new Set(out);
  for (const x of incoming || []) {
    if (x && !seen.has(x)) {
      seen.add(x);
      out.push(x);
    }
  }
  return out;
}

const isEmpty = (v: unknown) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

async function getAllCollectiblesForUser(userId: string): Promise<Collectible[]> {
  const lists = await Promise.all(
    ALL_COLLECTIBLE_TYPES.map((type) => collectibleRepository.getSummaryForUserAndType(userId, type))
  );
  const all = lists.flat();
  const full = await mapLimit(all, 4, async (c) => (c.id != null ? await collectibleRepository.getById(c.id as number) : c));
  return full.filter((c): c is Collectible => !!c);
}

// Lecture tolérante d'un fichier de sauvegarde : retire le BOM éventuel et
// accepte un tableau de mangas seul ou une enveloppe { data: { mangas } }.
function parseBackupText(text: string): BackupData {
  const raw = JSON.parse(text.replace(/^\uFEFF/, '').trim());
  if (Array.isArray(raw)) return { exportDate: '', version: 0, mangas: raw };
  if (raw && !Array.isArray(raw.mangas) && raw.data && Array.isArray(raw.data.mangas)) return raw.data;
  return raw;
}

class AutoBackupService {
  private readonly BACKUP_KEY = 'mangagiste_auto_backup';
  private readonly BACKUP_TIMESTAMP_KEY = 'mangagiste_last_backup';

  // SAUVEGARDE AUTOMATIQUE / MANUELLE
  async createBackup(userId: string): Promise<boolean> {
    try {
      const backupData = await buildBackup(userId);

      const dataStr = JSON.stringify(backupData);

      try {
        localStorage.setItem(this.BACKUP_KEY, dataStr);
        localStorage.setItem(this.BACKUP_TIMESTAMP_KEY, new Date().toISOString());
      } catch (storageError) {
        console.warn('⚠️ LocalStorage plein. Le fichier JSON sera quand même généré via le bouton Télécharger.');
      }

      return true;
    } catch (error) {
      console.error('❌ Erreur lors de la lecture de la base de données:', error);
      return false;
    }
  }

  // TÉLÉCHARGEMENT DU FICHIER JSON (le plus sûr)
  async downloadBackup(userId: string): Promise<void> {
    try {
      const backupData = await buildBackup(userId);
      const mangas = backupData.mangas;
      const collectibles = backupData.collectibles || [];

      const jsonStr = JSON.stringify(backupData, null, 2);
      const fileName = `mangagiste-sauvegarde-${new Date().toISOString().split('T')[0]}.json`;

      if (Capacitor.isNativePlatform()) {
        // Sur mobile, le lien de téléchargement classique du navigateur ne
        // fonctionne pas dans la WebView Android (rien ne se passe, sans
        // erreur) : on écrit le fichier réellement sur l'appareil, puis on
        // propose de l'enregistrer/partager via le sélecteur natif Android.
        const written = await Filesystem.writeFile({
          path: fileName,
          data: jsonStr,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
        });
        await Share.share({
          title: 'Sauvegarde Mangagiste',
          url: written.uri,
          dialogTitle: 'Enregistrer ou partager la sauvegarde',
        });
        alert(`✅ Fichier prêt avec ${mangas.length} manga(s), ${collectibles.length} autre(s) élément(s) et ${(backupData.portfolioWorks || []).length} œuvre(s) de portfolio. Choisis où l'enregistrer.`);
      } else {
        const dataBlob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        link.click();
        URL.revokeObjectURL(url);
        alert(`✅ Fichier créé avec ${mangas.length} manga(s), ${collectibles.length} autre(s) élément(s) et ${(backupData.portfolioWorks || []).length} œuvre(s) de portfolio.`);
      }
    } catch (error) {
      console.error('❌ Erreur téléchargement:', error);
      alert('Erreur lors de l’extraction des données.' + ((error as any)?.message ? ` (${(error as any).message})` : ''));
    }
  }

  // Fusionne une sauvegarde avec l'existant : ajoute ce qui manque (mangas,
  // collectibles, portfolios) et, pour ce qui est déjà présent, complète
  // les volumes, couvertures et images manquants. Ne supprime ni ne remplace rien.
  private async mergeImport(
    backupData: BackupData,
    currentUserId: string
  ): Promise<{ mangasAdded: number; mangasSkipped: number; itemsAdded: number; itemsSkipped: number; updated: number; imagesAdded: number }> {
    let updated = 0;
    let imagesAdded = 0;

    // ---------- Mangas ----------
    const existingMangas = await mangaRepository.getAllForUserSummary(currentUserId);
    const bySig = new Map<string, Manga>();
    existingMangas.forEach((m) => mangaSignature(m).forEach((sig) => bySig.set(sig, m)));

    let mangasAdded = 0;
    let mangasSkipped = 0;
    const mangasToAdd: any[] = [];
    const dupPairs: { target: Manga; b: any }[] = [];

    for (const m of backupData.mangas || []) {
      const sigs = mangaSignature(m);
      const target = sigs.map((sig) => bySig.get(sig)).find(Boolean);
      if (target) {
        mangasSkipped++;
        dupPairs.push({ target, b: m });
        continue;
      }
      const { id, ...rest } = m;
      mangasToAdd.push({ ...rest, userId: currentUserId });
      mangasAdded++;
      sigs.forEach((sig) => bySig.set(sig, m));
    }
    if (mangasToAdd.length > 0) await mangaRepository.bulkAdd(mangasToAdd);

    await mapLimit(dupPairs, 3, async ({ target, b }) => {
      if (!Array.isArray(b.volumes) || b.volumes.length === 0 || target.id == null) return;
      const backupHasImages = b.volumes.some((v: any) => (v.coverImages || []).some(Boolean));
      const knownCount = target.volumesCount ?? target.volumes.length;
      if (knownCount >= b.volumes.length && !backupHasImages) return;
      const full = await mangaRepository.getById(target.id);
      if (!full) return;
      const have = new Set(full.volumes.map((v) => v.numero));
      const toAdd = b.volumes.filter((v: any) => !have.has(v.numero));
      let added = 0;
      const existingUpdated = full.volumes.map((v) => {
        const bv = b.volumes.find((x: any) => x.numero === v.numero);
        if (!bv) return v;
        const merged = unionStrings(v.coverImages, bv.coverImages);
        if (merged.length > (v.coverImages || []).length) {
          added += merged.length - (v.coverImages || []).length;
          return { ...v, coverImages: merged };
        }
        return v;
      });
      if (toAdd.length === 0 && added === 0) return;
      const merged = [...existingUpdated, ...toAdd].sort((x: any, y: any) => x.numero - y.numero);
      const owned = new Set(merged.map((v: any) => v.numero));
      let manquants: number[] = full.volumesManquants;
      let complet = full.complet;
      if (full.volumesTotal !== 'en_cours') {
        manquants = Array.from({ length: full.volumesTotal }, (_, k) => k + 1).filter((n) => !owned.has(n));
        complet = manquants.length === 0;
      }
      await mangaRepository.update(full.id!, { volumes: merged, volumesManquants: manquants, complet, updatedAt: new Date() });
      updated++;
      imagesAdded += added + toAdd.reduce((n: number, v: any) => n + (v.coverImages || []).filter(Boolean).length, 0);
    });

    // ---------- Collectibles ----------
    const existingItems = (
      await Promise.all(
        ALL_COLLECTIBLE_TYPES.map((type) => collectibleRepository.getSummaryForUserAndType(currentUserId, type))
      )
    ).flat();
    const itemBySig = new Map<string, Collectible>();
    existingItems.forEach((c) => itemBySig.set(collectibleSignature(c), c));

    let itemsAdded = 0;
    let itemsSkipped = 0;
    const itemsToAdd: any[] = [];
    const itemDups: { target: Collectible; c: any }[] = [];

    for (const c of backupData.collectibles || []) {
      const sig = collectibleSignature(c);
      const target = itemBySig.get(sig);
      if (target) {
        itemsSkipped++;
        itemDups.push({ target, c });
        continue;
      }
      const { id, ...rest } = c;
      itemsToAdd.push({ ...rest, userId: currentUserId });
      itemBySig.set(sig, c);
      itemsAdded++;
    }
    if (itemsToAdd.length > 0) await collectibleRepository.bulkAdd(itemsToAdd);

    await mapLimit(itemDups, 3, async ({ target, c }) => {
      const hasMedia = !isEmpty(c.images) || !isEmpty(c.videos) || !isEmpty(c.illustrations);
      if (target.id == null) return;
      if (!hasMedia && isEmpty(c.description)) return;
      const full = await collectibleRepository.getById(target.id);
      if (!full) return;
      const changes: Partial<Collectible> = {};
      let added = 0;
      const imgs = unionStrings(full.images, c.images);
      if (imgs.length > (full.images || []).length) {
        added += imgs.length - (full.images || []).length;
        changes.images = imgs;
      }
      const vids = unionStrings(full.videos, c.videos);
      if (vids.length > (full.videos || []).length) changes.videos = vids;
      if (Array.isArray(c.illustrations) && c.illustrations.length > 0) {
        const have = new Set((full.illustrations || []).map((i: any) => i.image));
        const extra = c.illustrations.filter((i: any) => i && i.image && !have.has(i.image));
        if (extra.length > 0) {
          added += extra.length;
          changes.illustrations = [...(full.illustrations || []), ...extra];
        }
      }
      for (const k of ['description', 'theme', 'edition', 'etat', 'memo'] as const) {
        if (isEmpty((full as any)[k]) && !isEmpty(c[k])) (changes as any)[k] = c[k];
      }
      if (Object.keys(changes).length === 0) return;
      await collectibleRepository.update(full.id!, changes);
      updated++;
      imagesAdded += added;
    });

    // ---------- Portfolios ----------
    const profIdMap = new Map<number, number>();
    if (Array.isArray(backupData.portfolioProfiles) && backupData.portfolioProfiles.length > 0) {
      const existingProfiles = await portfolioRepository.getAllProfilesForUser(currentUserId);
      const profByName = new Map(existingProfiles.map((p) => [p.nom.trim().toLowerCase(), p]));
      for (const bp of backupData.portfolioProfiles) {
        const key = (bp.nom || '').trim().toLowerCase();
        const ex = profByName.get(key);
        if (ex && ex.id != null) {
          profIdMap.set(bp.id, ex.id);
          if (isEmpty(ex.photo) && !isEmpty(bp.photo)) {
            await portfolioRepository.updateProfile(ex.id, { photo: bp.photo });
            updated++;
            imagesAdded++;
          }
        } else {
          const { id, ...rest } = bp;
          const newId = await portfolioRepository.addProfile({ ...rest, userId: currentUserId });
          profIdMap.set(bp.id, newId);
          itemsAdded++;
        }
      }
      const worksByProfile = new Map<number, PortfolioWork[]>();
      for (const bw of backupData.portfolioWorks || []) {
        const newPid = profIdMap.get(bw.portfolioId);
        if (newPid == null) continue;
        if (!worksByProfile.has(newPid)) {
          worksByProfile.set(newPid, await portfolioRepository.getWorksSummaryForPortfolio(newPid));
        }
        const list = worksByProfile.get(newPid)!;
        const ex = list.find((w) => w.titre.trim().toLowerCase() === (bw.titre || '').trim().toLowerCase());
        if (ex && ex.id != null) {
          itemsSkipped++;
          if (isEmpty(bw.images)) continue;
          const full = await portfolioRepository.getWorkById(ex.id);
          if (!full) continue;
          const imgs = unionStrings(full.images, bw.images);
          if (imgs.length > (full.images || []).length) {
            await portfolioRepository.updateWork(ex.id, { images: imgs });
            updated++;
            imagesAdded += imgs.length - (full.images || []).length;
          }
        } else {
          const { id, ...rest } = bw;
          const newId = await portfolioRepository.addWork({ ...rest, portfolioId: newPid, userId: currentUserId });
          list.push({ ...bw, id: newId, portfolioId: newPid });
          itemsAdded++;
        }
      }
    }

    return { mangasAdded, mangasSkipped, itemsAdded, itemsSkipped, updated, imagesAdded };
  }

  async restoreFromLocalStorage(currentUserId: string): Promise<{ success: boolean; message: string }> {
    try {
      const backupStr = localStorage.getItem(this.BACKUP_KEY);
      if (!backupStr) return { success: false, message: 'Aucune sauvegarde automatique trouvée sur cet appareil.' };
      const backupData: BackupData = JSON.parse(backupStr);

      const result = await this.mergeImport(backupData, currentUserId);
      return {
        success: true,
        message: `${result.mangasAdded} manga(s) et ${result.itemsAdded} autre(s) élément(s) ajouté(s), ${result.updated} complété(s).`,
      };
    } catch (error) {
      console.error('❌ Erreur restauration:', error);
      return { success: false, message: 'Erreur lors de la restauration de la sauvegarde.' };
    }
  }

  // IMPORT D'UN FICHIER DE SAUVEGARDE CHOISI PAR L'UTILISATEUR
  // Ajoute les nouveaux éléments et ignore ceux déjà présents (par titre/créateur),
  // au lieu d'exiger une base vide.
  async restoreFromFile(file: File, currentUserId: string): Promise<{ success: boolean; message: string }> {
    let backupData: BackupData;

    // Étape 1 : lecture et analyse du fichier lui-même
    try {
      const text = await file.text();
      backupData = parseBackupText(text);
    } catch (error) {
      console.error('❌ Erreur lecture fichier:', error);
      return { success: false, message: 'Impossible de lire ce fichier (JSON invalide).' };
    }

    if (!backupData || !Array.isArray(backupData.mangas)) {
      return { success: false, message: 'Fichier invalide : ce n\'est pas une sauvegarde Mangagiste.' };
    }

    // Étape 2 : envoi vers le compte en ligne (erreurs réseau/serveur
    // distinguées des erreurs de lecture de fichier ci-dessus)
    try {
      const result = await this.mergeImport(backupData, currentUserId);

      if (result.mangasAdded === 0 && result.itemsAdded === 0 && result.updated === 0) {
        return {
          success: true,
          message: `Rien à ajouter : les ${result.mangasSkipped + result.itemsSkipped} élément(s) du fichier sont déjà complets dans ta collection.`,
        };
      }

      return {
        success: true,
        message: `${result.mangasAdded} manga(s) et ${result.itemsAdded} autre(s) élément(s) ajouté(s). ${result.updated} élément(s) existant(s) complété(s) (${result.imagesAdded} image(s)/couverture(s) rétablie(s)). ${
          result.mangasSkipped + result.itemsSkipped
        } déjà présent(s).`,
      };
    } catch (error: any) {
      console.error('❌ Erreur envoi vers le compte en ligne:', error);
      const detail = error?.message ? ` (${error.message})` : '';
      return {
        success: false,
        message: `Le fichier est valide, mais l'envoi vers ton compte en ligne a échoué${detail}. Vérifie ta connexion et réessaie.`,
      };
    }
  }

  // RÉCUPÉRATION DES VOLUMES (et de leurs images) depuis une sauvegarde :
  // pour les mangas déjà présents dont il manque des volumes par rapport au
  // fichier, on ajoute les volumes absents. Ne supprime ni ne remplace jamais
  // un volume existant, et ne touche pas aux mangas déjà complets.
  async restoreVolumesFromFile(
    file: File,
    userId: string,
    onProgress?: (done: number, total: number) => void
  ): Promise<{ success: boolean; message: string }> {
    let backup: BackupData;
    try {
      backup = parseBackupText(await file.text());
    } catch {
      return { success: false, message: 'Impossible de lire ce fichier (JSON invalide).' };
    }
    if (!backup || !Array.isArray(backup.mangas)) {
      return { success: false, message: "Fichier invalide : ce n'est pas une sauvegarde Mangagiste." };
    }

    try {
      const existing = await mangaRepository.getAllForUserSummary(userId);
      const bySig = new Map<string, Manga[]>();
      existing.forEach((m) =>
        mangaSignature(m).forEach((sig) => {
          const list = bySig.get(sig) || [];
          if (!list.includes(m)) list.push(m);
          bySig.set(sig, list);
        })
      );

      let restored = 0;
      let volumesRecovered = 0;
      let imagesRecovered = 0;
      let alreadyComplete = 0;
      let notFound = 0;
      const handled = new Set<number>();
      const withVolumes = backup.mangas.filter((b: any) => Array.isArray(b.volumes) && b.volumes.length > 0);

      for (let i = 0; i < withVolumes.length; i++) {
        const b = withVolumes[i];
        onProgress?.(i, withVolumes.length);

        const targets = new Map<number, Manga>();
        mangaSignature(b).forEach((sig) =>
          (bySig.get(sig) || []).forEach((m) => {
            if (m.id != null) targets.set(m.id, m);
          })
        );
        if (targets.size === 0) {
          notFound++;
          continue;
        }

        for (const target of targets.values()) {
          if (handled.has(target.id!)) continue;
          const knownCount = target.volumesCount ?? target.volumes.length;
          const backupHasImages = b.volumes.some((v: any) => (v.coverImages || []).some(Boolean));
          if (knownCount >= b.volumes.length && !backupHasImages) {
            alreadyComplete++;
            continue;
          }

          const full = await mangaRepository.getById(target.id!);
          if (!full) continue;
          const have = new Set(full.volumes.map((v) => v.numero));
          const toAdd = b.volumes.filter((v: any) => !have.has(v.numero));

          // Volumes déjà présents mais sans image, alors que la sauvegarde en a une
          let imagesFilled = 0;
          const existingUpdated = full.volumes.map((v) => {
            const bv = b.volumes.find((x: any) => x.numero === v.numero);
            const vHas = (v.coverImages || []).some(Boolean);
            const bHas = bv && (bv.coverImages || []).some(Boolean);
            if (!vHas && bHas) {
              imagesFilled++;
              return { ...v, coverImages: bv.coverImages };
            }
            return v;
          });

          if (toAdd.length === 0 && imagesFilled === 0) {
            alreadyComplete++;
            continue;
          }

          const merged = [...existingUpdated, ...toAdd].sort((x: any, y: any) => x.numero - y.numero);
          const owned = new Set(merged.map((v: any) => v.numero));
          let manquants: number[] = [];
          let complet = false;
          if (full.volumesTotal !== 'en_cours') {
            manquants = Array.from({ length: full.volumesTotal }, (_, k) => k + 1).filter((n) => !owned.has(n));
            complet = manquants.length === 0;
          }

          await mangaRepository.update(full.id!, {
            volumes: merged,
            volumesManquants: manquants,
            complet,
            updatedAt: new Date(),
          });
          handled.add(target.id!);
          restored++;
          volumesRecovered += toAdd.length;
          imagesRecovered += imagesFilled;
        }
      }
      onProgress?.(withVolumes.length, withVolumes.length);

      return {
        success: true,
        message: `${restored} manga(s) mis à jour : ${volumesRecovered} volume(s) ajouté(s) et ${imagesRecovered} image(s) de volume rétablie(s). ${alreadyComplete} déjà complet(s), ${notFound} du fichier introuvable(s) dans ta collection.`,
      };
    } catch (error: any) {
      console.error('❌ Erreur récupération des volumes:', error);
      return { success: false, message: `La récupération a échoué (${error?.message || 'erreur inconnue'}). Réessaie, rien n'a été supprimé.` };
    }
  }

  getLastBackupDate(): Date | null {
    const timestamp = localStorage.getItem(this.BACKUP_TIMESTAMP_KEY);
    return timestamp ? new Date(timestamp) : null;
  }

  hasBackup(): boolean {
    return localStorage.getItem(this.BACKUP_KEY) !== null;
  }
}

export const autoBackup = new AutoBackupService();

import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { mangaRepository } from '../repositories/mangaRepository';
import { collectibleRepository } from '../repositories/collectibleRepository';
import { Manga, Collectible, CollectibleType } from '../types';

const ALL_COLLECTIBLE_TYPES: CollectibleType[] = ['figurine', 'dvd', 'cd', 'jeu_video', 'carte', 'artbook'];

interface BackupData {
  exportDate: string;
  version: number;
  mangas: any[];
  collectibles?: any[];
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
      const mangas = await getAllMangasFull(userId);
      const collectibles = await getAllCollectiblesForUser(userId);

      const backupData: BackupData = {
        exportDate: new Date().toISOString(),
        version: 3,
        mangas,
        collectibles,
      };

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
      const mangas = await getAllMangasFull(userId);
      const collectibles = await getAllCollectiblesForUser(userId);

      const backupData: BackupData = {
        exportDate: new Date().toISOString(),
        version: 3,
        mangas,
        collectibles,
      };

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
        alert(`✅ Fichier prêt avec ${mangas.length} manga(s) et ${collectibles.length} autre(s) élément(s). Choisis où l'enregistrer.`);
      } else {
        const dataBlob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        link.click();
        URL.revokeObjectURL(url);
        alert(`✅ Fichier créé avec ${mangas.length} manga(s) et ${collectibles.length} autre(s) élément(s).`);
      }
    } catch (error) {
      console.error('❌ Erreur téléchargement:', error);
      alert('Erreur lors de l’extraction des données.' + ((error as any)?.message ? ` (${(error as any).message})` : ''));
    }
  }

  // Fusionne des mangas et collectibles importés avec l'existant :
  // ajoute les nouveaux, ignore ceux déjà présents (par titre/créateur).
  private async mergeImport(
    backupData: BackupData,
    currentUserId: string
  ): Promise<{ mangasAdded: number; mangasSkipped: number; itemsAdded: number; itemsSkipped: number }> {
    const existingMangas = await mangaRepository.getAllForUserSummary(currentUserId);
    const existingSignatures = new Set<string>();
    existingMangas.forEach((m) => mangaSignature(m).forEach((sig) => existingSignatures.add(sig)));

    let mangasAdded = 0;
    let mangasSkipped = 0;
    const mangasToAdd: any[] = [];

    for (const m of backupData.mangas || []) {
      const sigs = mangaSignature(m);
      const isDuplicate = sigs.length > 0 && sigs.some((sig) => existingSignatures.has(sig));
      if (isDuplicate) {
        mangasSkipped++;
        continue;
      }
      const { id, ...rest } = m;
      mangasToAdd.push({ ...rest, userId: currentUserId });
      sigs.forEach((sig) => existingSignatures.add(sig)); // évite les doublons internes au fichier importé
      mangasAdded++;
    }
    if (mangasToAdd.length > 0) await mangaRepository.bulkAdd(mangasToAdd);

    const existingItems = (
      await Promise.all(
        ALL_COLLECTIBLE_TYPES.map((type) => collectibleRepository.getSummaryForUserAndType(currentUserId, type))
      )
    ).flat();
    const existingItemSignatures = new Set(existingItems.map(collectibleSignature));

    let itemsAdded = 0;
    let itemsSkipped = 0;
    const itemsToAdd: any[] = [];

    for (const c of backupData.collectibles || []) {
      const sig = collectibleSignature(c);
      if (existingItemSignatures.has(sig)) {
        itemsSkipped++;
        continue;
      }
      const { id, ...rest } = c;
      itemsToAdd.push({ ...rest, userId: currentUserId });
      existingItemSignatures.add(sig);
      itemsAdded++;
    }
    if (itemsToAdd.length > 0) await collectibleRepository.bulkAdd(itemsToAdd);

    return { mangasAdded, mangasSkipped, itemsAdded, itemsSkipped };
  }

  async restoreFromLocalStorage(currentUserId: string): Promise<{ success: boolean; message: string }> {
    try {
      const backupStr = localStorage.getItem(this.BACKUP_KEY);
      if (!backupStr) return { success: false, message: 'Aucune sauvegarde automatique trouvée sur cet appareil.' };
      const backupData: BackupData = JSON.parse(backupStr);

      const result = await this.mergeImport(backupData, currentUserId);
      return {
        success: true,
        message: `${result.mangasAdded} manga(s) et ${result.itemsAdded} autre(s) élément(s) importé(s). ${
          result.mangasSkipped + result.itemsSkipped
        } déjà présent(s) ignoré(s).`,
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

      if (result.mangasAdded === 0 && result.itemsAdded === 0) {
        return {
          success: true,
          message: `Aucun nouvel élément : les ${result.mangasSkipped + result.itemsSkipped} élément(s) du fichier sont déjà dans ta collection.`,
        };
      }

      return {
        success: true,
        message: `${result.mangasAdded} manga(s) et ${result.itemsAdded} autre(s) élément(s) importé(s). ${
          result.mangasSkipped + result.itemsSkipped
        } déjà présent(s) ignoré(s).`,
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

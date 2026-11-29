// Miniatures pour l'affichage en liste : les images d'origine (photos
// complètes en base64) sont lourdes à relire et à afficher. On garde en copie
// locale une version réduite, qui s'ouvre instantanément ; l'image complète
// n'est chargée que quand on ouvre la fiche / le plein écran.

export function imgSig(src?: string): string {
  return src ? `${src.length}:${src.slice(-24)}` : '';
}

const SMALL_ENOUGH = 60_000; // caractères base64 : en dessous, inutile de réduire

export function makeThumb(src: string, maxSide: number, quality = 0.75): Promise<string> {
  return new Promise((resolve) => {
    if (!src.startsWith('data:image') || src.length < SMALL_ENOUGH) {
      resolve(src);
      return;
    }
    const img = new Image();
    img.onload = () => {
      try {
        const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(src);
        ctx.drawImage(img, 0, 0, w, h);
        const out = canvas.toDataURL('image/jpeg', quality);
        resolve(out.length < src.length ? out : src);
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

/** Réduit une photo avant enregistrement (pages d'artbook, etc.) */
export function compressImage(src: string, maxSide = 1400, quality = 0.78): Promise<string> {
  return new Promise((resolve) => {
    if (!src.startsWith('data:image')) return resolve(src);
    const img = new Image();
    img.onload = () => {
      try {
        const ratio = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * ratio));
        canvas.height = Math.max(1, Math.round(img.height * ratio));
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(src);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const out = canvas.toDataURL('image/jpeg', quality);
        resolve(out.length < src.length ? out : src);
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

type WithSig = { id?: number; imgSig?: string };

/**
 * Remplace l'image principale de chaque élément par une miniature.
 * - Les miniatures déjà présentes dans la copie locale sont réutilisées
 *   (si l'image n'a pas changé) : rien à recalculer.
 * - Les autres sont calculées en arrière-plan, par petits lots, et
 *   `onProgress` est appelé pour rafraîchir l'écran au fur et à mesure.
 */
export async function applyThumbs<T extends WithSig>(
  fresh: T[],
  cached: T[],
  getImg: (item: T) => string | undefined,
  setImg: (item: T, img: string) => T,
  maxSide: number,
  onProgress: (items: T[]) => void,
  isStale: () => boolean = () => false
): Promise<T[]> {
  const cachedById = new Map<number, T>();
  cached.forEach((c) => {
    if (c.id !== undefined) cachedById.set(c.id, c);
  });

  const result: T[] = [];
  const todo: number[] = [];
  fresh.forEach((f, i) => {
    const img = getImg(f);
    const sig = imgSig(img);
    const c = f.id !== undefined ? cachedById.get(f.id) : undefined;
    const cachedImg = c ? getImg(c) : undefined;
    if (c && c.imgSig === sig && cachedImg) {
      result.push({ ...setImg(f, cachedImg), imgSig: sig });
    } else {
      result.push({ ...f, imgSig: sig });
      if (img && img.length >= SMALL_ENOUGH) todo.push(i);
    }
  });

  if (todo.length === 0) return result;

  // Les éléments sans miniature s'affichent d'abord avec l'image d'origine
  onProgress([...result]);

  for (let k = 0; k < todo.length; k += 4) {
    if (isStale()) return result;
    const batch = todo.slice(k, k + 4);
    await Promise.all(
      batch.map(async (i) => {
        const original = getImg(result[i]);
        if (!original) return;
        const thumb = await makeThumb(original, maxSide);
        result[i] = { ...setImg(result[i], thumb), imgSig: result[i].imgSig };
      })
    );
    onProgress([...result]);
    await new Promise((r) => setTimeout(r, 0));
  }
  return result;
}

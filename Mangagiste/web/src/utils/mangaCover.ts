import { MangaVolume } from '../types';

// Couverture à afficher pour un manga dans les listes : celle choisie
// manuellement, sinon le volume 1, sinon la première image trouvée.
export function computeCoverImage(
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
  for (const v of [...volumes].sort((a, b) => a.numero - b.numero)) {
    const img = v.coverImages.find(Boolean);
    if (img) return img;
  }
  return undefined;
}

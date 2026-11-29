/**
 * Découpe une liste de lignes à insérer en paquets dont le poids JSON estimé
 * reste sous `maxBytes`, plutôt qu'un nombre fixe d'éléments — utile quand
 * certains éléments (photos en base64) peuvent être beaucoup plus lourds que
 * d'autres, pour éviter qu'un paquet dépasse une limite de taille réseau/
 * serveur et fasse échouer tout l'envoi.
 */
export function chunkRowsBySize<T>(rows: T[], maxBytes = 1_500_000): T[][] {
  const chunks: T[][] = [];
  let current: T[] = [];
  let currentSize = 0;

  for (const row of rows) {
    const rowSize = JSON.stringify(row).length;
    if (current.length > 0 && currentSize + rowSize > maxBytes) {
      chunks.push(current);
      current = [];
      currentSize = 0;
    }
    current.push(row);
    currentSize += rowSize;
  }
  if (current.length > 0) chunks.push(current);

  return chunks;
}

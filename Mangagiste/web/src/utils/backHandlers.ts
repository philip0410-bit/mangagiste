// Pile de "retours" pour le bouton retour matériel du téléphone :
// une fenêtre superposée (ex. visionneuse d'image) s'y inscrit pour être
// fermée en premier.
const stack: (() => void)[] = [];

export function pushBackHandler(fn: () => void): () => void {
  stack.push(fn);
  return () => {
    const i = stack.lastIndexOf(fn);
    if (i >= 0) stack.splice(i, 1);
  };
}

/** Renvoie true si un retour a été traité */
export function runTopBackHandler(): boolean {
  const fn = stack[stack.length - 1];
  if (!fn) return false;
  fn();
  return true;
}

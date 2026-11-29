import { useState, useEffect } from 'react';

// Doit correspondre aux breakpoints Tailwind utilisés par les grilles
// (sm: 640px, md: 768px) et au nombre de colonnes qui leur est associé.
const BREAKPOINTS: { minWidth: number; columns: number }[] = [
  { minWidth: 768, columns: 6 }, // md
  { minWidth: 640, columns: 4 }, // sm
  { minWidth: 0, columns: 3 }, // par défaut (mobile étroit / téléphone plié)
];

function getColumnsForWidth(width: number): number {
  const match = BREAKPOINTS.find((b) => width >= b.minWidth);
  return match ? match.columns : 3;
}

/**
 * Renvoie le nombre de colonnes actuellement affiché par les grilles de
 * couvertures, et se met à jour automatiquement quand la largeur change
 * (redimensionnement de fenêtre, rotation, ou pliage/dépliage d'un
 * téléphone à écran pliable).
 */
export function useResponsiveColumns(): number {
  const [columns, setColumns] = useState<number>(() =>
    typeof window !== 'undefined' ? getColumnsForWidth(window.innerWidth) : 3
  );

  useEffect(() => {
    const handleResize = () => {
      setColumns(getColumnsForWidth(window.innerWidth));
    };
    window.addEventListener('resize', handleResize);
    // 'orientationchange' se déclenche de façon plus fiable que 'resize'
    // sur certains appareils pliables au moment du pliage/dépliage.
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  return columns;
}

import { DEFAULT_FILM_GENRES, DEFAULT_MUSIC_GENRES, DEFAULT_PORTFOLIO_CATEGORIES } from '../types';

type GenreKind = 'film' | 'music' | 'portfolio';

const STORAGE_KEYS: Record<GenreKind, string> = {
  film: 'custom_film_genres',
  music: 'custom_music_genres',
  portfolio: 'custom_portfolio_categories',
};

const DEFAULTS: Record<GenreKind, readonly string[]> = {
  film: DEFAULT_FILM_GENRES,
  music: DEFAULT_MUSIC_GENRES,
  portfolio: DEFAULT_PORTFOLIO_CATEGORIES,
};

function getCustomGenres(kind: GenreKind): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS[kind]);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function getAllGenres(kind: GenreKind): string[] {
  const custom = getCustomGenres(kind);
  const defaults = DEFAULTS[kind];
  const all = [...defaults, ...custom.filter((g) => !defaults.includes(g as any))];
  return all.sort((a, b) => a.localeCompare(b));
}

function addCustomGenre(kind: GenreKind, genre: string): string[] {
  const trimmed = genre.trim();
  if (!trimmed) return getCustomGenres(kind);
  const custom = getCustomGenres(kind);
  const defaults = DEFAULTS[kind];
  if (
    custom.some((g) => g.toLowerCase() === trimmed.toLowerCase()) ||
    defaults.some((g) => g.toLowerCase() === trimmed.toLowerCase())
  ) {
    return custom;
  }
  const updated = [...custom, trimmed];
  localStorage.setItem(STORAGE_KEYS[kind], JSON.stringify(updated));
  return updated;
}

function removeCustomGenre(kind: GenreKind, genre: string): string[] {
  const updated = getCustomGenres(kind).filter((g) => g !== genre);
  localStorage.setItem(STORAGE_KEYS[kind], JSON.stringify(updated));
  return updated;
}

// Genres de films (DVD)
export const getCustomFilmGenres = () => getCustomGenres('film');
export const getAllFilmGenres = () => getAllGenres('film');
export const addCustomFilmGenre = (genre: string) => addCustomGenre('film', genre);
export const removeCustomFilmGenre = (genre: string) => removeCustomGenre('film', genre);

// Genres musicaux (CD/Vinyles)
export const getCustomMusicGenres = () => getCustomGenres('music');
export const getAllMusicGenres = () => getAllGenres('music');
export const addCustomMusicGenre = (genre: string) => addCustomGenre('music', genre);
export const removeCustomMusicGenre = (genre: string) => removeCustomGenre('music', genre);

// Disciplines créatives (Portfolio)
export const getCustomPortfolioCategories = () => getCustomGenres('portfolio');
export const getAllPortfolioCategories = () => getAllGenres('portfolio');
export const addCustomPortfolioCategory = (category: string) => addCustomGenre('portfolio', category);
export const removeCustomPortfolioCategory = (category: string) => removeCustomGenre('portfolio', category);

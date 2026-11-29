import { Capacitor, CapacitorHttp } from '@capacitor/core';

// Recherche de livres coréens via l'API Open d'Aladin (aladin.co.kr).
// Chaque tome y est un livre à part entière : couverture, auteur, éditeur,
// date de sortie et ISBN sont fournis volume par volume.

const KEY_STORAGE = 'aladin_ttb_key';
const API_BASE = 'https://www.aladin.co.kr';
const IMG_BASE = 'https://image.aladin.co.kr';

// Clé par défaut, utilisée sur tous les appareils. Une clé saisie à la main
// dans le bloc de recherche ("Modifier la clé") prend le dessus.
const DEFAULT_KEY = 'ttbtakjee742036001';

export const getAladinKey = (): string => {
  try {
    return localStorage.getItem(KEY_STORAGE) || DEFAULT_KEY;
  } catch {
    return DEFAULT_KEY;
  }
};

export const setAladinKey = (key: string): void => {
  try {
    if (key.trim()) localStorage.setItem(KEY_STORAGE, key.trim());
    else localStorage.removeItem(KEY_STORAGE);
  } catch {
    /* stockage indisponible : la clé devra être ressaisie */
  }
};

export interface AladinBook {
  title: string; // titre complet du livre, ex : "강철의 연금술사 27 (완결)"
  seriesTitle: string; // titre de la série sans le numéro, ex : "강철의 연금술사"
  volumeNumber?: number;
  author: string;
  illustrator?: string;
  publisher: string;
  pubDate: string; // AAAA-MM-JJ
  year?: number;
  coverUrl?: string;
  isbn13?: string;
  link?: string;
}

export type AladinStatus = 'ok' | 'empty' | 'nokey' | 'error';

export interface AladinOutcome {
  status: AladinStatus;
  results: AladinBook[];
  errorMessage?: string;
}

// --- Découpage des titres et des auteurs -----------------------------------

export function splitTitleAndVolume(rawTitle: string): { seriesTitle: string; volumeNumber?: number } {
  let t = (rawTitle || '').trim();
  t = t.replace(/^\[[^\]]*\]\s*/, ''); // préfixe type "[고화질]"
  while (/\s*\([^)]*\)\s*$/.test(t)) t = t.replace(/\s*\([^)]*\)\s*$/, ''); // suffixes "(완결)", "(특장판)"
  const m = t.match(/^(.*?)\s*(\d{1,3})$/);
  if (m && m[1]) return { seriesTitle: m[1].trim(), volumeNumber: parseInt(m[2], 10) };
  return { seriesTitle: t };
}

export function parseAladinAuthors(raw: string): { author: string; illustrator?: string } {
  const parts = (raw || '').split(',').map((p) => p.trim()).filter(Boolean);
  const clean = (p: string) => p.replace(/\s*\([^)]*\)\s*$/, '').trim();
  const writer = parts.find((p) => /지은이|원작|글/.test(p)) ?? parts[0];
  const drawer = parts.find((p) => /그림|만화|작화/.test(p));
  return {
    author: writer ? clean(writer) : '',
    illustrator: drawer ? clean(drawer) : undefined,
  };
}

// --- Réseau : un chemin différent selon l'endroit où tourne l'app ------------
// Aladin n'autorise pas les appels directs depuis un navigateur : sur Android
// on passe par le réseau natif, dans le programme PC par une règle du
// programme, et avec "npm run dev" par le proxy de Vite.

const isNative = (): boolean => Capacitor.isNativePlatform();
const isElectron = (): boolean => typeof window !== 'undefined' && window.location.protocol === 'app:';

const viaDevProxy = (url: string): string => url.replace(API_BASE, '/aladin-api').replace(IMG_BASE, '/aladin-img');

async function getText(url: string): Promise<string> {
  if (isNative()) {
    const res = await CapacitorHttp.get({ url, responseType: 'text', connectTimeout: 15000, readTimeout: 20000 });
    if (res.status >= 400) throw new Error(`HTTP ${res.status}`);
    return typeof res.data === 'string' ? res.data : JSON.stringify(res.data);
  }
  const res = await fetch(isElectron() ? url : viaDevProxy(url));
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

// Aladin laisse parfois des retours à la ligne bruts dans ses textes, ce qui
// rend le JSON invalide : on les remplace par des espaces avant de relire.
export function parseAladinJson(text: string): any {
  const cleaned = text.trim().replace(/;+\s*$/, '');
  try {
    return JSON.parse(cleaned);
  } catch {
    return JSON.parse(cleaned.replace(/[\u0000-\u001F]+/g, ' '));
  }
}

export function mapAladinItems(data: any, preferVolume?: number): AladinBook[] {
  const items: any[] = Array.isArray(data?.item) ? data.item : [];
  let books: AladinBook[] = items.map((it) => {
    const { seriesTitle, volumeNumber } = splitTitleAndVolume(it.title || '');
    const { author, illustrator } = parseAladinAuthors(it.author || '');
    const pubDate: string = it.pubDate || '';
    const year = parseInt(pubDate.slice(0, 4), 10);
    return {
      title: it.title || '',
      seriesTitle,
      volumeNumber,
      author,
      illustrator,
      publisher: it.publisher || '',
      pubDate,
      year: Number.isFinite(year) ? year : undefined,
      coverUrl: it.cover ? String(it.cover).replace(/^http:\/\//, 'https://') : undefined,
      isbn13: it.isbn13 || undefined,
      link: it.link || undefined,
    };
  });

  // On garde les mangas (catégorie "만화") ; s'il n'y en a aucun, on montre tout
  const manga = books.filter((_b, i) => String(items[i]?.categoryName || '').includes('만화'));
  if (manga.length > 0) books = manga;

  // Tome demandé en premier, puis par série et numéro croissant
  books.sort((a, b) => {
    if (preferVolume != null) {
      const pa = a.volumeNumber === preferVolume ? 0 : 1;
      const pb = b.volumeNumber === preferVolume ? 0 : 1;
      if (pa !== pb) return pa - pb;
    }
    if (a.seriesTitle !== b.seriesTitle) return a.seriesTitle.localeCompare(b.seriesTitle, 'ko');
    return (a.volumeNumber ?? 0) - (b.volumeNumber ?? 0);
  });
  return books;
}

export async function searchAladin(query: string, preferVolume?: number): Promise<AladinOutcome> {
  const key = getAladinKey();
  if (!key) return { status: 'nokey', results: [] };
  const q = query.trim();
  if (!q) return { status: 'empty', results: [] };

  const params = new URLSearchParams({
    ttbkey: key,
    Query: q,
    QueryType: 'Title',
    MaxResults: '40',
    start: '1',
    SearchTarget: 'Book',
    Cover: 'Big',
    output: 'js',
    Version: '20131101',
  });

  try {
    const text = await getText(`${API_BASE}/ttb/api/ItemSearch.aspx?${params.toString().replace(/\+/g, '%20')}`);
    const data = parseAladinJson(text);
    if (data?.errorCode) {
      return { status: 'error', results: [], errorMessage: data.errorMessage || `Erreur ${data.errorCode}` };
    }
    const results = mapAladinItems(data, preferVolume);
    return { status: results.length > 0 ? 'ok' : 'empty', results };
  } catch (error: any) {
    console.error('Recherche Aladin impossible :', error);
    return { status: 'error', results: [], errorMessage: error?.message || 'Impossible de contacter Aladin.' };
  }
}

// Télécharge la couverture pour l'enregistrer dans l'app (visible hors-ligne,
// comme une photo importée). En cas d'échec on garde le lien distant.
export async function fetchAladinImageAsDataUrl(url: string): Promise<string> {
  const https = url.replace(/^http:\/\//, 'https://');
  try {
    if (isNative()) {
      const res = await CapacitorHttp.get({ url: https, responseType: 'blob', connectTimeout: 15000, readTimeout: 20000 });
      const headers = res.headers || {};
      const type = String(headers['Content-Type'] || headers['content-type'] || 'image/jpeg').split(';')[0];
      if (res.status >= 400 || typeof res.data !== 'string') throw new Error(`HTTP ${res.status}`);
      return `data:${type};base64,${res.data}`;
    }
    const response = await fetch(isElectron() ? https : viaDevProxy(https));
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    console.warn('Couverture Aladin : enregistrement impossible, lien conservé :', error);
    return https;
  }
}

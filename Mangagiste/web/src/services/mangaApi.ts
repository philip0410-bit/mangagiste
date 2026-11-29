export interface MangaSearchResult {
  title: string;
  titleJapanese?: string;
  author?: string;
  year?: number;
  coverUrl?: string;
  synopsis?: string;
  genres?: string[];
}

export type MangaSearchStatus = 'idle' | 'searching' | 'ok' | 'empty' | 'error';

export interface MangaSearchOutcome {
  status: MangaSearchStatus;
  results: MangaSearchResult[];
  errorMessage?: string;
}

const RETRYABLE_STATUSES = [429, 502, 503, 504];
const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 900;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Requête GraphQL AniList : recherche de mangas par titre.
// AniList (https://anilist.co) sert ses données depuis sa propre base,
// contrairement à Jikan qui interroge MyAnimeList en direct à chaque
// recherche — ce qui le rend nettement plus fiable pour cet usage.
const ANILIST_QUERY = `
query ($search: String) {
  Page(perPage: 8) {
    media(search: $search, type: MANGA, sort: SEARCH_MATCH) {
      title {
        romaji
        english
        native
      }
      staff(perPage: 3, sort: RELEVANCE) {
        edges {
          role
          node {
            name {
              full
            }
          }
        }
      }
      startDate {
        year
      }
      coverImage {
        large
      }
      description(asHtml: false)
      genres
    }
  }
}`;

function stripHtml(text?: string): string | undefined {
  if (!text) return undefined;
  return text.replace(/<[^>]*>/g, '').trim() || undefined;
}

function pickAuthor(staffEdges: any[]): string | undefined {
  if (!staffEdges || staffEdges.length === 0) return undefined;
  const storyOrArt = staffEdges.find((e) => /story|art|creator|original/i.test(e.role || ''));
  return (storyOrArt || staffEdges[0])?.node?.name?.full || undefined;
}

/**
 * Recherche des informations de manga via l'API publique et gratuite
 * AniList (GraphQL). Aucune clé API nécessaire.
 * Doc : https://docs.anilist.co/
 *
 * Le service étant partagé, on retente automatiquement quelques fois en
 * cas d'erreur temporaire (429/502/503/504) avant d'abandonner.
 */
export async function searchMangaOnline(query: string): Promise<MangaSearchOutcome> {
  const trimmed = query.trim();
  if (!trimmed || trimmed.length < 2) {
    return { status: 'idle', results: [] };
  }

  const url = 'https://graphql.anilist.co';
  let lastErrorMessage = 'La recherche en ligne est indisponible pour le moment.';

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          query: ANILIST_QUERY,
          variables: { search: trimmed },
        }),
      });

      if (!response.ok) {
        console.log(`Recherche manga en ligne : réponse HTTP ${response.status} (tentative ${attempt}/${MAX_ATTEMPTS})`, url);
        lastErrorMessage = `Erreur ${response.status} du service de recherche.`;
        if (RETRYABLE_STATUSES.includes(response.status) && attempt < MAX_ATTEMPTS) {
          await wait(RETRY_DELAY_MS * attempt);
          continue;
        }
        return { status: 'error', results: [], errorMessage: lastErrorMessage };
      }

      const data = await response.json();
      const items = data?.data?.Page?.media || [];

      const results: MangaSearchResult[] = items.map((item: any): MangaSearchResult => {
        const staffEdges = item.staff?.edges || [];
        return {
          title: item.title?.english || item.title?.romaji || item.title?.native || '',
          titleJapanese: item.title?.native || undefined,
          author: pickAuthor(staffEdges),
          year: item.startDate?.year || undefined,
          coverUrl: item.coverImage?.large || undefined,
          synopsis: stripHtml(item.description),
          genres: item.genres || [],
        };
      });

      return { status: results.length > 0 ? 'ok' : 'empty', results };
    } catch (error) {
      console.log(`Recherche manga en ligne indisponible (tentative ${attempt}/${MAX_ATTEMPTS}) :`, error, url);
      lastErrorMessage = 'Impossible de contacter le service de recherche (vérifie ta connexion internet).';
      if (attempt < MAX_ATTEMPTS) {
        await wait(RETRY_DELAY_MS * attempt);
        continue;
      }
      return { status: 'error', results: [], errorMessage: lastErrorMessage };
    }
  }

  return { status: 'error', results: [], errorMessage: lastErrorMessage };
}

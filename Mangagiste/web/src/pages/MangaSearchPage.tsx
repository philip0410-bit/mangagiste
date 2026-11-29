import React, { useState, useEffect } from 'react';
import { applyThumbs } from '../utils/thumbs';
import { mangaRepository } from '../repositories/mangaRepository';
import { useResponsiveColumns } from '../hooks/useResponsiveColumns';
import { SETUP_SQL } from '../utils/setupSql';
import { Manga, MangaSearchFilters } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import {
  Plus,
  Download,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Search,
  BookOpen,
  LayoutGrid,
  Rows,
  AlignLeft,
} from 'lucide-react';
import * as XLSX from 'xlsx';

type ViewMode = 'grid' | 'list' | 'compact';

interface MangaSearchPageProps {
  onMangaClick: (manga: Manga) => void;
  onNewManga: () => void;
  onBack: () => void;
  refreshSignal?: number;
}

type SortField = 'titre' | 'auteur' | 'origine' | 'annee' | 'note' | 'numero' | 'categorie';
type SortOrder = 'asc' | 'desc';

export const MangaSearchPage: React.FC<MangaSearchPageProps> = ({
  onMangaClick,
  onNewManga,
  onBack,
  refreshSignal,
}) => {
  const { user } = useAuth();
  const { t, tv } = useLanguage();
  const [mangas, setMangas] = useState<Manga[]>([]);
  const [allMangasRaw, setAllMangasRaw] = useState<Manga[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [columnsMissing, setColumnsMissing] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);
  const [filters, setFilters] = useState<MangaSearchFilters>({});
  const [activeFilter, setActiveFilter] = useState<'all' | 'complete' | 'missing' | 'toBuy'>('all');
  const [showFilters, setShowFilters] = useState(false);

  // Mode d'affichage mémorisé indépendamment pour chaque onglet (Tous,
  // Complet, Incomplet, À acheter), avec des valeurs par défaut adaptées.
  const DEFAULT_VIEW_MODES: Record<string, ViewMode> = {
    all: 'grid',
    complete: 'list',
    missing: 'list',
    toBuy: 'compact',
  };
  const [viewModeByFilter, setViewModeByFilter] = useState<Record<string, ViewMode>>(() => {
    try {
      const saved = localStorage.getItem('manga_viewModeByFilter');
      return saved ? { ...DEFAULT_VIEW_MODES, ...JSON.parse(saved) } : DEFAULT_VIEW_MODES;
    } catch {
      return DEFAULT_VIEW_MODES;
    }
  });
  const viewMode = viewModeByFilter[activeFilter] || 'grid';

  useEffect(() => {
    localStorage.setItem('manga_viewModeByFilter', JSON.stringify(viewModeByFilter));
  }, [viewModeByFilter]);

  const cycleViewMode = () => {
    setViewModeByFilter((prev) => {
      const current = prev[activeFilter] || 'grid';
      const next: ViewMode = current === 'list' ? 'grid' : current === 'grid' ? 'compact' : 'list';
      return { ...prev, [activeFilter]: next };
    });
  };

  const viewModeIcon = viewMode === 'grid' ? LayoutGrid : viewMode === 'compact' ? AlignLeft : Rows;
  const viewModeLabel =
    viewMode === 'grid' ? t('view_grid') : viewMode === 'compact' ? t('view_compact') : t('view_list');

  // Charger les préférences depuis localStorage
  const [sortField, setSortField] = useState<SortField | null>(() => {
    const saved = localStorage.getItem('manga_sortField');
    return saved ? (saved as SortField) : null;
  });
  const [sortOrder, setSortOrder] = useState<SortOrder>(() => {
    const saved = localStorage.getItem('manga_sortOrder');
    return saved ? (saved as SortOrder) : 'asc';
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(() => {
    const saved = localStorage.getItem('manga_itemsPerPage');
    return saved ? parseInt(saved) : 20;
  });
  // Nombre de colonnes réellement affiché en ce moment (change avec la
  // largeur de l'écran, ex: téléphone plié/déplié, rotation, ordinateur).
  const columns = useResponsiveColumns();
  // En mode grille, le nombre d'éléments par page est toujours un multiple
  // exact du nombre de colonnes actuel, pour ne jamais laisser de case
  // vide en fin de page (sauf, inévitablement, sur la toute dernière page
  // si le total ne tombe pas juste).
  const GRID_ROWS_PER_PAGE = 3;
  const effectiveItemsPerPage = viewMode === 'grid' ? columns * GRID_ROWS_PER_PAGE : itemsPerPage;

  useEffect(() => {
    setCurrentPage(1);
  }, [columns, viewMode]);

  useEffect(() => {
    if (sortField) {
      localStorage.setItem('manga_sortField', sortField);
    } else {
      localStorage.removeItem('manga_sortField');
    }
  }, [sortField]);

  useEffect(() => {
    localStorage.setItem('manga_sortOrder', sortOrder);
  }, [sortOrder]);

  useEffect(() => {
    localStorage.setItem('manga_itemsPerPage', itemsPerPage.toString());
  }, [itemsPerPage]);

  // Fonction pour afficher les volumes manquants de manière intelligente
  // (s'appuie sur des champs déjà calculés — pas besoin des volumes complets
  // avec leurs images pour ça)
  const formatMissingVolumes = (manga: Manga): string => {
    if (manga.volumesTotal === 'en_cours') {
      const owned = manga.volumesCount ?? manga.volumes.length;
      if (owned === 0) {
        return '1, ...';
      }
      return `${owned + 1}, ...`;
    } else {
      const missing = manga.volumesManquants;

      if (missing.length === 0) {
        return '-';
      }

      if (missing.length > 8) {
        const first3 = missing.slice(0, 3).join(', ');
        const last3 = missing.slice(-3).join(', ');
        return `${first3}, ..., ${last3}`;
      }

      return missing.join(', ');
    }
  };

  // Renvoie la couverture choisie par l'utilisateur pour la liste, sinon celle du volume 1
  const getCoverImage = (manga: Manga): string | undefined => {
    if (manga.coverImage) return manga.coverImage;
    if (manga.coverVolumeNumero != null) {
      const vol = manga.volumes.find((v) => v.numero === manga.coverVolumeNumero);
      const img = vol?.coverImages[manga.coverImageIndex ?? 0];
      if (img) return img;
    }
    const firstVolume = manga.volumes.find((v) => v.numero === 1) || manga.volumes[0];
    if (firstVolume?.coverImages[0]) return firstVolume.coverImages[0];
    for (const v of [...manga.volumes].sort((a, b) => a.numero - b.numero)) {
      const img = v.coverImages.find(Boolean);
      if (img) return img;
    }
    return undefined;
  };

  // Récupération : affichage instantané depuis la copie locale (si elle
  // existe), puis rafraîchissement en arrière-plan depuis Supabase —
  // jamais à chaque frappe dans la recherche.
  const fetchSeq = React.useRef(0);

  const fetchMangas = async () => {
    if (!user?.id) return;
    const seq = ++fetchSeq.current;
    const isStale = () => seq !== fetchSeq.current;

    // 1) Affichage immédiat depuis la copie locale (miniatures)
    const cached = await mangaRepository.getCachedSummary(user.id);
    if (isStale()) return;
    if (cached.length > 0) {
      setAllMangasRaw(cached);
    }

    // 2) Mise à jour discrète depuis le serveur, en arrière-plan
    setLoadError(null);
    try {
      const fresh = await mangaRepository.getAllForUserSummary(user.id);
      if (isStale()) return;
      setColumnsMissing(mangaRepository.isSummaryColumnsMissing());
      setHasLoadedOnce(true);
      const final = await applyThumbs(
        fresh,
        cached,
        (m) => m.coverImage,
        (m, img) => ({ ...m, coverImage: img }),
        360,
        (items) => {
          if (!isStale()) setAllMangasRaw(items);
        },
        isStale
      );
      if (isStale()) return;
      setAllMangasRaw(final);
      mangaRepository.saveSummaryCache(user.id, final);
    } catch (error: any) {
      console.error('Rafraîchissement depuis le serveur impossible, affichage de la copie locale :', error);
      if (!isStale()) setLoadError(error?.message || 'Erreur inconnue');
    }
  };

  // Filtrage : recalculé instantanément en mémoire à chaque frappe/filtre,
  // sans aucun appel réseau.
  const applyFilters = () => {
    let results = allMangasRaw;

    if (activeFilter === 'complete') {
      results = results.filter((m) => m.complet);
    } else if (activeFilter === 'missing') {
      results = results.filter((m) => !m.complet);
    } else if (activeFilter === 'toBuy') {
      // Uniquement les mangas que tu as explicitement marqués "à acheter" :
      // toi seul décides ce qui doit apparaître ici (voir le bouton dédié
      // dans la fiche du manga), plutôt qu'un ajout automatique de tout ce
      // qui est incomplet.
      results = results.filter((m) => m.aAcheter);
    }

    if (filters.searchGeneral) {
      const search = filters.searchGeneral.toLowerCase();
      results = results.filter((m) => {
        const titlesMatch = Object.values(m.titres).some((title) =>
          title?.toLowerCase().includes(search)
        );
        const auteurMatch = m.auteur.toLowerCase().includes(search);
        const origineMatch = m.origine.toLowerCase().includes(search);
        return titlesMatch || auteurMatch || origineMatch;
      });
    }

    if (filters.titre) {
      const search = filters.titre.toLowerCase();
      results = results.filter((m) =>
        Object.values(m.titres).some((title) => title?.toLowerCase().includes(search))
      );
    }

    if (filters.auteur) {
      const search = filters.auteur.toLowerCase();
      results = results.filter((m) => m.auteur.toLowerCase().includes(search));
    }

    if (filters.annee) {
      results = results.filter((m) => m.anneeDebut === filters.annee);
    }

    if (filters.origine) {
      results = results.filter((m) => m.origine === filters.origine);
    }

    if (filters.langue) {
      results = results.filter((m) => m.versions.includes(filters.langue));
    }

    if (filters.note) {
      results = results.filter((m) => m.note === filters.note);
    }

    setMangas(results);
  };

  // Chargement réseau : au montage, au changement d'utilisateur, ou après
  // une vraie modification (refreshSignal) — jamais à chaque frappe.
  useEffect(() => {
    fetchMangas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (refreshSignal !== undefined) {
      fetchMangas();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshSignal]);

  // Filtrage : recalcul instantané en local, sans requête réseau
  useEffect(() => {
    applyFilters();
    setCurrentPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allMangasRaw, filters, activeFilter]);

  const getSortedMangas = () => {
    if (!sortField) return mangas;

    return [...mangas].sort((a, b) => {
      let aVal: any;
      let bVal: any;

      switch (sortField) {
        case 'titre':
          aVal = a.titres[a.titreAffiche] || a.titres.french || a.titres.korean || a.titres.japanese || '';
          bVal = b.titres[b.titreAffiche] || b.titres.french || b.titres.korean || b.titres.japanese || '';
          break;
        case 'auteur':
          aVal = a.auteur;
          bVal = b.auteur;
          break;
        case 'origine':
          aVal = a.origine;
          bVal = b.origine;
          break;
        case 'annee':
          aVal = a.anneeDebut;
          bVal = b.anneeDebut;
          break;
        case 'note':
          aVal = a.note;
          bVal = b.note;
          break;
        case 'numero':
          aVal = a.volumesCount ?? a.volumes.length;
          bVal = b.volumesCount ?? b.volumes.length;
          break;
        case 'categorie':
          aVal = (a.categories || [])[0] || '';
          bVal = (b.categories || [])[0] || '';
          break;
        default:
          return 0;
      }

      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return sortOrder === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }

      return sortOrder === 'asc' ? aVal - bVal : bVal - aVal;
    });
  };

  const paginatedMangas = () => {
    const sorted = getSortedMangas();
    const startIndex = (currentPage - 1) * effectiveItemsPerPage;
    return sorted.slice(startIndex, startIndex + effectiveItemsPerPage);
  };

  const totalPages = Math.ceil(mangas.length / effectiveItemsPerPage);

  // Glisser à gauche/droite sur la liste = page suivante/précédente
  const listTouchStartX = React.useRef<number | null>(null);
  const handleListTouchStart = (e: React.TouchEvent) => {
    listTouchStartX.current = e.touches[0].clientX;
  };
  const handleListTouchEnd = (e: React.TouchEvent) => {
    if (listTouchStartX.current === null) return;
    const deltaX = e.changedTouches[0].clientX - listTouchStartX.current;
    const SWIPE_THRESHOLD = 60;
    if (deltaX < -SWIPE_THRESHOLD && currentPage < totalPages) {
      setCurrentPage((p) => Math.min(totalPages, p + 1));
    } else if (deltaX > SWIPE_THRESHOLD && currentPage > 1) {
      setCurrentPage((p) => Math.max(1, p - 1));
    }
    listTouchStartX.current = null;
  };

  const handleClear = () => {
    setFilters({});
    setActiveFilter('all');
    setSortField(null);
    setSortOrder('asc');
    setCurrentPage(1);
  };

  const handleExport = () => {
    const exportData = mangas.map((m) => ({
      'Titre (FR)': m.titres.french || '',
      'Titre (KR)': m.titres.korean || '',
      'Titre (JP)': m.titres.japanese || '',
      Auteur: m.auteur,
      Dessinateur: m.dessinateur || m.auteur,
      Année: m.anneeDebut,
      Origine: m.origine,
      Versions: m.versions.join(', '),
      Volumes: m.volumesCount ?? m.volumes.length,
      'Volumes Total': m.volumesTotal === 'en_cours' ? 'En cours' : m.volumesTotal,
      'Volumes Manquants': formatMissingVolumes(m),
      Note: m.note,
      Complet: m.complet ? 'Oui' : 'Non',
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Mangas');
    XLSX.writeFile(wb, 'mangagiste_export.xlsx');
  };

  const completionPct = mangas.length > 0
    ? Math.round((mangas.filter((m) => m.complet).length / mangas.length) * 100)
    : 0;

  const filterPills: { key: 'all' | 'complete' | 'missing' | 'toBuy'; label: string }[] = [
    { key: 'all', label: t('filter_all') },
    { key: 'complete', label: t('filter_complete') },
    { key: 'missing', label: t('filter_missing') },
    { key: 'toBuy', label: t('filter_toBuy') },
  ];

  return (
    <div className="px-4 pt-4 pb-8">
      {/* En-tête */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <button
            onClick={onBack}
            aria-label={t('back_to_home')}
            className="w-9 h-9 rounded-full bg-bg-card flex items-center justify-center text-gray-300 shrink-0"
          >
            <ChevronLeft size={18} />
          </button>
          <h1 className="text-2xl font-bold text-white truncate">{t('my_mangas')}</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={cycleViewMode}
            title={t('view_mode_tooltip', { mode: viewModeLabel })}
            aria-label={t('change_view')}
            className="w-10 h-10 rounded-full bg-bg-card text-gray-300 flex items-center justify-center"
          >
            {React.createElement(viewModeIcon, { size: 18 })}
          </button>
          <button
            onClick={() => setShowFilters((v) => !v)}
            title={t('advanced_filters')}
            aria-label={t('advanced_filters')}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
              showFilters ? 'bg-primary text-white' : 'bg-bg-card text-gray-300'
            }`}
          >
            <SlidersHorizontal size={18} />
          </button>
          <button
            onClick={onNewManga}
            title={t('new_manga')}
            aria-label={t('new_manga')}
            className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-white shadow-lg shadow-primary/30"
          >
            <Plus size={20} />
          </button>
        </div>
      </div>

      {/* Recherche */}
      <div className="relative mb-3">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
        <input
          type="text"
          placeholder={t('search_placeholder')}
          value={filters.searchGeneral || ''}
          onChange={(e) => setFilters({ ...filters, searchGeneral: e.target.value })}
          className="w-full bg-bg-input text-white placeholder-gray-500 rounded-xl pl-9 pr-4 py-2.5 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50"
        />
      </div>

      {/* Filtres rapides */}
      <div className="flex gap-2 overflow-x-auto pb-1 mb-4 -mx-4 px-4" style={{ scrollbarWidth: 'none' }}>
        {filterPills.map((f) => (
          <button
            key={f.key}
            onClick={() => setActiveFilter(f.key)}
            className={`shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
              activeFilter === f.key ? 'bg-primary text-white' : 'bg-bg-card text-gray-300'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Panneau de filtres avancés */}
      {showFilters && (
        <div className="bg-bg-card rounded-2xl p-4 mb-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              placeholder={t('filter_title')}
              value={filters.titre || ''}
              onChange={(e) => setFilters({ ...filters, titre: e.target.value })}
              className="bg-bg-input text-white placeholder-gray-500 rounded-lg px-3 py-2 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            <input
              type="text"
              placeholder={t('filter_author')}
              value={filters.auteur || ''}
              onChange={(e) => setFilters({ ...filters, auteur: e.target.value })}
              className="bg-bg-input text-white placeholder-gray-500 rounded-lg px-3 py-2 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            <input
              type="number"
              placeholder={t('filter_year')}
              value={filters.annee || ''}
              onChange={(e) => setFilters({ ...filters, annee: parseInt(e.target.value) || undefined })}
              className="bg-bg-input text-white placeholder-gray-500 rounded-lg px-3 py-2 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            <select
              value={filters.origine || ''}
              onChange={(e) => setFilters({ ...filters, origine: e.target.value })}
              className="bg-bg-input text-white rounded-lg px-3 py-2 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50"
            >
              <option value="">{t('filter_origin')}</option>
              <option value="Japon">{tv('Japon')}</option>
              <option value="Corée du Sud">{tv('Corée du Sud')}</option>
              <option value="Chine">{tv('Chine')}</option>
              <option value="France">{tv('France')}</option>
            </select>
            <select
              value={filters.langue || ''}
              onChange={(e) => setFilters({ ...filters, langue: e.target.value })}
              className="bg-bg-input text-white rounded-lg px-3 py-2 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50"
            >
              <option value="">{t('filter_version')}</option>
              <option value="Français">{tv('Français')}</option>
              <option value="Coréen">{tv('Coréen')}</option>
              <option value="Japonais">{tv('Japonais')}</option>
              <option value="Anglais">{tv('Anglais')}</option>
            </select>
            <select
              value={filters.note || ''}
              onChange={(e) => setFilters({ ...filters, note: parseInt(e.target.value) || undefined })}
              className="bg-bg-input text-white rounded-lg px-3 py-2 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50"
            >
              <option value="">{t('filter_note')}</option>
              <option value="5">★★★★★</option>
              <option value="4">★★★★</option>
              <option value="3">★★★</option>
              <option value="2">★★</option>
              <option value="1">★</option>
            </select>
          </div>

          {/* Tri */}
          <div className="grid grid-cols-2 gap-3">
            <select
              value={sortField || ''}
              onChange={(e) => setSortField((e.target.value as SortField) || null)}
              className="bg-bg-input text-white rounded-lg px-3 py-2 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50"
            >
              <option value="">{t('sort_by')}</option>
              <option value="titre">{t('sort_title')}</option>
              <option value="auteur">{t('sort_author')}</option>
              <option value="categorie">{t('sort_category')}</option>
              <option value="origine">{t('sort_origin')}</option>
              <option value="annee">{t('sort_year')}</option>
              <option value="note">{t('sort_note')}</option>
              <option value="numero">{t('sort_volumeCount')}</option>
            </select>
            <button
              type="button"
              onClick={() => setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
              className="bg-bg-input text-white rounded-lg px-3 py-2 text-sm border border-white/5 flex items-center justify-center gap-2"
            >
              {sortOrder === 'asc' ? t('sort_asc') : t('sort_desc')}
            </button>
          </div>
          <div className="flex gap-2 pt-1">
            <button
              onClick={handleClear}
              className="flex-1 py-2 rounded-lg bg-white/5 text-gray-300 text-sm font-medium hover:bg-white/10 transition-colors"
            >
              {t('reset')}
            </button>
            <button
              onClick={handleExport}
              className="flex-1 flex items-center justify-center gap-2 py-2 rounded-lg bg-white/5 text-gray-300 text-sm font-medium hover:bg-white/10 transition-colors"
            >
              <Download size={14} />
              {t('export')}
            </button>
          </div>
        </div>
      )}

      {/* Statistiques */}
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="bg-bg-card rounded-2xl p-4">
          <p className="text-xs text-gray-400 uppercase tracking-wide">{t('total_mangas')}</p>
          <p className="text-2xl font-bold text-white mt-1">{mangas.length}</p>
        </div>
        <div className="bg-bg-card rounded-2xl p-4">
          <p className="text-xs text-gray-400 uppercase tracking-wide">{t('completion')}</p>
          <p className="text-2xl font-bold text-primary mt-1">{completionPct}%</p>
        </div>
      </div>

      {(loadError || columnsMissing) && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 mb-4 text-sm">
          {loadError && (
            <p className="text-amber-300">
              {t('list_refresh_failed')} <span className="text-amber-200/80 break-words">{loadError}</span>
            </p>
          )}
          {columnsMissing && (
            <>
              <p className="text-amber-300">{t('list_setup_needed')}</p>
              <pre className="mt-2 bg-black/30 rounded-lg p-2 text-[11px] text-gray-300 overflow-x-auto whitespace-pre-wrap">{SETUP_SQL}</pre>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(SETUP_SQL);
                    setSqlCopied(true);
                  } catch {
                    /* le texte reste sélectionnable manuellement */
                  }
                }}
                className="mt-2 px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-200 text-xs font-medium"
              >
                {sqlCopied ? t('copied') : t('copy_sql')}
              </button>
            </>
          )}
        </div>
      )}

      {/* Liste (glissement horizontal = page précédente/suivante) */}
      <div onTouchStart={handleListTouchStart} onTouchEnd={handleListTouchEnd} className="touch-pan-y">
      {mangas.length === 0 ? (
        <div className="text-center text-gray-500 py-16">
          <BookOpen size={32} className="mx-auto mb-3 opacity-40" />
          {loadError ? (
            <>
              <p className="text-red-400 text-sm px-4">{t('list_load_error')}</p>
              <p className="text-xs mt-2 px-4 break-words">{loadError}</p>
            </>
          ) : !hasLoadedOnce && allMangasRaw.length === 0 ? (
            t('loading')
          ) : (
            t('no_manga_yet')
          )}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="flex flex-wrap justify-center gap-3">
          {paginatedMangas().map((manga) => {
            const cover = getCoverImage(manga);
            const title =
              manga.titres[manga.titreAffiche] ||
              manga.titres.french ||
              manga.titres.korean ||
              manga.titres.japanese;
            return (
              <button
                key={manga.id}
                onClick={() => onMangaClick(manga)}
                className="text-left w-[calc((100%-1.5rem)/3)] sm:w-[calc((100%-2.25rem)/4)] md:w-[calc((100%-3.75rem)/6)]"
              >
                <div className="aspect-[3/4] rounded-xl bg-bg-input overflow-hidden relative">
                  {cover ? (
                    <img src={cover} alt={title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <BookOpen size={22} className="text-gray-600" />
                    </div>
                  )}
                  {manga.complet && (
                    <span className="absolute top-1.5 right-1.5 bg-accent-green text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                      ✓
                    </span>
                  )}
                </div>
                <p className="text-white text-xs font-medium mt-1.5 truncate">{title}</p>
              </button>
            );
          })}
        </div>
      ) : viewMode === 'compact' ? (
        <div className="bg-bg-card rounded-2xl divide-y divide-white/5 overflow-hidden">
          {paginatedMangas().map((manga) => {
            const owned = manga.volumesCount ?? manga.volumes.length;
            const total = manga.volumesTotal === 'en_cours' ? null : manga.volumesTotal;
            const title =
              manga.titres[manga.titreAffiche] ||
              manga.titres.french ||
              manga.titres.korean ||
              manga.titres.japanese;
            return (
              <button
                key={manga.id}
                onClick={() => onMangaClick(manga)}
                className="w-full text-left px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/5 transition-colors"
              >
                <span className="min-w-0">
                  <span className="block text-white font-medium truncate">{title}</span>
                  <span className="block text-gray-400 text-xs truncate">{manga.auteur}</span>
                </span>
                <span
                  className={`shrink-0 text-xs font-medium ${
                    manga.complet ? 'text-accent-green' : 'text-gray-400'
                  }`}
                >
                  {manga.complet ? t('finished') : `${owned}${total ? `/${total}` : ''}`}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {paginatedMangas().map((manga) => {
            const cover = getCoverImage(manga);
            const owned = manga.volumesCount ?? manga.volumes.length;
            const total = manga.volumesTotal === 'en_cours' ? null : manga.volumesTotal;
            const pct = total ? Math.min(100, Math.round((owned / total) * 100)) : owned > 0 ? 10 : 0;
            const title =
              manga.titres[manga.titreAffiche] ||
              manga.titres.french ||
              manga.titres.korean ||
              manga.titres.japanese;

            return (
              <button
                key={manga.id}
                onClick={() => onMangaClick(manga)}
                className="w-full text-left bg-bg-card rounded-2xl p-3 flex gap-3 items-center hover:bg-white/5 transition-colors"
              >
                <div className="w-14 h-20 rounded-lg bg-bg-input overflow-hidden shrink-0 flex items-center justify-center">
                  {cover ? (
                    <img src={cover} alt={title} className="w-full h-full object-cover" />
                  ) : (
                    <BookOpen size={20} className="text-gray-600" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-white font-semibold truncate">{title}</p>
                  <p className="text-gray-400 text-sm truncate">{manga.auteur}</p>
                  <div className="flex items-center justify-between mt-2 text-xs">
                    <span className="text-gray-400">
                      {owned}
                      {total ? ` / ${total}` : ''} {t('volumes_label')}
                    </span>
                    {manga.complet ? (
                      <span className="text-accent-green font-medium">{t('finished')}</span>
                    ) : (
                      total && <span className="text-gray-400">{pct}%</span>
                    )}
                  </div>
                  <div className="w-full h-1.5 bg-white/10 rounded-full mt-1.5 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${manga.complet ? 'bg-accent-green' : 'bg-primary'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
      </div>

      {/* Pagination */}
      {mangas.length > 0 && (
        <div className="flex items-center justify-between mt-5 text-sm text-gray-400">
          <span>{mangas.length} {t('results_count')}</span>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="p-2 rounded-full bg-bg-card disabled:opacity-30"
              aria-label={t('prev_page')}
            >
              <ChevronLeft size={16} />
            </button>
            <span>
              {currentPage} / {totalPages || 1}
            </span>
            <button
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage >= totalPages}
              className="p-2 rounded-full bg-bg-card disabled:opacity-30"
              aria-label={t('next_page')}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

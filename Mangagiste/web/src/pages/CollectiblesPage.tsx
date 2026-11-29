import React, { useState, useEffect } from 'react';
import { collectibleRepository } from '../repositories/collectibleRepository';
import { Collectible, CollectibleType } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ImageViewer } from '../components/ImageViewer';
import { applyThumbs } from '../utils/thumbs';
import {
  Plus,
  Search,
  Boxes,
  Disc3,
  Clapperboard,
  ChevronLeft,
  Gamepad2,
  Layers,
  Image,
  SlidersHorizontal,
  LayoutGrid,
  GalleryVertical,
  Rows,
  AlignLeft,
  Download,
} from 'lucide-react';
import * as XLSX from 'xlsx';

interface CollectiblesPageProps {
  type: CollectibleType;
  onItemClick: (item: Collectible) => void;
  onNewItem: (type: CollectibleType) => void;
  onBack: () => void;
  refreshSignal?: number;
}

type ViewMode = 'gallery' | 'grid' | 'list' | 'compact';

// Collections où l'image compte plus que les informations : présentées en galerie
const IMAGE_FIRST_TYPES: CollectibleType[] = ['figurine', 'carte', 'artbook'];
type SortField = 'titre' | 'createur' | 'annee' | 'note';
type ActiveFilter = 'all' | 'toBuy' | 'custom';

const TYPE_ICONS: Record<CollectibleType, React.ElementType> = {
  figurine: Boxes,
  dvd: Clapperboard,
  cd: Disc3,
  jeu_video: Gamepad2,
  carte: Layers,
  artbook: Image,
};

const TYPE_TITLE_KEY: Record<CollectibleType, string> = {
  figurine: 'my_figurines',
  dvd: 'my_dvds',
  cd: 'my_cds',
  jeu_video: 'my_games',
  carte: 'my_cards',
  artbook: 'my_artbooks',
};

const TYPE_CREATOR_KEY: Record<CollectibleType, string> = {
  figurine: 'creator_figurine',
  dvd: 'creator_dvd',
  cd: 'creator_cd',
  jeu_video: 'creator_jeu_video',
  carte: 'creator_carte',
  artbook: 'creator_artbook',
};

export const CollectiblesPage: React.FC<CollectiblesPageProps> = ({ type, onItemClick, onNewItem, onBack, refreshSignal }) => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [allItems, setAllItems] = useState<Collectible[]>([]);
  const [search, setSearch] = useState('');
  const [themeFilter, setThemeFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [filterCreateur, setFilterCreateur] = useState('');
  const [filterAnnee, setFilterAnnee] = useState<number | ''>('');
  const [filterOrigine, setFilterOrigine] = useState('');
  const [filterNote, setFilterNote] = useState<number | ''>('');
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const imageFirst = IMAGE_FIRST_TYPES.includes(type);
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    const saved = localStorage.getItem(`collectible_viewMode2_${type}`) as ViewMode | null;
    if (saved === 'gallery' && !imageFirst) return 'grid';
    return saved || (imageFirst ? 'gallery' : 'grid');
  });
  const [viewer, setViewer] = useState<{ item: Collectible; images: string[]; captions?: string[] } | null>(null);

  useEffect(() => {
    localStorage.setItem(`collectible_viewMode2_${type}`, viewMode);
  }, [viewMode, type]);

  const pageTitle = t(TYPE_TITLE_KEY[type]);
  const creatorLabel = t(TYPE_CREATOR_KEY[type]);
  const TypeIcon = TYPE_ICONS[type];

  const loadSeq = React.useRef(0);

  const load = async () => {
    if (!user?.id) return;
    const seq = ++loadSeq.current;
    const isStale = () => seq !== loadSeq.current;

    // 1) Affichage immédiat depuis la copie locale
    const cached = await collectibleRepository.getCached(user.id, type);
    if (isStale()) return;
    if (cached.length > 0) setAllItems(cached);

    // 2) Mise à jour discrète depuis le serveur
    try {
      const fresh = await collectibleRepository.getSummaryForUserAndType(user.id, type);
      if (isStale()) return;
      const final = await applyThumbs(
        fresh,
        cached,
        (c) => c.images[0],
        (c, img) => ({ ...c, images: [img] }),
        imageFirst ? 700 : 360,
        (items) => {
          if (!isStale()) setAllItems(items);
        },
        isStale
      );
      if (isStale()) return;
      setAllItems(final);
      collectibleRepository.saveCache(user.id, type, final);
    } catch (e) {
      console.warn('Mise à jour depuis le serveur impossible, copie locale conservée :', e);
    }
  };

  const openViewer = async (item: Collectible) => {
    if (!item.images[0]) {
      onItemClick(item);
      return;
    }
    setViewer({ item, images: item.images });
    // Charge les images complètes (et les pages d'artbook) en arrière-plan
    try {
      const full = item.id ? await collectibleRepository.getById(item.id) : undefined;
      if (!full) return;
      const illus = (full.illustrations || []).filter((i) => i.image);
      setViewer((v) =>
        v && v.item.id === item.id
          ? {
              item: v.item,
              images: [...full.images, ...illus.map((i) => i.image)],
              captions: [...full.images.map(() => ''), ...illus.map((i) => i.nom || '')],
            }
          : v
      );
    } catch {
      /* on garde la miniature */
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, type]);

  // Recharge les données après une modif, sans réinitialiser recherche/filtres
  useEffect(() => {
    if (refreshSignal !== undefined) {
      load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshSignal]);

  // Thèmes disponibles pour le filtre (figurines uniquement)
  const allThemes = [...new Set(allItems.map((i) => i.theme).filter(Boolean))].sort() as string[];
  // Extensions disponibles pour le filtre (cartes uniquement)
  const allExtensions = [...new Set(allItems.map((i) => i.edition).filter(Boolean))].sort() as string[];
  const [extensionFilter, setExtensionFilter] = useState('');

  let items = [...allItems];

  if (search) {
    const s = search.toLowerCase();
    items = items.filter((i) => i.titre.toLowerCase().includes(s) || i.createur.toLowerCase().includes(s));
  }
  if (themeFilter) items = items.filter((i) => i.theme === themeFilter);
  if (extensionFilter) items = items.filter((i) => i.edition === extensionFilter);
  if (activeFilter === 'toBuy') items = items.filter((i) => i.aAcheter);
  if (activeFilter === 'custom') items = items.filter((i) => i.custom);
  if (filterCreateur) items = items.filter((i) => i.createur.toLowerCase().includes(filterCreateur.toLowerCase()));
  if (filterAnnee !== '') items = items.filter((i) => i.annee === filterAnnee);
  if (filterOrigine) items = items.filter((i) => (i.origine || '').toLowerCase().includes(filterOrigine.toLowerCase()));
  if (filterNote !== '') items = items.filter((i) => i.note === filterNote);

  if (sortField) {
    items.sort((a, b) => {
      let aVal: any = a[sortField];
      let bVal: any = b[sortField];
      if (sortField === 'titre' || sortField === 'createur') {
        aVal = (aVal || '').toString();
        bVal = (bVal || '').toString();
        return sortOrder === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      aVal = aVal ?? 0;
      bVal = bVal ?? 0;
      return sortOrder === 'asc' ? aVal - bVal : bVal - aVal;
    });
  } else {
    items.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  }

  const toBuyCount = allItems.filter((i) => i.aAcheter).length;

  const handleReset = () => {
    setSearch('');
    setThemeFilter('');
    setActiveFilter('all');
    setFilterCreateur('');
    setFilterAnnee('');
    setFilterOrigine('');
    setFilterNote('');
    setSortField(null);
    setSortOrder('asc');
  };

  const handleExport = async () => {
    // La liste ne contient que des infos allégées : on récupère tout pour l'export
    let source = items;
    if (user?.id) {
      try {
        const full = await collectibleRepository.getAllForUserAndType(user.id, type);
        const ids = new Set(items.map((i) => i.id));
        source = full.filter((f) => ids.has(f.id));
      } catch {
        /* on exporte ce qu'on a */
      }
    }
    const exportData = source.map((i) => ({
      Titre: i.titre,
      [creatorLabel]: i.createur,
      Année: i.annee || '',
      Origine: i.origine || '',
      Note: i.note,
      'À acheter': i.aAcheter ? 'Oui' : 'Non',
      ...(type === 'figurine' ? {
        Thème: i.theme || '',
        Gamme: i.gamme || '',
        Échelle: i.echelle || '',
        Matériaux: i.materiaux || '',
        'N° série': i.numeroSerie || '',
        Accessoires: i.accessoires || '',
        État: i.etat || '',
        Boîte: i.boite || '',
        'Certificat authenticité': i.certificatAuthenticite ? 'Oui' : 'Non',
        Custom: i.custom ? 'Oui' : 'Non',
      } : {}),
      ...(type === 'dvd' ? {
        Franchise: i.theme || '',
        Format: i.format || '',
        Emplacement: i.emplacement || '',
        Genres: (i.genres || []).join(', '),
      } : {}),
      ...(type === 'cd' ? {
        Format: i.formatSupport || '',
        État: i.etat || '',
        Genres: (i.genres || []).join(', '),
      } : {}),
      ...(type === 'jeu_video' ? {
        Plateforme: i.plateforme || '',
        Développeur: i.developpeur || '',
        Région: i.region || '',
        Édition: i.edition || '',
        Complétude: i.completude || '',
        État: i.etat || '',
      } : {}),
      ...(type === 'carte' ? {
        Édition: i.edition || '',
        'N° collection': i.numeroCollection || '',
        Rareté: i.rarete || '',
        'Type/Couleur': i.typeCouleur || '',
        Variante: i.variante || '',
        État: i.etat || '',
        Statut: i.statutPossession || '',
      } : {}),
      ...(type === 'artbook' ? {
        Franchise: i.theme || '',
        Éditeur: i.editeur || '',
        ISBN: i.isbn || '',
        Langue: i.langue || '',
        Édition: i.edition || '',
        Couverture: i.typeCouverture || '',
        Orientation: i.orientation || '',
        Dimensions: i.dimensions || '',
        'Couleur tranche': i.couleurTranche || '',
        Fourreau: i.fourreau ? 'Oui' : 'Non',
        État: i.etat || '',
      } : {}),
      "Prix d'achat": i.prixAchat ?? '',
      "Date d'achat": i.dateAchat || '',
      "Lieu d'achat": i.lieuAchat || '',
      'Valeur actuelle': i.valeurActuelle ?? i.valeurEstimee ?? '',
      Description: i.description || '',
      Mémo: i.memo || '',
    }));
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, pageTitle);
    XLSX.writeFile(wb, `mangagiste_${type}_export.xlsx`);
  };

  const cycleViewMode = () => {
    setViewMode((prev) => {
      if (prev === 'gallery') return 'grid';
      if (prev === 'grid') return 'list';
      if (prev === 'list') return 'compact';
      return imageFirst ? 'gallery' : 'grid';
    });
  };
  const viewModeIcon =
    viewMode === 'gallery' ? GalleryVertical : viewMode === 'grid' ? LayoutGrid : viewMode === 'compact' ? AlignLeft : Rows;
  const viewModeLabel =
    viewMode === 'gallery' ? t('view_gallery') : viewMode === 'grid' ? t('view_grid') : viewMode === 'compact' ? t('view_compact') : t('view_list');

  return (
    <div className="px-4 pt-4 pb-8">
      {/* En-tête */}
      <div className="flex items-center gap-2 mb-4">
        <button
          onClick={onBack}
          aria-label={t('back_to_home')}
          className="w-9 h-9 rounded-full bg-bg-card flex items-center justify-center text-gray-300 shrink-0"
        >
          <ChevronLeft size={18} />
        </button>
        <h1 className="text-2xl font-bold text-white flex-1 truncate">{pageTitle}</h1>
        <button
          onClick={cycleViewMode}
          title={t('view_mode_tooltip', { mode: viewModeLabel })}
          aria-label={t('change_view')}
          className="w-10 h-10 rounded-full bg-bg-card text-gray-300 flex items-center justify-center shrink-0"
        >
          {React.createElement(viewModeIcon, { size: 18 })}
        </button>
        <button
          onClick={() => setShowFilters((v) => !v)}
          title={t('advanced_filters')}
          aria-label={t('advanced_filters')}
          className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors shrink-0 ${
            showFilters ? 'bg-primary text-white' : 'bg-bg-card text-gray-300'
          }`}
        >
          <SlidersHorizontal size={18} />
        </button>
        <button
          onClick={() => onNewItem(type)}
          title={t('new_item')}
          aria-label={t('new_item')}
          className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-white shadow-lg shadow-primary/30 shrink-0"
        >
          <Plus size={20} />
        </button>
      </div>

      {/* Recherche */}
      <div className="relative mb-3">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('search_collection_placeholder')}
          className="w-full bg-bg-input text-white placeholder-gray-500 rounded-xl pl-9 pr-4 py-2.5 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50"
        />
      </div>

      {/* Filtres rapides */}
      <div className="flex gap-2 overflow-x-auto pb-1 mb-3 -mx-4 px-4" style={{ scrollbarWidth: 'none' }}>
        <button
          onClick={() => setActiveFilter('all')}
          className={`shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
            activeFilter === 'all' ? 'bg-primary text-white' : 'bg-bg-card text-gray-300'
          }`}
        >
          {t('filter_all')}
        </button>
        <button
          onClick={() => setActiveFilter('toBuy')}
          className={`shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
            activeFilter === 'toBuy' ? 'bg-primary text-white' : 'bg-bg-card text-gray-300'
          }`}
        >
          {t('filter_toBuy')}
        </button>
        {type === 'figurine' && (
          <button
            onClick={() => setActiveFilter('custom')}
            className={`shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
              activeFilter === 'custom' ? 'bg-primary text-white' : 'bg-bg-card text-gray-300'
            }`}
          >
            {t('filter_custom')}
          </button>
        )}
      </div>

      {/* Filtre par thème (figurines) */}
      {type === 'figurine' && allThemes.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1 mb-3 -mx-4 px-4" style={{ scrollbarWidth: 'none' }}>
          <button
            onClick={() => setThemeFilter('')}
            className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
              themeFilter === '' ? 'bg-primary/70 text-white' : 'bg-white/5 text-gray-400'
            }`}
          >
            {t('theme_label')}: {t('filter_all')}
          </button>
          {allThemes.map((theme) => (
            <button
              key={theme}
              onClick={() => setThemeFilter(theme)}
              className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                themeFilter === theme ? 'bg-primary/70 text-white' : 'bg-white/5 text-gray-400'
              }`}
            >
              {theme}
            </button>
          ))}
        </div>
      )}

      {/* Filtre par extension (cartes) */}
      {type === 'carte' && allExtensions.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1 mb-3 -mx-4 px-4" style={{ scrollbarWidth: 'none' }}>
          <button
            onClick={() => setExtensionFilter('')}
            className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
              extensionFilter === '' ? 'bg-primary/70 text-white' : 'bg-white/5 text-gray-400'
            }`}
          >
            {t('edition_label')}: {t('filter_all')}
          </button>
          {allExtensions.map((ext) => (
            <button
              key={ext}
              onClick={() => setExtensionFilter(ext)}
              className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                extensionFilter === ext ? 'bg-primary/70 text-white' : 'bg-white/5 text-gray-400'
              }`}
            >
              {ext}
            </button>
          ))}
        </div>
      )}

      {/* Panneau de filtres avancés */}
      {showFilters && (
        <div className="bg-bg-card rounded-2xl p-4 mb-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              placeholder={creatorLabel}
              value={filterCreateur}
              onChange={(e) => setFilterCreateur(e.target.value)}
              className="bg-bg-input text-white placeholder-gray-500 rounded-lg px-3 py-2 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            <input
              type="number"
              placeholder={t('filter_year')}
              value={filterAnnee}
              onChange={(e) => setFilterAnnee(e.target.value ? parseInt(e.target.value) : '')}
              className="bg-bg-input text-white placeholder-gray-500 rounded-lg px-3 py-2 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            <input
              type="text"
              placeholder={t('origin_label')}
              value={filterOrigine}
              onChange={(e) => setFilterOrigine(e.target.value)}
              className="bg-bg-input text-white placeholder-gray-500 rounded-lg px-3 py-2 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            <select
              value={filterNote}
              onChange={(e) => setFilterNote(e.target.value ? parseInt(e.target.value) : '')}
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

          <div className="grid grid-cols-2 gap-3">
            <select
              value={sortField || ''}
              onChange={(e) => setSortField((e.target.value as SortField) || null)}
              className="bg-bg-input text-white rounded-lg px-3 py-2 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50"
            >
              <option value="">{t('sort_by')}</option>
              <option value="titre">{t('sort_title')}</option>
              <option value="createur">{creatorLabel}</option>
              <option value="annee">{t('sort_year')}</option>
              <option value="note">{t('sort_note')}</option>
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
              onClick={handleReset}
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
          <p className="text-xs text-gray-400 uppercase tracking-wide">{t('total_items')}</p>
          <p className="text-2xl font-bold text-white mt-1">{allItems.length}</p>
        </div>
        <div className="bg-bg-card rounded-2xl p-4">
          <p className="text-xs text-gray-400 uppercase tracking-wide">{t('filter_toBuy')}</p>
          <p className="text-2xl font-bold text-primary mt-1">{toBuyCount}</p>
        </div>
      </div>

      {/* Liste */}
      {items.length === 0 ? (
        <div className="text-center text-gray-500 py-16">
          <TypeIcon size={32} className="mx-auto mb-3 opacity-40" />
          {t('no_collectible_yet')}
        </div>
      ) : viewMode === 'gallery' ? (
        <div className="columns-2 sm:columns-3 md:columns-4 gap-2">
          {items.map((item) => (
            <button
              key={item.id}
              onClick={() => openViewer(item)}
              className="relative block w-full mb-2 break-inside-avoid rounded-xl overflow-hidden bg-bg-card text-left"
            >
              {item.images[0] ? (
                <img src={item.images[0]} alt={item.titre} loading="lazy" className="w-full h-auto block" />
              ) : (
                <div className="w-full aspect-square flex items-center justify-center">
                  <TypeIcon size={26} className="text-gray-600" />
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 px-2 pt-6 pb-1.5 bg-gradient-to-t from-black/75 to-transparent">
                <p className="text-white text-[11px] font-medium truncate">{item.titre}</p>
              </div>
              {item.aAcheter && (
                <span className="absolute top-1.5 right-1.5 bg-purple-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                  ★
                </span>
              )}
              {item.custom && (
                <span className="absolute top-1.5 left-1.5 bg-amber-500 text-white text-[8px] font-bold px-1.5 py-0.5 rounded-full">
                  CUSTOM
                </span>
              )}
            </button>
          ))}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="flex flex-wrap justify-center gap-3">
          {items.map((item) => (
            <button
              key={item.id}
              onClick={() => onItemClick(item)}
              className="text-left w-[calc((100%-1.5rem)/3)] sm:w-[calc((100%-2.25rem)/4)] md:w-[calc((100%-3.75rem)/6)]"
            >
              <div className="aspect-square rounded-xl bg-bg-input overflow-hidden relative">
                {item.images[0] ? (
                  <img src={item.images[0]} alt={item.titre} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <TypeIcon size={22} className="text-gray-600" />
                  </div>
                )}
                {item.aAcheter && (
                  <span className="absolute top-1.5 right-1.5 bg-purple-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                    ★
                  </span>
                )}
                {item.custom && (
                  <span className="absolute bottom-1.5 left-1.5 bg-amber-500 text-white text-[8px] font-bold px-1.5 py-0.5 rounded-full">
                    CUSTOM
                  </span>
                )}
              </div>
              <p className="text-white text-xs font-medium mt-1.5 truncate">{item.titre}</p>
              <p className="text-gray-500 text-[11px] truncate">{item.createur}</p>
            </button>
          ))}
        </div>
      ) : viewMode === 'compact' ? (
        <div className="bg-bg-card rounded-2xl divide-y divide-white/5 overflow-hidden">
          {items.map((item) => (
            <button
              key={item.id}
              onClick={() => onItemClick(item)}
              className="w-full text-left px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/5 transition-colors"
            >
              <span className="min-w-0">
                <span className="block text-white font-medium truncate">{item.titre}</span>
                <span className="block text-gray-400 text-xs truncate">{item.createur}</span>
              </span>
              {item.aAcheter && <span className="shrink-0 text-xs font-medium text-purple-400">{t('filter_toBuy')}</span>}
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <button
              key={item.id}
              onClick={() => onItemClick(item)}
              className="w-full text-left bg-bg-card rounded-2xl p-3 flex gap-3 items-center hover:bg-white/5 transition-colors"
            >
              <div className="w-14 h-14 rounded-lg bg-bg-input overflow-hidden shrink-0 flex items-center justify-center">
                {item.images[0] ? (
                  <img src={item.images[0]} alt={item.titre} className="w-full h-full object-cover" />
                ) : (
                  <TypeIcon size={18} className="text-gray-600" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white font-semibold truncate">{item.titre}</p>
                <p className="text-gray-400 text-sm truncate">{item.createur}{item.annee ? ` · ${item.annee}` : ''}</p>
              </div>
              {item.aAcheter && <span className="shrink-0 text-xs font-medium text-purple-400">★</span>}
            </button>
          ))}
        </div>
      )}

      {viewer && (
        <ImageViewer
          images={viewer.images}
          captions={viewer.captions}
          title={viewer.item.titre}
          onClose={() => setViewer(null)}
          onOpenDetails={() => {
            const it = viewer.item;
            setViewer(null);
            onItemClick(it);
          }}
        />
      )}
    </div>
  );
};

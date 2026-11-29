import React, { useState, useEffect, useRef } from 'react';
import { App as CapApp } from '@capacitor/app';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LoginPage } from './pages/LoginPage';
import { LanguageProvider, useLanguage } from './contexts/LanguageContext';
import { mangaRepository } from './repositories/mangaRepository';
import { collectibleRepository } from './repositories/collectibleRepository';
import { MangaSearchPage } from './pages/MangaSearchPage';
import { IS_LOCAL } from './config';
import { runTopBackHandler } from './utils/backHandlers';
import { MangaDetailModal } from './components/MangaDetailModal';
import { NewMangaModal } from './components/NewMangaModal';
import { AddVolumeModal } from './components/AddVolumeModal';
import { EditMangaModal } from './components/EditMangaModal';
import { EditVolumeModal } from './components/EditVolumeModal';
import { CollectiblesPage } from './pages/CollectiblesPage';
import { CollectibleModal } from './components/CollectibleModal';
import { CollectibleDetailModal } from './components/CollectibleDetailModal';
import { PortfolioPage } from './pages/PortfolioPage';
import { PortfolioListPage } from './pages/PortfolioListPage';
import { PortfolioProfileModal } from './components/PortfolioProfileModal';
import { PortfolioWorkModal } from './components/PortfolioWorkModal';
import { PortfolioWorkDetailModal } from './components/PortfolioWorkDetailModal';
import { portfolioRepository } from './repositories/portfolioRepository';
import { HomePage, HomeDestination } from './pages/HomePage';
import { Manga, MangaVolume, Collectible, CollectibleType, PortfolioProfile, PortfolioWork } from './types';
import { Save, Download, RotateCcw, Upload, Home as HomeIcon, Settings as SettingsIcon, Plus, X, ChevronDown, Tags } from 'lucide-react';
import { autoBackup } from './services/autoBackup';
import { migrateLocalDataToCloud } from './services/migrateLocalData';
import { UploadCloud } from 'lucide-react';
import { getCustomFilmGenres, addCustomFilmGenre, removeCustomFilmGenre, getCustomMusicGenres, addCustomMusicGenre, removeCustomMusicGenre, getCustomPortfolioCategories, addCustomPortfolioCategory, removeCustomPortfolioCategory } from './utils/filmGenres';

type Tab = 'home' | 'settings';

function NavButton({
  icon: Icon,
  label,
  active,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center gap-1 px-4 py-1.5 rounded-xl transition-colors ${
        active ? 'text-primary' : 'text-gray-500'
      }`}
    >
      <Icon size={22} />
      <span className="text-[11px] font-medium">{label}</span>
    </button>
  );
}

function SidebarButton({
  icon: Icon,
  label,
  active,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
        active ? 'bg-primary/15 text-primary' : 'text-gray-400 hover:bg-white/5'
      }`}
    >
      <Icon size={20} />
      {label}
    </button>
  );
}

function AppContent() {
  const { isInitializing, isAuthenticated, user } = useAuth();
  const { t, lang, setLang } = useLanguage();
  const [selectedManga, setSelectedManga] = useState<Manga | null>(null);
  const [showNewManga, setShowNewManga] = useState(false);
  const [mangaForVolume, setMangaForVolume] = useState<Manga | null>(null);
  const [presetVolumeNumero, setPresetVolumeNumero] = useState<number | null>(null);
  const [mangaForEdit, setMangaForEdit] = useState<Manga | null>(null);
  const [volumeForEdit, setVolumeForEdit] = useState<{ manga: Manga; volume: MangaVolume } | null>(null);
  const [selectedCollectible, setSelectedCollectible] = useState<Collectible | null>(null);
  const [newCollectibleType, setNewCollectibleType] = useState<CollectibleType | null>(null);
  const [collectibleForEdit, setCollectibleForEdit] = useState<Collectible | null>(null);
  const [collectibleRefreshKey, setCollectibleRefreshKey] = useState(0);
  const [currentPortfolioId, setCurrentPortfolioId] = useState<number | null>(null);
  const [selectedWork, setSelectedWork] = useState<PortfolioWork | null>(null);
  const [showNewWork, setShowNewWork] = useState(false);
  const [workForEdit, setWorkForEdit] = useState<PortfolioWork | null>(null);
  const [showNewPortfolio, setShowNewPortfolio] = useState(false);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [portfolioProfile, setPortfolioProfile] = useState<PortfolioProfile | null>(null);
  const [portfolioRefreshKey, setPortfolioRefreshKey] = useState(0);
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [currentCollection, setCurrentCollection] = useState<HomeDestination | null>(null);
  const [homeRefreshKey, setHomeRefreshKey] = useState(0);
  const [customGenres, setCustomGenres] = useState<string[]>(() => getCustomFilmGenres());
  const [newGenreInput, setNewGenreInput] = useState('');
  const [customMusicGenres, setCustomMusicGenres] = useState<string[]>(() => getCustomMusicGenres());
  const [newMusicGenreInput, setNewMusicGenreInput] = useState('');
  const [customPortfolioCategories, setCustomPortfolioCategories] = useState<string[]>(() => getCustomPortfolioCategories());
  const [newPortfolioCategoryInput, setNewPortfolioCategoryInput] = useState('');
  const [showCategoryManagement, setShowCategoryManagement] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [lastBackup, setLastBackup] = useState<Date | null>(null);
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [isMigratingLocal, setIsMigratingLocal] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const volumesFileInputRef = React.useRef<HTMLInputElement>(null);
  const [volumesRestoreProgress, setVolumesRestoreProgress] = useState<string | null>(null);

  // Gestion centralisée du bouton retour matériel du téléphone :
  // - une fenêtre (modale/formulaire) ouverte -> on la ferme simplement
  // - sinon, si on n'est pas sur l'onglet principal -> on y retourne
  // - sinon (page principale) -> on demande confirmation avant de quitter l'app
  const backStateRef = useRef({
    selectedManga,
    showNewManga,
    mangaForVolume,
    mangaForEdit,
    volumeForEdit,
    selectedCollectible,
    newCollectibleType,
    collectibleForEdit,
    selectedWork,
    showNewWork,
    workForEdit,
    showNewPortfolio,
    showEditProfile,
    currentPortfolioId,
    activeTab,
    currentCollection,
  });
  useEffect(() => {
    backStateRef.current = {
      selectedManga,
      showNewManga,
      mangaForVolume,
      mangaForEdit,
      volumeForEdit,
      selectedCollectible,
      newCollectibleType,
      collectibleForEdit,
      selectedWork,
      showNewWork,
      workForEdit,
      showNewPortfolio,
      showEditProfile,
      currentPortfolioId,
      activeTab,
      currentCollection,
    };
  });

  useEffect(() => {
    const listenerPromise = CapApp.addListener('backButton', () => {
      // Une visionneuse d'image ouverte se ferme en premier
      if (runTopBackHandler()) return;
      const s = backStateRef.current;

      if (s.workForEdit) {
        setWorkForEdit(null);
        return;
      }
      if (s.showNewWork) {
        setShowNewWork(false);
        return;
      }
      if (s.showNewPortfolio) {
        setShowNewPortfolio(false);
        return;
      }
      if (s.showEditProfile) {
        setShowEditProfile(false);
        return;
      }
      if (s.selectedWork) {
        setSelectedWork(null);
        return;
      }
      if (s.currentPortfolioId !== null) {
        setCurrentPortfolioId(null);
        return;
      }
      if (s.collectibleForEdit) {
        setCollectibleForEdit(null);
        return;
      }
      if (s.newCollectibleType) {
        setNewCollectibleType(null);
        return;
      }
      if (s.selectedCollectible) {
        setSelectedCollectible(null);
        return;
      }
      if (s.volumeForEdit) {
        setVolumeForEdit(null);
        setSelectedManga(s.volumeForEdit.manga);
        return;
      }
      if (s.mangaForEdit) {
        setMangaForEdit(null);
        return;
      }
      if (s.mangaForVolume) {
        setMangaForVolume(null);
        return;
      }
      if (s.showNewManga) {
        setShowNewManga(false);
        return;
      }
      if (s.selectedManga) {
        setSelectedManga(null);
        return;
      }
      if (s.currentCollection) {
        setCurrentCollection(null);
        return;
      }
      if (s.activeTab !== 'home') {
        setActiveTab('home');
        return;
      }
      // Page principale, aucune fenêtre ouverte : on demande confirmation
      if (confirm(t('quit_confirm'))) {
        CapApp.exitApp();
      }
    });

    return () => {
      listenerPromise.then((listener) => listener.remove());
    };
  }, []);

  // Charge le profil du portfolio actuellement ouvert
  useEffect(() => {
    const loadProfile = async () => {
      if (currentPortfolioId === null) {
        setPortfolioProfile(null);
        return;
      }
      const p = await portfolioRepository.getProfileById(currentPortfolioId);
      setPortfolioProfile(p || null);
    };
    loadProfile();
  }, [currentPortfolioId, portfolioRefreshKey]);

  useEffect(() => {
    const checkAndRestore = async () => {
      if (autoBackup.hasBackup()) {
        setLastBackup(autoBackup.getLastBackupDate());
      }
    };
    checkAndRestore();
  }, []);

  const handleRefresh = async () => {
    setRefreshKey((prev) => prev + 1);
    setHomeRefreshKey((prev) => prev + 1);
    await performAutoBackup();
  };

  const performAutoBackup = async () => {
    if (!user?.id) return;
    setIsBackingUp(true);
    const success = await autoBackup.createBackup(user.id);
    if (success) {
      setLastBackup(new Date());
    }
    setIsBackingUp(false);
  };

  const handleManualBackup = async () => {
    if (!user?.id) return;
    setIsBackingUp(true);
    const success = await autoBackup.createBackup(user.id);
    if (success) {
      setLastBackup(new Date());
      alert(t('alert_backup_success'));
    } else {
      alert(t('alert_backup_error'));
    }
    setIsBackingUp(false);
  };

  const handleDownloadBackup = () => {
    if (!user?.id) return;
    autoBackup.downloadBackup(user.id);
  };

  const handleMigrateLocalData = async () => {
    if (!user?.id) return;
    if (!confirm(t('migrate_local_confirm'))) return;
    setIsMigratingLocal(true);
    try {
      const result = await migrateLocalDataToCloud(user.id);
      alert(
        t('migrate_local_result', {
          mangas: result.mangasAdded,
          items: result.itemsAdded,
          portfolios: result.portfoliosAdded,
          works: result.worksAdded,
          skipped: result.mangasSkipped + result.itemsSkipped,
        })
      );
      window.location.reload();
    } catch (error) {
      console.error('Erreur migration:', error);
      alert(t('migrate_local_error'));
    } finally {
      setIsMigratingLocal(false);
    }
  };

  const handleRestoreBackup = async () => {
    if (!user?.id) return;
    if (confirm(t('alert_restore_confirm'))) {
      const result = await autoBackup.restoreFromLocalStorage(user.id);
      alert(result.success ? `✅ ${result.message}` : `❌ ${result.message}`);
      if (result.success) {
        window.location.reload();
      }
    }
  };

  const handleRestoreVolumesFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user?.id) return;
    setVolumesRestoreProgress('0');
    const result = await autoBackup.restoreVolumesFromFile(file, user.id, (done, total) =>
      setVolumesRestoreProgress(`${done}/${total}`)
    );
    setVolumesRestoreProgress(null);
    alert(result.success ? `✅ ${result.message}` : `❌ ${result.message}`);
    if (result.success) window.location.reload();
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user?.id) return;

    const result = await autoBackup.restoreFromFile(file, user.id);
    alert(result.success ? `✅ ${result.message}` : `❌ ${result.message}`);
    if (result.success) {
      window.location.reload();
    }
  };

  const handleAddGenre = () => {
    if (!newGenreInput.trim()) return;
    setCustomGenres(addCustomFilmGenre(newGenreInput));
    setNewGenreInput('');
  };

  const handleRemoveGenre = (genre: string) => {
    setCustomGenres(removeCustomFilmGenre(genre));
  };

  const handleAddMusicGenre = () => {
    if (!newMusicGenreInput.trim()) return;
    setCustomMusicGenres(addCustomMusicGenre(newMusicGenreInput));
    setNewMusicGenreInput('');
  };

  const handleRemoveMusicGenre = (genre: string) => {
    setCustomMusicGenres(removeCustomMusicGenre(genre));
  };

  const handleAddPortfolioCategory = () => {
    if (!newPortfolioCategoryInput.trim()) return;
    setCustomPortfolioCategories(addCustomPortfolioCategory(newPortfolioCategoryInput));
    setNewPortfolioCategoryInput('');
  };

  const handleRemovePortfolioCategory = (category: string) => {
    setCustomPortfolioCategories(removeCustomPortfolioCategory(category));
  };

  if (isInitializing) {
    return (
      <div className="h-[100dvh] flex items-center justify-center bg-bg text-gray-400">
        {t('loading')}
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <div className="h-[100dvh] flex bg-bg text-white">
      {/* Barre latérale (écrans larges) */}
      <nav className="hidden md:flex md:flex-col md:w-56 md:shrink-0 border-r border-white/5 bg-bg-card px-3 py-6 gap-1">
        <div className="px-3 mb-6">
          <p className="text-primary text-xs font-bold uppercase tracking-widest">Mangagiste</p>
        </div>
        <SidebarButton
          icon={HomeIcon}
          label={t('nav_home')}
          active={activeTab === 'home'}
          onClick={() => {
            setActiveTab('home');
            setCurrentCollection(null);
            setCurrentPortfolioId(null);
          }}
        />
        <SidebarButton icon={SettingsIcon} label={t('nav_settings')} active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} />
      </nav>

      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex-1 overflow-y-auto pb-20 md:pb-6">
          <div className="md:max-w-5xl md:mx-auto">
        {activeTab === 'home' && currentCollection === null && (
          <HomePage key={homeRefreshKey} onSelect={setCurrentCollection} />
        )}

        {activeTab === 'home' && currentCollection === 'manga' && (
          <MangaSearchPage
            refreshSignal={refreshKey}
            onMangaClick={async (m) => {
              // La liste ne contient que la version allégée (sans les volumes) :
              // on charge la fiche complète avant de l'ouvrir, sinon une
              // modification pourrait écraser les volumes.
              const full = m.id ? await mangaRepository.getById(m.id).catch(() => undefined) : undefined;
              setSelectedManga(full ?? m);
            }}
            onNewManga={() => setShowNewManga(true)}
            onBack={() => setCurrentCollection(null)}
          />
        )}

        {activeTab === 'home' && currentCollection !== null && currentCollection !== 'manga' && currentCollection !== 'portfolio' && (
          <CollectiblesPage
            refreshSignal={collectibleRefreshKey}
            type={currentCollection}
            onItemClick={async (c) => {
              // La liste ne contient qu'une version allégée : on charge la
              // fiche complète avant de l'ouvrir (sinon une modification
              // pourrait écraser les images).
              const full = c.id ? await collectibleRepository.getById(c.id).catch(() => undefined) : undefined;
              setSelectedCollectible(full ?? c);
            }}
            onNewItem={(type) => setNewCollectibleType(type)}
            onBack={() => setCurrentCollection(null)}
          />
        )}

        {activeTab === 'home' && currentCollection === 'portfolio' && currentPortfolioId === null && (
          <PortfolioListPage
            key={portfolioRefreshKey}
            onSelectPortfolio={(p) => setCurrentPortfolioId(p.id!)}
            onNewPortfolio={() => setShowNewPortfolio(true)}
            onBack={() => setCurrentCollection(null)}
          />
        )}

        {activeTab === 'home' && currentCollection === 'portfolio' && currentPortfolioId !== null && (
          <PortfolioPage
            key={currentPortfolioId}
            refreshSignal={portfolioRefreshKey}
            portfolioId={currentPortfolioId}
            onWorkClick={async (w) => {
              const full = w.id ? await portfolioRepository.getWorkById(w.id).catch(() => undefined) : undefined;
              setSelectedWork(full ?? w);
            }}
            onNewWork={() => setShowNewWork(true)}
            onEditProfile={() => setShowEditProfile(true)}
            onBack={() => setCurrentPortfolioId(null)}
          />
        )}

        {activeTab === 'settings' && (
          <div className="px-4 pt-4 space-y-3">
            <h1 className="text-2xl font-bold text-white mb-1">{t('settings_title')}</h1>
            {lastBackup && (
              <p className="text-xs text-gray-500 mb-2">
                💾 {t('last_backup')} : {lastBackup.toLocaleTimeString(lang === 'ko' ? 'ko-KR' : 'fr-FR')}
              </p>
            )}

            {/* Migration des anciennes données locales vers le cloud (version cloud uniquement) */}
            {!IS_LOCAL && (
              <button
                onClick={handleMigrateLocalData}
                disabled={isMigratingLocal}
                className="w-full flex items-center gap-3 bg-primary/15 border border-primary/30 rounded-2xl p-4 hover:bg-primary/20 transition-colors disabled:opacity-50"
              >
                <span className="w-10 h-10 rounded-xl bg-primary/25 text-primary flex items-center justify-center shrink-0">
                  <UploadCloud size={18} />
                </span>
                <span className="text-left">
                  <span className="block text-white font-medium">
                    {isMigratingLocal ? t('migrate_local_running') : t('migrate_local_title')}
                  </span>
                  <span className="block text-gray-400 text-xs">{t('migrate_local_desc')}</span>
                </span>
              </button>
            )}

            {/* Langue */}
            <div className="w-full flex items-center gap-3 bg-bg-card rounded-2xl p-4">
              <span className="w-10 h-10 rounded-xl bg-pink-500/20 text-pink-400 flex items-center justify-center shrink-0 text-lg">
                🌐
              </span>
              <span className="text-left flex-1">
                <span className="block text-white font-medium">{t('language')}</span>
                <span className="block text-gray-400 text-xs">{t('language_desc')}</span>
              </span>
              <div className="flex bg-bg-input rounded-full p-1 shrink-0">
                <button
                  onClick={() => setLang('fr')}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    lang === 'fr' ? 'bg-primary text-white' : 'text-gray-400'
                  }`}
                >
                  FR
                </button>
                <button
                  onClick={() => setLang('ko')}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    lang === 'ko' ? 'bg-primary text-white' : 'text-gray-400'
                  }`}
                >
                  한국어
                </button>
              </div>
            </div>

            <button
              onClick={handleManualBackup}
              disabled={isBackingUp}
              className="w-full flex items-center gap-3 bg-bg-card rounded-2xl p-4 hover:bg-white/5 transition-colors disabled:opacity-50"
            >
              <span className="w-10 h-10 rounded-xl bg-accent-green/20 text-accent-green flex items-center justify-center shrink-0">
                <Save size={18} />
              </span>
              <span className="text-left">
                <span className="block text-white font-medium">
                  {isBackingUp ? t('backup_now_running') : t('backup_now')}
                </span>
                <span className="block text-gray-400 text-xs">{t('backup_now_desc')}</span>
              </span>
            </button>

            <button
              onClick={handleDownloadBackup}
              className="w-full flex items-center gap-3 bg-bg-card rounded-2xl p-4 hover:bg-white/5 transition-colors"
            >
              <span className="w-10 h-10 rounded-xl bg-primary/20 text-primary flex items-center justify-center shrink-0">
                <Download size={18} />
              </span>
              <span className="text-left">
                <span className="block text-white font-medium">{t('download_backup')}</span>
                <span className="block text-gray-400 text-xs">{t('download_backup_desc')}</span>
              </span>
            </button>

            <button
              onClick={handleImportClick}
              className="w-full flex items-center gap-3 bg-bg-card rounded-2xl p-4 hover:bg-white/5 transition-colors"
            >
              <span className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                <Upload size={18} />
              </span>
              <span className="text-left">
                <span className="block text-white font-medium">{t('import_backup')}</span>
                <span className="block text-gray-400 text-xs">{t('import_backup_desc')}</span>
              </span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />

            <button
              onClick={() => volumesFileInputRef.current?.click()}
              disabled={volumesRestoreProgress !== null}
              className="w-full flex items-center gap-3 bg-bg-card rounded-2xl p-4 hover:bg-white/5 transition-colors disabled:opacity-50"
            >
              <span className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                <RotateCcw size={18} />
              </span>
              <span className="text-left">
                <span className="block text-white font-medium">
                  {volumesRestoreProgress !== null
                    ? `${t('restore_volumes_running')} ${volumesRestoreProgress}`
                    : t('restore_volumes_title')}
                </span>
                <span className="block text-gray-400 text-xs">{t('restore_volumes_desc')}</span>
              </span>
            </button>
            <input
              ref={volumesFileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleRestoreVolumesFile}
              className="hidden"
            />

            <button
              onClick={handleRestoreBackup}
              className="w-full flex items-center gap-3 bg-bg-card rounded-2xl p-4 hover:bg-white/5 transition-colors"
            >
              <span className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                <RotateCcw size={18} />
              </span>
              <span className="text-left">
                <span className="block text-white font-medium">{t('restore_backup')}</span>
                <span className="block text-gray-400 text-xs">{t('restore_backup_desc')}</span>
              </span>
            </button>

            {/* Gestion groupée des catégories/genres personnalisés */}
            <div className="bg-bg-card rounded-2xl overflow-hidden">
              <button
                onClick={() => setShowCategoryManagement((v) => !v)}
                className="w-full flex items-center gap-3 p-4 hover:bg-white/5 transition-colors"
              >
                <span className="w-10 h-10 rounded-xl bg-fuchsia-500/20 text-fuchsia-400 flex items-center justify-center shrink-0">
                  <Tags size={18} />
                </span>
                <span className="text-left flex-1">
                  <span className="block text-white font-medium">{t('manage_categories_group')}</span>
                  <span className="block text-gray-400 text-xs">{t('manage_categories_group_desc')}</span>
                </span>
                <ChevronDown
                  size={18}
                  className={`text-gray-400 shrink-0 transition-transform ${showCategoryManagement ? 'rotate-180' : ''}`}
                />
              </button>

              {showCategoryManagement && (
                <div className="px-4 pb-4 space-y-4 border-t border-white/5 pt-4">
                  {/* Genres personnalisés (DVD) */}
                  <div>
                    <p className="text-white font-medium text-sm">{t('manage_genres')}</p>
                    <p className="text-gray-400 text-xs mb-3">{t('manage_genres_desc')}</p>
                    <div className="flex flex-col sm:flex-row gap-2 mb-3">
                      <input
                        type="text"
                        value={newGenreInput}
                        onChange={(e) => setNewGenreInput(e.target.value)}
                        placeholder={t('new_genre_placeholder')}
                        className="flex-1 bg-bg-input text-white placeholder-gray-500 rounded-lg px-3 py-2 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50"
                      />
                      <button
                        type="button"
                        onClick={handleAddGenre}
                        className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium flex items-center justify-center gap-1"
                      >
                        <Plus size={14} />
                        {t('add')}
                      </button>
                    </div>
                    {customGenres.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {customGenres.map((genre) => (
                          <span
                            key={genre}
                            className="flex items-center gap-1.5 bg-white/5 text-gray-300 text-sm px-3 py-1.5 rounded-full"
                          >
                            {genre}
                            <button
                              type="button"
                              onClick={() => handleRemoveGenre(genre)}
                              aria-label={t('delete_btn')}
                              className="text-gray-500 hover:text-red-400"
                            >
                              <X size={12} />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Genres musicaux personnalisés (CD/Vinyles) */}
                  <div className="pt-4 border-t border-white/5">
                    <p className="text-white font-medium text-sm">{t('manage_music_genres')}</p>
                    <p className="text-gray-400 text-xs mb-3">{t('manage_music_genres_desc')}</p>
                    <div className="flex flex-col sm:flex-row gap-2 mb-3">
                      <input
                        type="text"
                        value={newMusicGenreInput}
                        onChange={(e) => setNewMusicGenreInput(e.target.value)}
                        placeholder={t('new_genre_placeholder')}
                        className="flex-1 bg-bg-input text-white placeholder-gray-500 rounded-lg px-3 py-2 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50"
                      />
                      <button
                        type="button"
                        onClick={handleAddMusicGenre}
                        className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium flex items-center justify-center gap-1"
                      >
                        <Plus size={14} />
                        {t('add')}
                      </button>
                    </div>
                    {customMusicGenres.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {customMusicGenres.map((genre) => (
                          <span
                            key={genre}
                            className="flex items-center gap-1.5 bg-white/5 text-gray-300 text-sm px-3 py-1.5 rounded-full"
                          >
                            {genre}
                            <button
                              type="button"
                              onClick={() => handleRemoveMusicGenre(genre)}
                              aria-label={t('delete_btn')}
                              className="text-gray-500 hover:text-red-400"
                            >
                              <X size={12} />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Disciplines créatives personnalisées (Portfolio) */}
                  <div className="pt-4 border-t border-white/5">
                    <p className="text-white font-medium text-sm">{t('manage_portfolio_categories')}</p>
                    <p className="text-gray-400 text-xs mb-3">{t('manage_portfolio_categories_desc')}</p>
                    <div className="flex flex-col sm:flex-row gap-2 mb-3">
                      <input
                        type="text"
                        value={newPortfolioCategoryInput}
                        onChange={(e) => setNewPortfolioCategoryInput(e.target.value)}
                        placeholder={t('new_genre_placeholder')}
                        className="flex-1 bg-bg-input text-white placeholder-gray-500 rounded-lg px-3 py-2 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50"
                      />
                      <button
                        type="button"
                        onClick={handleAddPortfolioCategory}
                        className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium flex items-center justify-center gap-1"
                      >
                        <Plus size={14} />
                        {t('add')}
                      </button>
                    </div>
                    {customPortfolioCategories.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {customPortfolioCategories.map((category) => (
                          <span
                            key={category}
                            className="flex items-center gap-1.5 bg-white/5 text-gray-300 text-sm px-3 py-1.5 rounded-full"
                          >
                            {category}
                            <button
                              type="button"
                              onClick={() => handleRemovePortfolioCategory(category)}
                              aria-label={t('delete_btn')}
                              className="text-gray-500 hover:text-red-400"
                            >
                              <X size={12} />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
          </div>
        </div>

        {/* Barre de navigation en bas (mobile) */}
        <nav
          className="md:hidden fixed bottom-0 inset-x-0 bg-bg-card border-t border-white/5 flex justify-around items-center py-1.5"
          style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}
        >
          <NavButton
            icon={HomeIcon}
            label={t('nav_home')}
            active={activeTab === 'home'}
            onClick={() => {
              setActiveTab('home');
              setCurrentCollection(null);
              setCurrentPortfolioId(null);
            }}
          />
          <NavButton icon={SettingsIcon} label={t('nav_settings')} active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} />
        </nav>
      </div>

      {selectedManga && (
        <MangaDetailModal
          manga={selectedManga}
          onClose={() => setSelectedManga(null)}
          onUpdate={() => {
            handleRefresh();
            if (selectedManga.id) {
              mangaRepository.getById(selectedManga.id!).then((updated) => {
                if (updated) setSelectedManga(updated);
              });
            }
          }}
          onAddVolume={(manga, presetNumero) => {
            setMangaForVolume(manga);
            setPresetVolumeNumero(presetNumero ?? null);
          }}
          onEdit={(manga) => {
            setMangaForEdit(manga);
            setSelectedManga(null);
          }}
          onEditVolume={(manga, volume) => {
            setVolumeForEdit({ manga, volume });
            setSelectedManga(null);
          }}
        />
      )}

      {showNewManga && (
        <NewMangaModal onClose={() => setShowNewManga(false)} onSuccess={handleRefresh} />
      )}

      {mangaForVolume && (
        <AddVolumeModal
          manga={mangaForVolume}
          initialNumero={presetVolumeNumero ?? undefined}
          onClose={() => {
            setMangaForVolume(null);
            setPresetVolumeNumero(null);
          }}
          onSuccess={() => {
            handleRefresh();
            setMangaForVolume(null);
            setPresetVolumeNumero(null);
            if (selectedManga?.id) {
              mangaRepository.getById(selectedManga.id!).then((updated) => {
                if (updated) setSelectedManga(updated);
              });
            }
          }}
        />
      )}

      {mangaForEdit && (
        <EditMangaModal
          manga={mangaForEdit}
          onClose={() => setMangaForEdit(null)}
          onSuccess={() => {
            handleRefresh();
            mangaRepository.getById(mangaForEdit.id!).then((updated) => {
              if (updated) {
                setSelectedManga(updated);
              }
            });
            setMangaForEdit(null);
          }}
        />
      )}

      {volumeForEdit && (
        <EditVolumeModal
          manga={volumeForEdit.manga}
          volume={volumeForEdit.volume}
          onClose={() => {
            setVolumeForEdit(null);
            setSelectedManga(volumeForEdit.manga);
          }}
          onSuccess={() => {
            handleRefresh();
            mangaRepository.getById(volumeForEdit.manga.id!).then((updated) => {
              if (updated) {
                setSelectedManga(updated);
                setVolumeForEdit(null);
              }
            });
          }}
        />
      )}

      {selectedCollectible && (
        <CollectibleDetailModal
          item={selectedCollectible}
          onClose={() => setSelectedCollectible(null)}
          onUpdate={() => {
            setCollectibleRefreshKey((k) => k + 1);
            setHomeRefreshKey((k) => k + 1);
            if (selectedCollectible.id) {
              collectibleRepository.getById(selectedCollectible.id).then((updated) => {
                if (updated) setSelectedCollectible(updated);
              });
            }
          }}
          onEdit={(item) => {
            setCollectibleForEdit(item);
            setSelectedCollectible(null);
          }}
        />
      )}

      {newCollectibleType && (
        <CollectibleModal
          type={newCollectibleType}
          onClose={() => setNewCollectibleType(null)}
          onSuccess={() => {
            setCollectibleRefreshKey((k) => k + 1);
            setHomeRefreshKey((k) => k + 1);
          }}
        />
      )}

      {collectibleForEdit && (
        <CollectibleModal
          type={collectibleForEdit.type}
          existingItem={collectibleForEdit}
          onClose={() => setCollectibleForEdit(null)}
          onSuccess={() => {
            setCollectibleRefreshKey((k) => k + 1);
            setHomeRefreshKey((k) => k + 1);
            collectibleRepository.getById(collectibleForEdit.id!).then((updated) => {
              if (updated) setSelectedCollectible(updated);
            });
            setCollectibleForEdit(null);
          }}
        />
      )}

      {selectedWork && (
        <PortfolioWorkDetailModal
          work={selectedWork}
          onClose={() => setSelectedWork(null)}
          onUpdate={() => {
            setPortfolioRefreshKey((k) => k + 1);
            if (selectedWork.id) {
              portfolioRepository.getWorkById(selectedWork.id).then((updated) => {
                if (updated) setSelectedWork(updated);
              });
            }
          }}
          onEdit={(work) => {
            setWorkForEdit(work);
            setSelectedWork(null);
          }}
        />
      )}

      {showNewWork && currentPortfolioId !== null && (
        <PortfolioWorkModal
          portfolioId={currentPortfolioId}
          onClose={() => setShowNewWork(false)}
          onSuccess={() => setPortfolioRefreshKey((k) => k + 1)}
        />
      )}

      {workForEdit && currentPortfolioId !== null && (
        <PortfolioWorkModal
          portfolioId={currentPortfolioId}
          existingWork={workForEdit}
          onClose={() => setWorkForEdit(null)}
          onSuccess={() => {
            setPortfolioRefreshKey((k) => k + 1);
            portfolioRepository.getWorkById(workForEdit.id!).then((updated) => {
              if (updated) setSelectedWork(updated);
            });
            setWorkForEdit(null);
          }}
        />
      )}

      {showNewPortfolio && (
        <PortfolioProfileModal
          existingProfile={null}
          onClose={() => setShowNewPortfolio(false)}
          onSuccess={() => {
            setPortfolioRefreshKey((k) => k + 1);
            setHomeRefreshKey((k) => k + 1);
          }}
        />
      )}

      {showEditProfile && (
        <PortfolioProfileModal
          existingProfile={portfolioProfile}
          onClose={() => setShowEditProfile(false)}
          onSuccess={() => {
            setPortfolioRefreshKey((k) => k + 1);
            setHomeRefreshKey((k) => k + 1);
          }}
          onDeleted={() => {
            setShowEditProfile(false);
            setCurrentPortfolioId(null);
            setPortfolioRefreshKey((k) => k + 1);
            setHomeRefreshKey((k) => k + 1);
          }}
        />
      )}
    </div>
  );
}

function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;

import React, { useState, useEffect } from 'react';
import { portfolioRepository } from '../repositories/portfolioRepository';
import { PortfolioProfile, PortfolioWork } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { ImageViewer } from '../components/ImageViewer';
import { applyThumbs } from '../utils/thumbs';
import { ChevronLeft, Plus, User, Edit, Image as ImageIcon } from 'lucide-react';

interface PortfolioPageProps {
  portfolioId: number;
  onWorkClick: (work: PortfolioWork) => void;
  onNewWork: () => void;
  onEditProfile: () => void;
  onBack: () => void;
  refreshSignal?: number;
}

export const PortfolioPage: React.FC<PortfolioPageProps> = ({
  portfolioId,
  onWorkClick,
  onNewWork,
  onEditProfile,
  onBack,
  refreshSignal,
}) => {
  const { t } = useLanguage();
  const [profile, setProfile] = useState<PortfolioProfile | null>(null);
  const [works, setWorks] = useState<PortfolioWork[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('');

  const [viewer, setViewer] = useState<{ work: PortfolioWork; images: string[] } | null>(null);
  const loadSeq = React.useRef(0);

  const sortWorks = (list: PortfolioWork[]) => [...list].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

  const load = async () => {
    const seq = ++loadSeq.current;
    const isStale = () => seq !== loadSeq.current;

    // 1) Affichage immédiat depuis la copie locale
    const [cachedProfile, cachedWorks] = await Promise.all([
      portfolioRepository.getCachedProfile(portfolioId),
      portfolioRepository.getCachedWorks(portfolioId),
    ]);
    if (isStale()) return;
    if (cachedProfile) setProfile(cachedProfile);
    if (cachedWorks.length > 0) setWorks(sortWorks(cachedWorks));

    // 2) Mise à jour discrète depuis le serveur
    try {
      const [p, fresh] = await Promise.all([
        portfolioRepository.getProfileById(portfolioId),
        portfolioRepository.getWorksSummaryForPortfolio(portfolioId),
      ]);
      if (isStale()) return;
      setProfile(p || null);
      const final = await applyThumbs(
        fresh,
        cachedWorks,
        (w) => w.images[0],
        (w, img) => ({ ...w, images: [img] }),
        700,
        (items) => {
          if (!isStale()) setWorks(sortWorks(items));
        },
        isStale
      );
      if (isStale()) return;
      setWorks(sortWorks(final));
      portfolioRepository.saveWorksCache(portfolioId, final);
    } catch (e) {
      console.warn('Mise à jour depuis le serveur impossible, copie locale conservée :', e);
    }
  };

  const openViewer = async (work: PortfolioWork) => {
    if (!work.images[0]) {
      onWorkClick(work);
      return;
    }
    setViewer({ work, images: work.images });
    try {
      const full = work.id ? await portfolioRepository.getWorkById(work.id) : undefined;
      if (full && full.images.length > 0) {
        setViewer((v) => (v && v.work.id === work.id ? { work: v.work, images: full.images } : v));
      }
    } catch {
      /* on garde la miniature */
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portfolioId]);

  // Recharge les données après une modif, sans réinitialiser le filtre en cours
  useEffect(() => {
    if (refreshSignal !== undefined) {
      load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshSignal]);

  const allCategories = [...new Set(works.flatMap((w) => w.categories || []))].sort();
  const filteredWorks = categoryFilter ? works.filter((w) => (w.categories || []).includes(categoryFilter)) : works;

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
        <h1 className="text-2xl font-bold text-white flex-1 truncate">{profile?.nom || t('portfolio_title')}</h1>
        <button
          onClick={onNewWork}
          title={t('new_work')}
          aria-label={t('new_work')}
          className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-white shadow-lg shadow-primary/30 shrink-0"
        >
          <Plus size={20} />
        </button>
      </div>

      {/* Profil de ce portfolio */}
      <button
        onClick={onEditProfile}
        className="w-full text-left bg-bg-card rounded-2xl p-4 mb-5 flex items-center gap-4"
      >
        <div className="w-16 h-16 rounded-2xl bg-bg-input overflow-hidden shrink-0 flex items-center justify-center">
          {profile?.photo ? (
            <img src={profile.photo} alt={profile.nom} className="w-full h-full object-cover" />
          ) : (
            <User size={26} className="text-gray-600" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          {profile?.titrePro && <p className="text-primary text-sm truncate">{profile.titrePro}</p>}
          {profile?.categories && profile.categories.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {profile.categories.map((cat) => (
                <span key={cat} className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-primary/15 text-primary">
                  {cat}
                </span>
              ))}
            </div>
          )}
          {profile?.bio && <p className="text-gray-400 text-xs mt-1 line-clamp-2">{profile.bio}</p>}
        </div>
        <Edit size={16} className="text-gray-500 shrink-0" />
      </button>

      {/* Œuvres */}
      {works.length === 0 ? (
        <div className="text-center text-gray-500 py-16">
          <ImageIcon size={32} className="mx-auto mb-3 opacity-40" />
          {t('no_works_yet')}
        </div>
      ) : (
        <>
          {allCategories.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-1 mb-4 -mx-4 px-4" style={{ scrollbarWidth: 'none' }}>
              <button
                onClick={() => setCategoryFilter('')}
                className={`shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
                  categoryFilter === '' ? 'bg-primary text-white' : 'bg-bg-card text-gray-300'
                }`}
              >
                {t('filter_all')}
              </button>
              {allCategories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
                    categoryFilter === cat ? 'bg-primary text-white' : 'bg-bg-card text-gray-300'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
          <div className="columns-2 sm:columns-3 md:columns-4 gap-2">
            {filteredWorks.map((work) => (
              <button
                key={work.id}
                onClick={() => openViewer(work)}
                className="relative block w-full mb-2 break-inside-avoid rounded-xl overflow-hidden bg-bg-card text-left"
              >
                {work.images[0] ? (
                  <img src={work.images[0]} alt={work.titre} loading="lazy" className="w-full h-auto block" />
                ) : (
                  <div className="w-full aspect-square flex items-center justify-center">
                    <ImageIcon size={26} className="text-gray-600" />
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 px-2 pt-6 pb-1.5 bg-gradient-to-t from-black/75 to-transparent">
                  <p className="text-white text-[11px] font-medium truncate">{work.titre}</p>
                </div>
              </button>
            ))}
          </div>
        </>
      )}

      {viewer && (
        <ImageViewer
          images={viewer.images}
          title={viewer.work.titre}
          onClose={() => setViewer(null)}
          onOpenDetails={() => {
            const w = viewer.work;
            setViewer(null);
            onWorkClick(w);
          }}
        />
      )}
    </div>
  );
};

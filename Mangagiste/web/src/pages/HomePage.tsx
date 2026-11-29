import React, { useState, useEffect } from 'react';
import { mangaRepository } from '../repositories/mangaRepository';
import { collectibleRepository } from '../repositories/collectibleRepository';
import { portfolioRepository } from '../repositories/portfolioRepository';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { BookOpen, Boxes, Clapperboard, Disc3, Gamepad2, Layers, Image, Palette } from 'lucide-react';
import { CollectibleType } from '../types';

export type HomeDestination = 'manga' | CollectibleType | 'portfolio';

interface HomePageProps {
  onSelect: (destination: HomeDestination) => void;
}

const ALL_COLLECTIBLE_TYPES: CollectibleType[] = ['figurine', 'dvd', 'cd', 'jeu_video', 'carte', 'artbook'];

export const HomePage: React.FC<HomePageProps> = ({ onSelect }) => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [counts, setCounts] = useState<Record<HomeDestination, number>>({
    manga: 0,
    figurine: 0,
    dvd: 0,
    cd: 0,
    jeu_video: 0,
    carte: 0,
    artbook: 0,
    portfolio: 0,
  });

  useEffect(() => {
    if (!user?.id) return;
    const cacheKey = `home_counts_${user.id}`;

    // Affichage immédiat des derniers compteurs connus
    try {
      const saved = localStorage.getItem(cacheKey);
      if (saved) setCounts((c) => ({ ...c, ...JSON.parse(saved) }));
    } catch {
      /* ignoré */
    }

    // Mise à jour en arrière-plan (requêtes en parallèle)
    let cancelled = false;
    const loadCounts = async () => {
      try {
        const [mangaCount, collectibleCounts, portfolioCount] = await Promise.all([
          mangaRepository.count(user.id),
          collectibleRepository.countAllTypesForUser(user.id, ALL_COLLECTIBLE_TYPES),
          portfolioRepository.countProfilesForUser(user.id),
        ]);
        if (cancelled) return;
        const next = { manga: mangaCount, portfolio: portfolioCount, ...collectibleCounts } as Record<HomeDestination, number>;
        setCounts(next);
        try {
          localStorage.setItem(cacheKey, JSON.stringify(next));
        } catch {
          /* ignoré */
        }
      } catch (e) {
        console.warn('Compteurs non mis à jour :', e);
      }
    };
    loadCounts();
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const cards: { key: HomeDestination; icon: React.ElementType; title: string; desc: string }[] = [
    { key: 'manga', icon: BookOpen, title: t('my_mangas'), desc: t('my_mangas_desc') },
    { key: 'figurine', icon: Boxes, title: t('my_figurines'), desc: t('my_figurines_desc') },
    { key: 'dvd', icon: Clapperboard, title: t('my_dvds'), desc: t('my_dvds_desc') },
    { key: 'cd', icon: Disc3, title: t('my_cds'), desc: t('my_cds_desc') },
    { key: 'jeu_video', icon: Gamepad2, title: t('my_games'), desc: t('my_games_desc') },
    { key: 'carte', icon: Layers, title: t('my_cards'), desc: t('my_cards_desc') },
    { key: 'artbook', icon: Image, title: t('my_artbooks'), desc: t('my_artbooks_desc') },
    { key: 'portfolio', icon: Palette, title: t('my_portfolios'), desc: t('my_portfolios_desc') },
  ];

  // La collection la plus fournie s'affiche en grand, en haut
  const sorted = [...cards].sort((a, b) => counts[b.key] - counts[a.key]);
  const [featured, ...rest] = sorted;

  const CardIcon = featured.icon;

  return (
    <div className="px-4 pt-6 pb-8">
      <p className="text-primary text-xs font-bold uppercase tracking-widest">{t('home_title')}</p>
      <h1 className="text-3xl font-bold text-white mt-1">{t('home_subtitle')}</h1>

      {/* Carte principale : la collection la plus fournie */}
      <button
        onClick={() => onSelect(featured.key)}
        className="w-full text-left mt-6 rounded-3xl p-6 relative overflow-hidden bg-gradient-to-br from-primary to-purple-700"
      >
        <span className="absolute top-4 right-4 bg-white/20 text-white text-xs font-bold px-3 py-1 rounded-full">
          {t('items_count', { n: counts[featured.key] })}
        </span>
        <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center mb-6">
          <CardIcon size={26} className="text-white" />
        </div>
        <p className="text-white text-xl font-bold">{featured.title}</p>
        <p className="text-white/80 text-sm mt-1">{featured.desc}</p>
      </button>

      {/* Les autres collections en petites cartes */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-4">
        {rest.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.key}
              onClick={() => onSelect(card.key)}
              className="text-left bg-bg-card rounded-2xl p-4"
            >
              <div className="w-10 h-10 rounded-xl bg-primary/20 text-primary flex items-center justify-center mb-3">
                <Icon size={18} />
              </div>
              <p className="text-white font-semibold text-sm">{card.title}</p>
              <p className="text-gray-500 text-xs mt-0.5">{card.desc}</p>
              <p className="text-gray-400 text-xs mt-2">{t('items_count', { n: counts[card.key] })}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
};

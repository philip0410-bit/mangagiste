import React, { useState, useEffect } from 'react';
import { portfolioRepository } from '../repositories/portfolioRepository';
import { PortfolioProfile } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { ChevronLeft, Plus, User, Palette } from 'lucide-react';

interface PortfolioListPageProps {
  onSelectPortfolio: (portfolio: PortfolioProfile) => void;
  onNewPortfolio: () => void;
  onBack: () => void;
}

export const PortfolioListPage: React.FC<PortfolioListPageProps> = ({
  onSelectPortfolio,
  onNewPortfolio,
  onBack,
}) => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [portfolios, setPortfolios] = useState<PortfolioProfile[]>([]);
  const [workCounts, setWorkCounts] = useState<Record<number, number>>({});

  const load = async () => {
    if (!user?.id) return;
    const countsKey = `portfolio_counts_${user.id}`;

    // 1) Affichage immédiat depuis la copie locale
    const cached = await portfolioRepository.getCachedProfiles(user.id);
    if (cached.length > 0) setPortfolios(cached.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()));
    try {
      const saved = localStorage.getItem(countsKey);
      if (saved) setWorkCounts(JSON.parse(saved));
    } catch {
      /* ignoré */
    }

    // 2) Mise à jour discrète depuis le serveur
    try {
      const [list, counts] = await Promise.all([
        portfolioRepository.getAllProfilesForUser(user.id),
        portfolioRepository.getWorkCountsForUser(user.id),
      ]);
      setPortfolios(list.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()));
      setWorkCounts(counts);
      portfolioRepository.saveProfilesCache(user.id, list);
      try {
        localStorage.setItem(countsKey, JSON.stringify(counts));
      } catch {
        /* ignoré */
      }
    } catch (e) {
      console.warn('Mise à jour depuis le serveur impossible, copie locale conservée :', e);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  return (
    <div className="px-4 pt-4 pb-8">
      <div className="flex items-center gap-2 mb-4">
        <button
          onClick={onBack}
          aria-label={t('back_to_home')}
          className="w-9 h-9 rounded-full bg-bg-card flex items-center justify-center text-gray-300 shrink-0"
        >
          <ChevronLeft size={18} />
        </button>
        <h1 className="text-2xl font-bold text-white flex-1 truncate">{t('my_portfolios')}</h1>
        <button
          onClick={onNewPortfolio}
          title={t('new_portfolio')}
          aria-label={t('new_portfolio')}
          className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-white shadow-lg shadow-primary/30 shrink-0"
        >
          <Plus size={20} />
        </button>
      </div>

      {portfolios.length === 0 ? (
        <div className="text-center text-gray-500 py-16">
          <Palette size={32} className="mx-auto mb-3 opacity-40" />
          {t('no_portfolios_yet')}
        </div>
      ) : (
        <div className="space-y-3">
          {portfolios.map((p) => (
            <button
              key={p.id}
              onClick={() => onSelectPortfolio(p)}
              className="w-full text-left bg-bg-card rounded-2xl p-4 flex items-center gap-4"
            >
              <div className="w-14 h-14 rounded-2xl bg-bg-input overflow-hidden shrink-0 flex items-center justify-center">
                {p.photo ? (
                  <img src={p.photo} alt={p.nom} className="w-full h-full object-cover" />
                ) : (
                  <User size={22} className="text-gray-600" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white font-semibold truncate">{p.nom || t('new_portfolio')}</p>
                {p.titrePro && <p className="text-primary text-sm truncate">{p.titrePro}</p>}
                <p className="text-gray-500 text-xs mt-0.5">{t('works_count', { n: p.id ? workCounts[p.id] || 0 : 0 })}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

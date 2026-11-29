import React, { useState } from 'react';
import { PortfolioWork } from '../types';
import { portfolioRepository } from '../repositories/portfolioRepository';
import { useLanguage } from '../contexts/LanguageContext';
import { ImageViewer } from './ImageViewer';
import {
  X,
  Trash2,
  Edit,
  ChevronLeft,
  ChevronRight,
  Briefcase,
  Calendar,
  Wrench,
  UserCog,
  Target,
  Tag,
} from 'lucide-react';

interface PortfolioWorkDetailModalProps {
  work: PortfolioWork;
  onClose: () => void;
  onUpdate: () => void;
  onEdit: (work: PortfolioWork) => void;
}

export const PortfolioWorkDetailModal: React.FC<PortfolioWorkDetailModalProps> = ({
  work,
  onClose,
  onUpdate,
  onEdit,
}) => {
  const { t } = useLanguage();
  const [imageIndex, setImageIndex] = useState(0);
  const [viewerStart, setViewerStart] = useState<number | null>(null);

  const handleDelete = async () => {
    if (window.confirm(t('delete_work_confirm'))) {
      await portfolioRepository.deleteWork(work.id!);
      onUpdate();
      onClose();
    }
  };

  const nextImage = () => setImageIndex((i) => (i + 1) % work.images.length);
  const prevImage = () => setImageIndex((i) => (i - 1 + work.images.length) % work.images.length);

  const touchStartX = React.useRef<number | null>(null);
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || work.images.length <= 1) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    if (deltaX > 40) prevImage();
    else if (deltaX < -40) nextImage();
    touchStartX.current = null;
  };

  const InfoRow = ({
    icon: Icon,
    label,
    value,
    color = 'text-primary bg-primary/20',
  }: {
    icon: React.ElementType;
    label: string;
    value: React.ReactNode;
    color?: string;
  }) => {
    if (!value) return null;
    return (
      <div className="flex items-center gap-3 bg-bg-card rounded-2xl p-4">
        <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
          <Icon size={18} />
        </span>
        <span className="min-w-0">
          <span className="block text-xs text-gray-400 uppercase tracking-wide">{label}</span>
          <span className="block text-white font-medium truncate">{value}</span>
        </span>
      </div>
    );
  };

  const TextBlock = ({ label, value }: { label: string; value?: string }) => {
    if (!value) return null;
    return (
      <div className="bg-bg-card rounded-2xl p-4">
        <span className="block text-xs text-gray-400 uppercase tracking-wide mb-2">{label}</span>
        <p className="text-white text-sm whitespace-pre-wrap">{value}</p>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-bg z-50 overflow-y-auto">
      <div className="flex items-center justify-between px-4 py-4 sticky top-0 bg-bg/95 backdrop-blur z-10 md:max-w-2xl md:mx-auto">
        <button
          onClick={onClose}
          className="w-9 h-9 rounded-full bg-bg-card flex items-center justify-center text-gray-300"
          aria-label={t('close')}
        >
          <X size={18} />
        </button>
        <h2 className="text-base font-bold text-white truncate px-2">{work.titre}</h2>
        <button
          onClick={() => onEdit(work)}
          className="w-9 h-9 rounded-full bg-bg-card flex items-center justify-center text-gray-300"
          aria-label={t('edit_item_btn')}
        >
          <Edit size={16} />
        </button>
      </div>

      <div className="px-4 pb-8 space-y-5 md:max-w-2xl md:mx-auto">
        {/* Image */}
        <div
          className="relative bg-white rounded-2xl p-3 aspect-square max-w-xs mx-auto flex items-center justify-center touch-pan-y"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {work.images[imageIndex] ? (
            <img
              src={work.images[imageIndex]}
              alt={work.titre}
              onClick={() => setViewerStart(imageIndex)}
              className="max-w-full max-h-full object-contain rounded select-none cursor-zoom-in"
              draggable={false}
            />
          ) : (
            <div className="text-gray-400 text-center text-sm">
              <p>{t('no_image')}</p>
              <p className="mt-1">{t('no_image_2')}</p>
            </div>
          )}
        </div>

        {work.images.length > 1 && (
          <div className="flex items-center justify-center gap-4 -mt-2">
            <button onClick={prevImage} className="w-8 h-8 rounded-full bg-bg-card flex items-center justify-center text-gray-300">
              <ChevronLeft size={16} />
            </button>
            <span className="text-xs text-gray-500">{imageIndex + 1} / {work.images.length}</span>
            <button onClick={nextImage} className="w-8 h-8 rounded-full bg-bg-card flex items-center justify-center text-gray-300">
              <ChevronRight size={16} />
            </button>
          </div>
        )}

        {/* Fiche technique */}
        <div className="space-y-3">
          <InfoRow icon={Briefcase} label={t('client_context_label')} value={work.client} color="text-indigo-400 bg-indigo-500/20" />
          <InfoRow icon={UserCog} label={t('role_label')} value={work.role} color="text-blue-400 bg-blue-500/20" />
          <InfoRow icon={Calendar} label={t('realization_date_label')} value={work.date} color="text-amber-400 bg-amber-500/20" />
          <InfoRow icon={Wrench} label={t('tools_label')} value={work.outils} color="text-rose-400 bg-rose-500/20" />
        </div>

        {work.categories && work.categories.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            <Tag size={14} className="text-gray-500" />
            {work.categories.map((cat) => (
              <span key={cat} className="text-xs font-medium px-3 py-1 rounded-full bg-primary/15 text-primary">
                {cat}
              </span>
            ))}
          </div>
        )}

        {/* Histoire du projet */}
        {(work.brief || work.cible || work.inspiration) && (
          <div className="space-y-3">
            <span className="block text-xs text-gray-400 uppercase tracking-wide px-1">{t('section_story')}</span>
            <TextBlock label={t('brief_label')} value={work.brief} />
            <InfoRow icon={Target} label={t('target_label')} value={work.cible} color="text-emerald-400 bg-emerald-500/20" />
            <TextBlock label={t('inspiration_label')} value={work.inspiration} />
          </div>
        )}

        {/* Processus de création */}
        {(work.etapesCles || work.defis) && (
          <div className="space-y-3">
            <span className="block text-xs text-gray-400 uppercase tracking-wide px-1">{t('section_process')}</span>
            <TextBlock label={t('key_steps_label')} value={work.etapesCles} />
            <TextBlock label={t('challenges_label')} value={work.defis} />
          </div>
        )}

        {/* Actions */}
        <div className="space-y-2 pt-2">
          <button
            onClick={() => onEdit(work)}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-primary text-white rounded-xl font-medium"
          >
            <Edit size={18} />
            {t('edit_item_btn')}
          </button>
          <button
            onClick={handleDelete}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-red-500/10 text-red-400 rounded-xl font-medium"
          >
            <Trash2 size={18} />
            {t('delete_btn')}
          </button>
        </div>
      </div>

      {viewerStart !== null && (
        <ImageViewer
          images={work.images}
          startIndex={viewerStart}
          title={work.titre}
          onClose={() => setViewerStart(null)}
        />
      )}
    </div>
  );
};

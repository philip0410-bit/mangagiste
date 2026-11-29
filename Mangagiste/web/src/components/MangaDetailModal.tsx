import React, { useState } from 'react';
import { Manga, MangaVolume } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { mangaRepository } from '../repositories/mangaRepository';
import {
  X,
  Trash2,
  Edit,
  ChevronLeft,
  ChevronRight,
  User,
  PenTool,
  Globe,
  Calendar,
  Layers,
  BookOpen,
  Plus,
  Star,
  ImageIcon,
  Tag,
  ShoppingCart,
} from 'lucide-react';

interface MangaDetailModalProps {
  manga: Manga;
  onClose: () => void;
  onUpdate: () => void;
  onAddVolume: (manga: Manga, presetNumero?: number) => void;
  onEdit: (manga: Manga) => void;
  onEditVolume: (manga: Manga, volume: MangaVolume) => void;
}

export const MangaDetailModal: React.FC<MangaDetailModalProps> = ({
  manga,
  onClose,
  onUpdate,
  onAddVolume,
  onEdit,
  onEditVolume,
}) => {
  const { t, tv } = useLanguage();
  const [selectedVolume, setSelectedVolume] = useState<MangaVolume | null>(
    manga.volumes[0] || null
  );
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  const handleDelete = async () => {
    if (window.confirm(t('delete_confirm'))) {
      await mangaRepository.delete(manga.id!);
      onUpdate();
      onClose();
    }
  };

  const renderStars = (note: number, onChange?: (note: number) => void) => {
    return (
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            size={22}
            onClick={() => onChange && onChange(star)}
            className={`cursor-pointer transition-colors ${
              star <= note ? 'text-amber-400 fill-amber-400' : 'text-gray-600'
            }`}
          />
        ))}
      </div>
    );
  };

  const handleNoteChange = async (newNote: number) => {
    await mangaRepository.update(manga.id!, { note: newNote });
    onUpdate();
  };

  const handleToggleToBuy = async () => {
    await mangaRepository.update(manga.id!, { aAcheter: !manga.aAcheter });
    onUpdate();
  };

  const currentVolume = selectedVolume || manga.volumes[0];
  const currentImages = currentVolume?.coverImages || [];
  const currentImage = currentImages[currentImageIndex] || '';

  const sortedVolumes = manga.volumes.slice().sort((a, b) => a.numero - b.numero);

  // Passe à l'image suivante, en traversant les volumes si besoin
  // (ex: vol.1 img1 -> vol.2 img1 -> vol.2 img2 -> vol.2 img3 -> vol.3 img1 ...)
  const nextImage = () => {
    if (currentImageIndex < currentImages.length - 1) {
      setCurrentImageIndex(currentImageIndex + 1);
      return;
    }
    if (!currentVolume) return;
    const idx = sortedVolumes.findIndex((v) => v.numero === currentVolume.numero);
    for (let i = 1; i <= sortedVolumes.length; i++) {
      const candidate = sortedVolumes[(idx + i) % sortedVolumes.length];
      if (candidate.coverImages.length > 0) {
        setSelectedVolume(candidate);
        setCurrentImageIndex(0);
        return;
      }
    }
  };

  const prevImage = () => {
    if (currentImageIndex > 0) {
      setCurrentImageIndex(currentImageIndex - 1);
      return;
    }
    if (!currentVolume) return;
    const idx = sortedVolumes.findIndex((v) => v.numero === currentVolume.numero);
    for (let i = 1; i <= sortedVolumes.length; i++) {
      const candidate = sortedVolumes[(idx - i + sortedVolumes.length * 2) % sortedVolumes.length];
      if (candidate.coverImages.length > 0) {
        setSelectedVolume(candidate);
        setCurrentImageIndex(candidate.coverImages.length - 1);
        return;
      }
    }
  };

  const totalImagesCount = sortedVolumes.reduce((sum, v) => sum + v.coverImages.length, 0);

  // Volumes "à acheter" : tous les trous parmi les volumes déjà possédés,
  // plus le tout prochain volume à la suite du dernier possédé — mais pas
  // au-delà (pas la peine d'afficher le volume 10 si on n'a pas encore le 9).
  // Uniquement si ce manga est dans la liste "à acheter". Calculé directement
  // à partir des volumes réellement possédés (pas du champ volumesManquants,
  // qui peut être périmé sur des mangas créés/édités avant ce correctif).
  const toBuyNumbers: number[] = (() => {
    if (!manga.aAcheter) return [];
    const ownedNumbers = new Set(manga.volumes.map((v) => v.numero));
    const maxOwned = manga.volumes.length > 0 ? Math.max(...manga.volumes.map((v) => v.numero)) : 0;

    const gaps: number[] = [];
    for (let i = 1; i < maxOwned; i++) {
      if (!ownedNumbers.has(i)) gaps.push(i);
    }

    const nextNumero = maxOwned + 1;
    const canAddNext = manga.volumesTotal === 'en_cours' || nextNumero <= manga.volumesTotal;
    if (canAddNext) gaps.push(nextNumero);

    return gaps;
  })();

  // Liste complète des volumes manquants (calcul frais, même raison que ci-dessus)
  const allMissingNumbers: number[] =
    manga.volumesTotal === 'en_cours'
      ? []
      : (() => {
          const ownedNumbers = new Set(manga.volumes.map((v) => v.numero));
          const missing: number[] = [];
          for (let i = 1; i <= manga.volumesTotal; i++) {
            if (!ownedNumbers.has(i)) missing.push(i);
          }
          return missing;
        })();

  const isCurrentCoverPreference =
    currentVolume &&
    (manga.coverVolumeNumero ?? sortedVolumes.find((v) => v.coverImages.length > 0)?.numero) === currentVolume.numero &&
    (manga.coverImageIndex ?? 0) === currentImageIndex;

  const handleSetAsCover = async () => {
    if (!currentVolume || !currentImage) return;
    await mangaRepository.update(manga.id!, {
      coverVolumeNumero: currentVolume.numero,
      coverImageIndex: currentImageIndex,
    });
    onUpdate();
  };

  const canAddVolume = manga.volumesTotal === 'en_cours' || !manga.complet;
  const title =
    manga.titres[manga.titreAffiche] || manga.titres.french || manga.titres.korean || manga.titres.japanese;

  // Glisser l'image pour changer de couverture
  const touchStartX = React.useRef<number | null>(null);
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    const SWIPE_THRESHOLD = 40;
    if (deltaX > SWIPE_THRESHOLD) {
      prevImage();
    } else if (deltaX < -SWIPE_THRESHOLD) {
      nextImage();
    }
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
  }) => (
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

  return (
    <div className="fixed inset-0 bg-bg z-50 overflow-y-auto">
      {/* En-tête */}
      <div className="flex items-center justify-between px-4 py-4 sticky top-0 bg-bg/95 backdrop-blur z-10 md:max-w-2xl md:mx-auto">
        <button
          onClick={onClose}
          className="w-9 h-9 rounded-full bg-bg-card flex items-center justify-center text-gray-300"
          aria-label={t('close')}
        >
          <X size={18} />
        </button>
        <div className="text-center min-w-0 px-2">
          <p className="text-[11px] uppercase tracking-widest text-gray-500 truncate">{manga.auteur}</p>
          <h2 className="text-base font-bold text-white truncate">{title}</h2>
        </div>
        <button
          onClick={() => onEdit(manga)}
          className="w-9 h-9 rounded-full bg-bg-card flex items-center justify-center text-gray-300"
          aria-label={t('edit_manga_tooltip')}
        >
          <Edit size={16} />
        </button>
      </div>

      <div className="px-4 pb-8 space-y-5 md:max-w-2xl md:mx-auto">
        {/* Couverture */}
        <div
          className="relative bg-white rounded-2xl p-3 aspect-[3/4] max-w-xs mx-auto flex items-center justify-center touch-pan-y"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {currentVolume && (
            <span className="absolute top-3 right-3 bg-primary text-white text-xs font-bold px-3 py-1 rounded-full">
              Vol. {currentVolume.numero}
            </span>
          )}
          {currentImage ? (
            <img
              src={currentImage}
              alt="Couverture"
              className="max-w-full max-h-full object-contain rounded pointer-events-none select-none"
              draggable={false}
            />
          ) : (
            <div className="text-gray-400 text-center text-sm">
              <p>{t('no_image')}</p>
              <p className="mt-1">{t('no_image_2')}</p>
            </div>
          )}
        </div>

        {currentImages.length > 0 && totalImagesCount > 1 && (
          <div className="flex items-center justify-center gap-4 -mt-2">
            <button onClick={prevImage} className="w-8 h-8 rounded-full bg-bg-card flex items-center justify-center text-gray-300">
              <ChevronLeft size={16} />
            </button>
            <span className="text-xs text-gray-500">{currentImageIndex + 1} / {currentImages.length}</span>
            <button onClick={nextImage} className="w-8 h-8 rounded-full bg-bg-card flex items-center justify-center text-gray-300">
              <ChevronRight size={16} />
            </button>
          </div>
        )}

        {currentImage && (
          <button
            onClick={handleSetAsCover}
            disabled={!!isCurrentCoverPreference}
            className={`flex items-center justify-center gap-2 mx-auto text-xs font-medium px-3 py-1.5 rounded-full ${
              isCurrentCoverPreference
                ? 'text-accent-green bg-accent-green/10'
                : 'text-gray-300 bg-bg-card'
            }`}
          >
            <ImageIcon size={14} />
            {isCurrentCoverPreference ? t('is_cover') : t('set_as_cover')}
          </button>
        )}

        {/* Sélecteur de volume, dans l'ordre chronologique : ~4 lignes visibles
            max, défilement vertical au-delà. Violet = volume affiché,
            gris = volume possédé, orange en pointillés = volume à acheter
            (pas encore possédé, manga dans la liste "à acheter"). */}
        {(manga.volumes.length > 0 || toBuyNumbers.length > 0) && (
          <div className="flex flex-wrap content-start gap-2 max-h-44 overflow-y-auto pr-1">
            {[
              ...manga.volumes.map((vol) => ({ numero: vol.numero, owned: true as const, vol })),
              ...toBuyNumbers.map((numero) => ({ numero, owned: false as const, vol: undefined })),
            ]
              .sort((a, b) => a.numero - b.numero)
              .map((item) =>
                item.owned ? (
                  <button
                    key={`owned-${item.numero}`}
                    onClick={() => {
                      setSelectedVolume(item.vol!);
                      setCurrentImageIndex(0);
                    }}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                      selectedVolume?.numero === item.numero
                        ? 'bg-primary text-white'
                        : 'bg-bg-card text-gray-300'
                    }`}
                  >
                    Vol. {item.numero}
                  </button>
                ) : (
                  <button
                    key={`tobuy-${item.numero}`}
                    onClick={() => onAddVolume(manga, item.numero)}
                    title={t('volume_to_buy_hint')}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium bg-amber-500/15 text-amber-400 border border-dashed border-amber-500/50"
                  >
                    <ShoppingCart size={13} />
                    Vol. {item.numero}
                  </button>
                )
              )}
          </div>
        )}

        {/* Titres */}
        <div className="bg-bg-card rounded-2xl p-4 space-y-2">
          <span className="block text-xs text-gray-400 uppercase tracking-wide">{t('title_label')}</span>
          {manga.titres.french && <p className="text-white text-sm">🇫🇷 {manga.titres.french}</p>}
          {manga.titres.korean && <p className="text-white text-sm">🇰🇷 {manga.titres.korean}</p>}
          {manga.titres.japanese && <p className="text-white text-sm">🇯🇵 {manga.titres.japanese}</p>}
        </div>

        {/* Catégories */}
        {manga.categories && manga.categories.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            <Tag size={14} className="text-gray-500" />
            {manga.categories.map((cat) => (
              <span key={cat} className="text-xs font-medium px-3 py-1 rounded-full bg-primary/15 text-primary">
                {tv(cat)}
              </span>
            ))}
          </div>
        )}

        {/* Infos */}
        <div className="space-y-3">
          <InfoRow icon={User} label={t('author_volume', { n: currentVolume?.numero ?? '-' })} value={currentVolume?.auteur || manga.auteur} />
          <InfoRow
            icon={PenTool}
            label={t('artist_volume', { n: currentVolume?.numero ?? '-' })}
            value={currentVolume?.dessinateur || manga.dessinateur || manga.auteur}
            color="text-blue-400 bg-blue-500/20"
          />
          <InfoRow icon={Globe} label={t('origin_label')} value={tv(manga.origine)} color="text-emerald-400 bg-emerald-500/20" />
          <InfoRow
            icon={Calendar}
            label={t('year_volume', { n: currentVolume?.numero ?? '-' })}
            value={currentVolume?.annee || manga.anneeDebut}
            color="text-amber-400 bg-amber-500/20"
          />
          <InfoRow
            icon={Layers}
            label={t('versions_label')}
            value={(selectedVolume?.versions || manga.versions).map(tv).join(', ') || '-'}
            color="text-pink-400 bg-pink-500/20"
          />
          <InfoRow
            icon={BookOpen}
            label={t('total_volumes')}
            value={manga.volumesTotal === 'en_cours' ? t('ongoing') : manga.volumesTotal}
          />
        </div>

        {/* Note */}
        <div className="bg-bg-card rounded-2xl p-4">
          <span className="block text-xs text-gray-400 uppercase tracking-wide mb-2">{t('note_label')}</span>
          {renderStars(manga.note, handleNoteChange)}
        </div>

        {/* Statut + ajout de volume */}
        <div className="bg-bg-card rounded-2xl p-4">
          <div className="flex items-center justify-between gap-3">
            <span
              className={`px-3 py-1.5 rounded-full text-xs font-bold ${
                manga.complet ? 'bg-accent-green/20 text-accent-green' : 'bg-white/10 text-gray-300'
              }`}
            >
              {manga.complet ? t('complete_badge') : t('incomplete_badge')}
            </span>
            {canAddVolume ? (
              <button
                onClick={() => onAddVolume(manga)}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-xl text-sm font-medium"
              >
                <Plus size={16} />
                {t('add_volume_btn')}
              </button>
            ) : (
              <span className="text-gray-500 text-xs italic">{t('collection_complete')}</span>
            )}
          </div>
          {allMissingNumbers.length > 0 && (
            <p className="mt-3 text-sm text-gray-400">
              <span className="font-medium text-gray-300">{t('missing_volumes')}</span> {allMissingNumbers.join(', ')}
            </p>
          )}
          <button
            onClick={handleToggleToBuy}
            className={`mt-3 w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
              manga.aAcheter ? 'bg-purple-600 text-white' : 'bg-white/5 text-gray-300'
            }`}
          >
            <ShoppingCart size={16} />
            {manga.aAcheter ? t('in_to_buy_list') : t('add_to_buy_list')}
          </button>
        </div>

        {/* Mémo */}
        <div className="bg-bg-card rounded-2xl p-4">
          <span className="block text-xs text-gray-400 uppercase tracking-wide mb-2">{t('memo_label')}</span>
          <textarea
            value={manga.memo}
            onChange={async (e) => {
              await mangaRepository.update(manga.id!, { memo: e.target.value });
              onUpdate();
            }}
            className="w-full bg-bg-input text-white placeholder-gray-500 rounded-xl px-3 py-3 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
            rows={4}
            placeholder={t('memo_placeholder')}
          />
          <label className="flex items-center gap-2 mt-3 text-sm text-gray-400">
            <input
              type="checkbox"
              checked={manga.memoPublic}
              onChange={async (e) => {
                await mangaRepository.update(manga.id!, { memoPublic: e.target.checked });
                onUpdate();
              }}
              className="rounded text-primary focus:ring-primary"
            />
            {t('memo_public')}
          </label>
        </div>

        {/* Actions */}
        <div className="space-y-2 pt-2">
          <button
            onClick={() => onEdit(manga)}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-primary text-white rounded-xl font-medium"
          >
            <Edit size={18} />
            {t('edit_manga_btn')}
          </button>
          {currentVolume && (
            <button
              onClick={() => onEditVolume(manga, currentVolume)}
              className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-bg-card text-white rounded-xl font-medium border border-white/10"
            >
              <Edit size={18} />
              {t('edit_volume_btn')}
            </button>
          )}
          <button
            onClick={handleDelete}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-red-500/10 text-red-400 rounded-xl font-medium"
          >
            <Trash2 size={18} />
            {t('delete_btn')}
          </button>
        </div>
      </div>
    </div>
  );
};

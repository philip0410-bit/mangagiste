import React, { useState } from 'react';
import { Collectible } from '../types';
import { collectibleRepository } from '../repositories/collectibleRepository';
import { useLanguage } from '../contexts/LanguageContext';
import { ImageViewer } from './ImageViewer';
import {
  X,
  Trash2,
  Edit,
  ChevronLeft,
  ChevronRight,
  Star,
  Calendar,
  Globe,
  User,
  Tag,
  Sparkles,
  Gamepad2,
  Award,
  Hash,
  Palette,
  ShieldCheck,
  Coins,
  Layers,
  Package,
  BadgeCheck,
  Ruler,
  Book,
  MapPin,
  ShoppingBag,
} from 'lucide-react';

interface CollectibleDetailModalProps {
  item: Collectible;
  onClose: () => void;
  onUpdate: () => void;
  onEdit: (item: Collectible) => void;
}

export const CollectibleDetailModal: React.FC<CollectibleDetailModalProps> = ({
  item,
  onClose,
  onUpdate,
  onEdit,
}) => {
  const { t } = useLanguage();
  const [imageIndex, setImageIndex] = useState(0);
  const [viewerStart, setViewerStart] = useState<number | null>(null);
  const illustrations = (item.illustrations || []).filter((i) => i.image);
  const allImages = [...item.images, ...illustrations.map((i) => i.image)];
  const allCaptions = [...item.images.map(() => ''), ...illustrations.map((i) => i.nom || '')];

  const typeLabel =
    item.type === 'figurine' ? t('type_figurine') :
    item.type === 'dvd' ? t('type_dvd') :
    item.type === 'cd' ? t('type_cd') :
    item.type === 'jeu_video' ? t('type_jeu_video') :
    item.type === 'carte' ? t('type_carte') : t('type_artbook');
  const creatorLabel =
    item.type === 'figurine' ? t('creator_figurine') :
    item.type === 'dvd' ? t('creator_dvd') :
    item.type === 'cd' ? t('creator_cd') :
    item.type === 'jeu_video' ? t('creator_jeu_video') :
    item.type === 'carte' ? t('creator_carte') : t('creator_artbook');
  const themeLabel =
    item.type === 'figurine' ? t('theme_label_figurine') :
    item.type === 'dvd' ? t('theme_label_dvd') : t('theme_label_artbook');
  const editionLabel =
    item.type === 'carte' ? t('edition_label_carte') :
    item.type === 'jeu_video' ? t('edition_label_jeu_video') : t('edition_label_artbook');

  const handleDelete = async () => {
    if (window.confirm(t('delete_item_confirm'))) {
      await collectibleRepository.delete(item.id!);
      onUpdate();
      onClose();
    }
  };

  const handleNoteChange = async (newNote: number) => {
    await collectibleRepository.update(item.id!, { note: newNote });
    onUpdate();
  };

  const nextImage = () => setImageIndex((i) => (i + 1) % item.images.length);
  const prevImage = () => setImageIndex((i) => (i - 1 + item.images.length) % item.images.length);

  const touchStartX = React.useRef<number | null>(null);
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || item.images.length <= 1) return;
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
    if (value === undefined || value === null || value === '') return null;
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

  const currentValue = item.valeurActuelle ?? item.valeurEstimee;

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
        <div className="text-center min-w-0 px-2">
          <p className="text-[11px] uppercase tracking-widest text-gray-500 truncate">{typeLabel}</p>
          <h2 className="text-base font-bold text-white truncate">{item.titre}</h2>
        </div>
        <button
          onClick={() => onEdit(item)}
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
          {item.images[imageIndex] ? (
            <img
              src={item.images[imageIndex]}
              alt={item.titre}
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

        {item.images.length > 1 && (
          <div className="flex items-center justify-center gap-4 -mt-2">
            <button onClick={prevImage} className="w-8 h-8 rounded-full bg-bg-card flex items-center justify-center text-gray-300">
              <ChevronLeft size={16} />
            </button>
            <span className="text-xs text-gray-500">{imageIndex + 1} / {item.images.length}</span>
            <button onClick={nextImage} className="w-8 h-8 rounded-full bg-bg-card flex items-center justify-center text-gray-300">
              <ChevronRight size={16} />
            </button>
          </div>
        )}

        {/* Infos de base */}
        <div className="space-y-3">
          <InfoRow icon={User} label={creatorLabel} value={item.createur} />
          {item.type === 'jeu_video' && <InfoRow icon={User} label={t('developer_label')} value={item.developpeur} color="text-blue-400 bg-blue-500/20" />}
          <InfoRow icon={Calendar} label={t('filter_year')} value={item.annee} color="text-amber-400 bg-amber-500/20" />
          <InfoRow icon={Globe} label={t('origin_label')} value={item.origine} color="text-emerald-400 bg-emerald-500/20" />
          {(item.type === 'figurine' || item.type === 'dvd' || item.type === 'artbook') && (
            <InfoRow icon={Tag} label={themeLabel} value={item.theme} color="text-pink-400 bg-pink-500/20" />
          )}
        </div>

        {/* Figurine */}
        {item.type === 'figurine' && (
          <div className="space-y-3">
            <InfoRow icon={Layers} label={t('range_label')} value={item.gamme} color="text-indigo-400 bg-indigo-500/20" />
            <InfoRow icon={Ruler} label={t('scale_label')} value={item.echelle} color="text-cyan-400 bg-cyan-500/20" />
            <InfoRow icon={Package} label={t('materials_label')} value={item.materiaux} color="text-rose-400 bg-rose-500/20" />
            <InfoRow icon={Hash} label={t('serial_number_label')} value={item.numeroSerie} color="text-fuchsia-400 bg-fuchsia-500/20" />
            <InfoRow icon={ShieldCheck} label={t('accessories_label')} value={item.accessoires} color="text-lime-400 bg-lime-500/20" />
            <InfoRow icon={ShieldCheck} label={t('condition_label')} value={item.etat} color="text-lime-400 bg-lime-500/20" />
            <InfoRow icon={Package} label={t('box_label')} value={item.boite} color="text-orange-400 bg-orange-500/20" />
            {item.certificatAuthenticite && (
              <div className="flex items-center gap-2 bg-blue-500/15 text-blue-300 text-sm font-medium rounded-2xl p-4">
                <BadgeCheck size={16} />
                {t('authenticity_cert_label')}
              </div>
            )}
            {item.custom && (
              <div className="flex items-center gap-2 bg-amber-500/15 text-amber-300 text-sm font-medium rounded-2xl p-4">
                <Sparkles size={16} />
                {t('custom_figurine')}
              </div>
            )}
          </div>
        )}

        {/* DVD */}
        {item.type === 'dvd' && (
          <div className="space-y-3">
            <InfoRow icon={Package} label={t('format_label')} value={item.format} color="text-indigo-400 bg-indigo-500/20" />
            <InfoRow icon={MapPin} label={t('location_label')} value={item.emplacement} color="text-cyan-400 bg-cyan-500/20" />
            {item.genres && item.genres.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <Tag size={14} className="text-gray-500" />
                {item.genres.map((g) => (
                  <span key={g} className="text-xs font-medium px-3 py-1 rounded-full bg-primary/15 text-primary">{g}</span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* CD / Vinyle */}
        {item.type === 'cd' && (
          <div className="space-y-3">
            <InfoRow icon={Package} label={t('support_format_label')} value={item.formatSupport} color="text-indigo-400 bg-indigo-500/20" />
            <InfoRow icon={ShieldCheck} label={t('condition_label')} value={item.etat} color="text-lime-400 bg-lime-500/20" />
            {item.genres && item.genres.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <Tag size={14} className="text-gray-500" />
                {item.genres.map((g) => (
                  <span key={g} className="text-xs font-medium px-3 py-1 rounded-full bg-primary/15 text-primary">{g}</span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Jeu vidéo */}
        {item.type === 'jeu_video' && (
          <div className="space-y-3">
            <InfoRow icon={Gamepad2} label={t('platform_label')} value={item.plateforme} color="text-blue-400 bg-blue-500/20" />
            <InfoRow icon={Globe} label={t('region_label')} value={item.region} color="text-emerald-400 bg-emerald-500/20" />
            <InfoRow icon={Award} label={editionLabel} value={item.edition} color="text-indigo-400 bg-indigo-500/20" />
            <InfoRow icon={Package} label={t('completeness_label')} value={item.completude} color="text-orange-400 bg-orange-500/20" />
            <InfoRow icon={ShieldCheck} label={t('condition_label')} value={item.etat} color="text-lime-400 bg-lime-500/20" />
          </div>
        )}

        {/* Carte */}
        {item.type === 'carte' && (
          <div className="space-y-3">
            <InfoRow icon={Tag} label={editionLabel} value={item.edition} color="text-indigo-400 bg-indigo-500/20" />
            <InfoRow icon={Hash} label={t('collection_number_label')} value={item.numeroCollection} color="text-cyan-400 bg-cyan-500/20" />
            <InfoRow icon={Award} label={t('rarity_label')} value={item.rarete} color="text-yellow-400 bg-yellow-500/20" />
            <InfoRow icon={Palette} label={t('type_color_label')} value={item.typeCouleur} color="text-rose-400 bg-rose-500/20" />
            <InfoRow icon={Layers} label={t('variant_label')} value={item.variante} color="text-fuchsia-400 bg-fuchsia-500/20" />
            <InfoRow icon={ShieldCheck} label={t('condition_label')} value={item.etat} color="text-lime-400 bg-lime-500/20" />
            <InfoRow icon={ShoppingBag} label={t('ownership_status_label')} value={item.statutPossession} color="text-orange-400 bg-orange-500/20" />
          </div>
        )}

        {/* Artbook */}
        {item.type === 'artbook' && (
          <div className="space-y-3">
            <InfoRow icon={Book} label={t('publisher_label')} value={item.editeur} color="text-indigo-400 bg-indigo-500/20" />
            <InfoRow icon={Hash} label={t('isbn_label')} value={item.isbn} color="text-cyan-400 bg-cyan-500/20" />
            <InfoRow icon={Globe} label={t('language_label')} value={item.langue} color="text-emerald-400 bg-emerald-500/20" />
            <InfoRow icon={Award} label={editionLabel} value={item.edition} color="text-fuchsia-400 bg-fuchsia-500/20" />
            <InfoRow icon={Book} label={t('cover_type_label')} value={item.typeCouverture} color="text-rose-400 bg-rose-500/20" />
            <InfoRow icon={Ruler} label={t('orientation_label')} value={item.orientation} color="text-orange-400 bg-orange-500/20" />
            <InfoRow icon={Ruler} label={t('dimensions_label')} value={item.dimensions} color="text-cyan-400 bg-cyan-500/20" />
            <InfoRow icon={Palette} label={t('spine_color_label')} value={item.couleurTranche} color="text-rose-400 bg-rose-500/20" />
            <InfoRow icon={ShieldCheck} label={t('condition_label')} value={item.etat} color="text-lime-400 bg-lime-500/20" />
            {item.fourreau && (
              <div className="flex items-center gap-2 bg-blue-500/15 text-blue-300 text-sm font-medium rounded-2xl p-4">
                <Package size={16} />
                {t('slipcase_label')}
              </div>
            )}
          </div>
        )}

        {/* Artbook : toutes les illustrations du livre, seul le nom en dessous */}
        {item.type === 'artbook' && illustrations.length > 0 && (
          <div className="space-y-2">
            <span className="block text-xs text-gray-400 uppercase tracking-wide px-1">
              {t('illustrations_label')} ({illustrations.length})
            </span>
            <div className="columns-2 sm:columns-3 gap-2">
              {illustrations.map((il, i) => (
                <button
                  key={i}
                  onClick={() => setViewerStart(item.images.length + i)}
                  className="block w-full mb-2 break-inside-avoid text-left"
                >
                  <img src={il.image} alt={il.nom} loading="lazy" className="w-full h-auto block rounded-xl bg-bg-card" />
                  {il.nom && <p className="text-gray-300 text-[11px] mt-1 truncate">{il.nom}</p>}
                </button>
              ))}
            </div>
          </div>
        )}

        {item.aAcheter && (
          <div className="bg-purple-600/15 text-purple-300 text-sm font-medium rounded-2xl p-4 text-center">
            {t('filter_toBuy')}
          </div>
        )}

        {/* Informations financières */}
        {(item.prixAchat != null || currentValue != null || item.dateAchat || item.lieuAchat) && (
          <div className="space-y-3">
            <span className="block text-xs text-gray-400 uppercase tracking-wide px-1">{t('financial_section_title')}</span>
            <InfoRow icon={Coins} label={t('purchase_price_label')} value={item.prixAchat != null ? `${item.prixAchat} €` : undefined} color="text-emerald-400 bg-emerald-500/20" />
            <InfoRow icon={Coins} label={t('current_value_label')} value={currentValue != null ? `${currentValue} €` : undefined} color="text-emerald-400 bg-emerald-500/20" />
            <InfoRow icon={Calendar} label={t('purchase_date_label')} value={item.dateAchat} color="text-amber-400 bg-amber-500/20" />
            <InfoRow icon={MapPin} label={t('purchase_place_label')} value={item.lieuAchat} color="text-cyan-400 bg-cyan-500/20" />
          </div>
        )}

        {/* Vidéos */}
        {item.videos && item.videos.length > 0 && (
          <div className="space-y-2">
            <span className="block text-xs text-gray-400 uppercase tracking-wide">{t('videos_label')}</span>
            {item.videos.map((vid, i) => (
              <video key={i} src={vid} controls className="w-full rounded-2xl bg-bg-card" />
            ))}
          </div>
        )}

        {/* Description */}
        {item.description && (
          <div className="bg-bg-card rounded-2xl p-4">
            <span className="block text-xs text-gray-400 uppercase tracking-wide mb-2">{t('description_label')}</span>
            <p className="text-white text-sm whitespace-pre-wrap">{item.description}</p>
          </div>
        )}

        {/* Note */}
        <div className="bg-bg-card rounded-2xl p-4">
          <span className="block text-xs text-gray-400 uppercase tracking-wide mb-2">{t('note_label')}</span>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                size={22}
                onClick={() => handleNoteChange(star)}
                className={`cursor-pointer transition-colors ${
                  star <= item.note ? 'text-amber-400 fill-amber-400' : 'text-gray-600'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Mémo */}
        {item.memo && (
          <div className="bg-bg-card rounded-2xl p-4">
            <span className="block text-xs text-gray-400 uppercase tracking-wide mb-2">{t('memo_label')}</span>
            <p className="text-white text-sm whitespace-pre-wrap">{item.memo}</p>
          </div>
        )}

        {/* Actions */}
        <div className="space-y-2 pt-2">
          <button
            onClick={() => onEdit(item)}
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
          images={allImages}
          captions={allCaptions}
          startIndex={viewerStart}
          title={item.titre}
          onClose={() => setViewerStart(null)}
        />
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { portfolioRepository } from '../repositories/portfolioRepository';
import { PortfolioProfile } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { X, Camera, User, Trash2 } from 'lucide-react';
import { takePhoto } from '../utils/camera';
import { getAllPortfolioCategories } from '../utils/filmGenres';
import { CollapsibleMultiSelect } from './CollapsibleMultiSelect';

interface PortfolioProfileModalProps {
  existingProfile: PortfolioProfile | null;
  onClose: () => void;
  onSuccess: () => void;
  onDeleted?: () => void;
}

const inputClass =
  'w-full bg-bg-input text-white placeholder-gray-500 rounded-xl px-4 py-2.5 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50';
const labelClass = 'block text-xs text-gray-400 uppercase tracking-wide mb-1.5';

export const PortfolioProfileModal: React.FC<PortfolioProfileModalProps> = ({
  existingProfile,
  onClose,
  onSuccess,
  onDeleted,
}) => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const isEdit = !!existingProfile?.id;
  const [nom, setNom] = useState(existingProfile?.nom || '');
  const [titrePro, setTitrePro] = useState(existingProfile?.titrePro || '');
  const [bio, setBio] = useState(existingProfile?.bio || '');
  const [photo, setPhoto] = useState(existingProfile?.photo || '');
  const [categories, setCategories] = useState<string[]>(existingProfile?.categories || []);
  const allCategories = getAllPortfolioCategories();

  const toggleCategory = (cat: string) => {
    setCategories((c) => (c.includes(cat) ? c.filter((x) => x !== cat) : [...c, cat]));
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => setPhoto(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleTakePhoto = async () => {
    const dataUrl = await takePhoto();
    if (dataUrl) setPhoto(dataUrl);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    if (!nom.trim()) {
      alert(t('portfolio_name_required'));
      return;
    }

    if (isEdit && existingProfile?.id) {
      await portfolioRepository.updateProfile(existingProfile.id, {
        nom: nom.trim(),
        titrePro: titrePro.trim(),
        bio,
        photo,
        categories,
        updatedAt: new Date(),
      });
    } else {
      await portfolioRepository.addProfile({
        userId: user.id,
        nom: nom.trim(),
        titrePro: titrePro.trim(),
        bio,
        photo,
        categories,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }
    onSuccess();
    onClose();
  };

  const handleDelete = async () => {
    if (!existingProfile?.id) return;
    if (window.confirm(t('delete_portfolio_confirm'))) {
      await portfolioRepository.deleteProfile(existingProfile.id);
      onDeleted?.();
      onClose();
    }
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
        <h2 className="text-base font-bold text-white">{isEdit ? t('edit_profile') : t('new_portfolio')}</h2>
        <span className="w-9 h-9" />
      </div>

      <form onSubmit={handleSubmit} className="px-4 pb-8 space-y-5 md:max-w-2xl md:mx-auto">
        {/* Photo */}
        <div className="flex justify-center">
          <div className="relative w-28 h-28 rounded-full bg-bg-card overflow-hidden">
            {photo ? (
              <img src={photo} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <User size={36} className="text-gray-600" />
              </div>
            )}
            <input
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
            <button
              type="button"
              onClick={handleTakePhoto}
              title={t('take_photo')}
              aria-label={t('take_photo')}
              className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center shadow-md z-10"
            >
              <Camera size={16} />
            </button>
          </div>
        </div>

        <div className="bg-bg-card rounded-2xl p-4 space-y-3">
          <div>
            <label className={labelClass}>{t('your_name')}</label>
            <input type="text" value={nom} onChange={(e) => setNom(e.target.value)} className={inputClass} required />
          </div>
          <div>
            <label className={labelClass}>{t('professional_title')}</label>
            <input
              type="text"
              value={titrePro}
              onChange={(e) => setTitrePro(e.target.value)}
              placeholder={t('professional_title_placeholder')}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>{t('bio_label')}</label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={t('bio_placeholder')}
              className="w-full bg-bg-input text-white placeholder-gray-500 rounded-xl px-3 py-3 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
              rows={4}
            />
          </div>
        </div>

        {/* Disciplines créatives */}
        <CollapsibleMultiSelect
          label={t('portfolio_categories_multi')}
          options={allCategories}
          selected={categories}
          onToggle={toggleCategory}
          footer={<p className="text-xs text-gray-500">{t('manage_portfolio_categories_desc')} → {t('nav_settings')}</p>}
        />

        <div className="flex gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 bg-bg-card text-white rounded-xl font-medium border border-white/10"
          >
            {t('cancel')}
          </button>
          <button type="submit" className="flex-1 py-3 bg-primary text-white rounded-xl font-medium">
            {t('save_btn')}
          </button>
        </div>

        {isEdit && (
          <button
            type="button"
            onClick={handleDelete}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-red-500/10 text-red-400 rounded-xl font-medium"
          >
            <Trash2 size={18} />
            {t('delete_portfolio')}
          </button>
        )}
      </form>
    </div>
  );
};

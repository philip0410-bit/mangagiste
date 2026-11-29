import React, { useState } from 'react';
import { portfolioRepository } from '../repositories/portfolioRepository';
import { PortfolioWork } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { X, Plus, Camera, Trash2 } from 'lucide-react';
import { takePhoto } from '../utils/camera';
import { getAllPortfolioCategories } from '../utils/filmGenres';
import { CollapsibleMultiSelect } from './CollapsibleMultiSelect';

interface PortfolioWorkModalProps {
  portfolioId: number;
  existingWork?: PortfolioWork;
  onClose: () => void;
  onSuccess: () => void;
}

const inputClass =
  'w-full bg-bg-input text-white placeholder-gray-500 rounded-xl px-4 py-2.5 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50';
const textareaClass =
  'w-full bg-bg-input text-white placeholder-gray-500 rounded-xl px-3 py-3 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none';
const labelClass = 'block text-xs text-gray-400 uppercase tracking-wide mb-1.5';
const sectionTitleClass = 'text-sm font-bold text-white mb-1';
const MAX_PHOTOS = 8;

export const PortfolioWorkModal: React.FC<PortfolioWorkModalProps> = ({
  portfolioId,
  existingWork,
  onClose,
  onSuccess,
}) => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const isEdit = !!existingWork;

  const [titre, setTitre] = useState(existingWork?.titre || '');
  const [client, setClient] = useState(existingWork?.client || '');
  const [role, setRole] = useState(existingWork?.role || '');
  const [date, setDate] = useState(existingWork?.date || '');
  const [outils, setOutils] = useState(existingWork?.outils || '');
  const [brief, setBrief] = useState(existingWork?.brief || '');
  const [cible, setCible] = useState(existingWork?.cible || '');
  const [inspiration, setInspiration] = useState(existingWork?.inspiration || '');
  const [etapesCles, setEtapesCles] = useState(existingWork?.etapesCles || '');
  const [defis, setDefis] = useState(existingWork?.defis || '');
  const [images, setImages] = useState<string[]>(existingWork?.images || []);
  const [categories, setCategories] = useState<string[]>(existingWork?.categories || []);
  const allCategories = getAllPortfolioCategories();

  const toggleCategory = (cat: string) => {
    setCategories((c) => (c.includes(cat) ? c.filter((x) => x !== cat) : [...c, cat]));
  };

  const handleAddImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || images.length >= MAX_PHOTOS) return;
    const reader = new FileReader();
    reader.onloadend = () => setImages((imgs) => [...imgs, reader.result as string]);
    reader.readAsDataURL(file);
  };

  const handleAddPhotoCamera = async () => {
    if (images.length >= MAX_PHOTOS) return;
    const dataUrl = await takePhoto();
    if (dataUrl) setImages((imgs) => [...imgs, dataUrl]);
  };

  const removeImage = (index: number) => {
    setImages((imgs) => imgs.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    if (!titre.trim()) {
      alert(t('alert_need_title'));
      return;
    }

    const data = {
      userId: user.id,
      portfolioId,
      titre: titre.trim(),
      client: client.trim(),
      role: role.trim(),
      date: date.trim(),
      outils: outils.trim(),
      brief,
      cible,
      inspiration,
      etapesCles,
      defis,
      images,
      categories,
      updatedAt: new Date(),
    };

    try {
      if (isEdit && existingWork?.id) {
        await portfolioRepository.updateWork(existingWork.id, data);
      } else {
        await portfolioRepository.addWork({ ...data, createdAt: new Date() } as PortfolioWork);
      }
      onSuccess();
      onClose();
    } catch (error) {
      console.error('Erreur:', error);
      alert(t('alert_add_error'));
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
        <h2 className="text-base font-bold text-white">{isEdit ? t('edit_work_title') : t('new_work_title')}</h2>
        <span className="w-9 h-9" />
      </div>

      <form onSubmit={handleSubmit} className="px-4 pb-8 space-y-5 md:max-w-2xl md:mx-auto">
        {/* Images */}
        <div>
          <span className={labelClass}>
            {t('work_images_label')} ({images.length}/{MAX_PHOTOS})
          </span>
          <div className="grid grid-cols-3 gap-2">
            {images.map((img, index) => (
              <div key={index} className="relative aspect-square bg-bg-card rounded-xl overflow-hidden">
                <img src={img} alt="" className="w-full h-full object-contain" />
                <button
                  type="button"
                  onClick={() => removeImage(index)}
                  className="absolute top-1 right-1 w-6 h-6 rounded-full bg-red-500/90 text-white flex items-center justify-center"
                  aria-label={t('delete_btn')}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
            {images.length < MAX_PHOTOS && (
              <div className="relative aspect-square bg-bg-card rounded-xl border border-dashed border-white/15 flex flex-col items-center justify-center overflow-hidden">
                <div className="text-center px-1">
                  <Plus size={20} className="mx-auto text-gray-500 mb-1" />
                  <p className="text-gray-500 text-[11px]">{t('add_photo')}</p>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAddImage}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
                <button
                  type="button"
                  onClick={handleAddPhotoCamera}
                  title={t('take_photo')}
                  aria-label={t('take_photo')}
                  className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center shadow-md z-10"
                >
                  <Camera size={14} />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Fiche technique */}
        <div className="bg-bg-card rounded-2xl p-4 space-y-3">
          <div>
            <label className={labelClass}>{t('work_title_label')}</label>
            <input type="text" value={titre} onChange={(e) => setTitre(e.target.value)} className={inputClass} required />
          </div>
          <div>
            <label className={labelClass}>{t('client_context_label')}</label>
            <input
              type="text"
              value={client}
              onChange={(e) => setClient(e.target.value)}
              placeholder={t('client_context_placeholder')}
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>{t('role_label')}</label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder={t('role_placeholder')}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{t('realization_date_label')}</label>
              <input type="text" value={date} onChange={(e) => setDate(e.target.value)} placeholder="2024" className={inputClass} />
            </div>
          </div>
          <div>
            <label className={labelClass}>{t('tools_label')}</label>
            <input
              type="text"
              value={outils}
              onChange={(e) => setOutils(e.target.value)}
              placeholder={t('tools_placeholder')}
              className={inputClass}
            />
          </div>
        </div>

        {/* Disciplines concernées */}
        <CollapsibleMultiSelect
          label={t('work_categories_label')}
          options={allCategories}
          selected={categories}
          onToggle={toggleCategory}
        />

        {/* Histoire du projet */}
        <div className="bg-bg-card rounded-2xl p-4 space-y-3">
          <p className={sectionTitleClass}>{t('section_story')}</p>
          <div>
            <label className={labelClass}>{t('brief_label')}</label>
            <textarea value={brief} onChange={(e) => setBrief(e.target.value)} placeholder={t('brief_placeholder')} className={textareaClass} rows={2} />
          </div>
          <div>
            <label className={labelClass}>{t('target_label')}</label>
            <textarea value={cible} onChange={(e) => setCible(e.target.value)} placeholder={t('target_placeholder')} className={textareaClass} rows={2} />
          </div>
          <div>
            <label className={labelClass}>{t('inspiration_label')}</label>
            <textarea
              value={inspiration}
              onChange={(e) => setInspiration(e.target.value)}
              placeholder={t('inspiration_placeholder')}
              className={textareaClass}
              rows={3}
            />
          </div>
        </div>

        {/* Processus de création */}
        <div className="bg-bg-card rounded-2xl p-4 space-y-3">
          <p className={sectionTitleClass}>{t('section_process')}</p>
          <div>
            <label className={labelClass}>{t('key_steps_label')}</label>
            <textarea
              value={etapesCles}
              onChange={(e) => setEtapesCles(e.target.value)}
              placeholder={t('key_steps_placeholder')}
              className={textareaClass}
              rows={3}
            />
          </div>
          <div>
            <label className={labelClass}>{t('challenges_label')}</label>
            <textarea
              value={defis}
              onChange={(e) => setDefis(e.target.value)}
              placeholder={t('challenges_placeholder')}
              className={textareaClass}
              rows={3}
            />
          </div>
        </div>

        {/* Actions */}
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
      </form>
    </div>
  );
};

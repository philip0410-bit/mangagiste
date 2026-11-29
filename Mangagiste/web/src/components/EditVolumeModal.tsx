import React, { useState } from 'react';
import { mangaRepository } from '../repositories/mangaRepository';
import { Manga, MangaVolume } from '../types';
import { X, Upload, Camera, Check } from 'lucide-react';
import { takePhoto } from '../utils/camera';
import { useLanguage } from '../contexts/LanguageContext';

interface EditVolumeModalProps {
  manga: Manga;
  volume: MangaVolume;
  onClose: () => void;
  onSuccess: () => void;
}

const inputClass =
  'w-full bg-bg-input text-white placeholder-gray-500 rounded-xl px-4 py-2.5 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50';
const labelClass = 'block text-xs text-gray-400 uppercase tracking-wide mb-1.5';

export const EditVolumeModal: React.FC<EditVolumeModalProps> = ({
  manga,
  volume,
  onClose,
  onSuccess,
}) => {
  const { t, tv } = useLanguage();
  const [annee, setAnnee] = useState(volume.annee);
  const [auteur, setAuteur] = useState(volume.auteur);
  const [dessinateur, setDessinateur] = useState(volume.dessinateur || volume.auteur);
  const [coverImages, setCoverImages] = useState<string[]>([
    volume.coverImages[0] || '',
    volume.coverImages[1] || '',
    volume.coverImages[2] || '',
  ]);
  const [selectedVersions, setSelectedVersions] = useState<string[]>(volume.versions || manga.versions);

  const handleVersionToggle = (version: string) => {
    setSelectedVersions(
      selectedVersions.includes(version)
        ? selectedVersions.filter((v) => v !== version)
        : [...selectedVersions, version]
    );
  };

  const handleImageUpload = (index: number) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const newImages = [...coverImages];
        newImages[index] = reader.result as string;
        setCoverImages(newImages);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleTakePhoto = (index: number) => async () => {
    const dataUrl = await takePhoto();
    if (dataUrl) {
      const newImages = [...coverImages];
      newImages[index] = dataUrl;
      setCoverImages(newImages);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (selectedVersions.length === 0) {
      alert(t('alert_need_version'));
      return;
    }

    const updatedVolume: MangaVolume = {
      ...volume,
      annee,
      auteur,
      dessinateur,
      coverImages: coverImages.filter((img) => img),
      versions: selectedVersions,
    };

    const updatedVolumes = manga.volumes.map((v) =>
      v.numero === volume.numero ? updatedVolume : v
    );

    try {
      await mangaRepository.update(manga.id!, {
        volumes: updatedVolumes,
        updatedAt: new Date(),
      });
      onSuccess();
    } catch (error) {
      console.error('Erreur lors de la modification du volume:', error);
      alert(t('alert_edit_volume_error') + (error && (error as any).message ? '\n\n' + (error as any).message : ''));
    }
  };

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
        <h2 className="text-base font-bold text-white">{t('edit_volume_title', { n: volume.numero })}</h2>
        <span className="w-9 h-9" />
      </div>

      <form onSubmit={handleSubmit} className="px-4 pb-8 space-y-5 md:max-w-2xl md:mx-auto">
        {/* Couvertures */}
        <div>
          <span className={labelClass}>{t('covers_upto3')}</span>
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="relative aspect-[3/4] bg-bg-card rounded-xl border border-dashed border-white/15 flex flex-col items-center justify-center overflow-hidden"
              >
                {coverImages[index] ? (
                  <img
                    src={coverImages[index]}
                    alt={`${t('add_label')} ${index + 1}`}
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="text-center px-1">
                    <Upload size={20} className="mx-auto text-gray-500 mb-1" />
                    <p className="text-gray-500 text-[11px]">{t('add_label')}</p>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload(index)}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
                <button
                  type="button"
                  onClick={handleTakePhoto(index)}
                  title={t('take_photo')}
                  aria-label={t('take_photo')}
                  className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center shadow-md z-10"
                >
                  <Camera size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Infos du volume (pré-remplies) */}
        <div className="bg-bg-card rounded-2xl p-4 space-y-3">
          <div>
            <label className={labelClass}>{t('volume_number')}</label>
            <input type="number" value={volume.numero} readOnly className={`${inputClass} opacity-60`} />
          </div>
          <div>
            <label className={labelClass}>{t('year_label')}</label>
            <input
              type="number"
              value={annee}
              onChange={(e) => setAnnee(parseInt(e.target.value))}
              className={inputClass}
              min="1900"
              max={new Date().getFullYear()}
              required
            />
          </div>
          <div>
            <label className={labelClass}>{t('author_label')}</label>
            <input
              type="text"
              value={auteur}
              onChange={(e) => setAuteur(e.target.value)}
              className={inputClass}
              required
            />
          </div>
          <div>
            <label className={labelClass}>{t('artist_label')}</label>
            <input
              type="text"
              value={dessinateur}
              onChange={(e) => setDessinateur(e.target.value)}
              className={inputClass}
              required
            />
          </div>
        </div>

        {/* Versions */}
        <div className="bg-bg-card rounded-2xl p-4">
          <span className={labelClass}>{t('versions_label')}</span>
          <div className="flex flex-wrap gap-2 mt-1">
            {['Français', 'Coréen', 'Japonais', 'Anglais'].map((version) => {
              const active = selectedVersions.includes(version);
              return (
                <button
                  type="button"
                  key={version}
                  onClick={() => handleVersionToggle(version)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                    active ? 'bg-primary text-white' : 'bg-white/5 text-gray-300'
                  }`}
                >
                  {active && <Check size={14} />}
                  {tv(version)}
                </button>
              );
            })}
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
          <button
            type="submit"
            className="flex-1 py-3 bg-primary text-white rounded-xl font-medium"
          >
            {t('save_btn')}
          </button>
        </div>
      </form>
    </div>
  );
};

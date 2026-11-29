import React, { useState } from 'react';
import { mangaRepository } from '../repositories/mangaRepository';
import { Manga, MangaVolume } from '../types';
import { X, Upload, Star, Check, Camera } from 'lucide-react';
import { takePhoto } from '../utils/camera';
import { useLanguage } from '../contexts/LanguageContext';
import { AladinSearch } from './AladinSearch';
import { AladinBook, fetchAladinImageAsDataUrl } from '../services/aladinApi';

interface AddVolumeModalProps {
  manga: Manga;
  initialNumero?: number;
  onClose: () => void;
  onSuccess: () => void;
}

const inputClass =
  'w-full bg-bg-input text-white placeholder-gray-500 rounded-xl px-4 py-2.5 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50';
const labelClass = 'block text-xs text-gray-400 uppercase tracking-wide mb-1.5';

export const AddVolumeModal: React.FC<AddVolumeModalProps> = ({
  manga,
  initialNumero,
  onClose,
  onSuccess,
}) => {
  const { t, tv } = useLanguage();
  const [numero, setNumero] = useState(initialNumero ?? manga.volumes.length + 1);
  const [annee, setAnnee] = useState(manga.anneeDebut);
  const [auteur, setAuteur] = useState(manga.auteur);
  const [dessinateur, setDessinateur] = useState(manga.dessinateur || manga.auteur);
  const [note, setNote] = useState(manga.note);
  const [coverImages, setCoverImages] = useState<string[]>(['', '', '']);
  const [selectedVersions, setSelectedVersions] = useState<string[]>(manga.versions);

  // Titre coréen (ou à défaut un autre titre) + numéro du tome, pour la recherche Aladin
  const aladinTitle = manga.titres.korean || manga.titres.french || manga.titres.japanese || '';

  // Tome choisi dans Aladin : année de sortie et couverture
  const applyAladinResult = async (book: AladinBook) => {
    if (book.year) setAnnee(book.year);
    if (!book.coverUrl) return;
    const remote = book.coverUrl;
    setCoverImages((prev) => [remote, prev[1], prev[2]]);
    const embedded = await fetchAladinImageAsDataUrl(remote);
    setCoverImages((prev) => (prev[0] === remote ? [embedded, prev[1], prev[2]] : prev));
  };

  const handleVersionToggle = (version: string) => {
    if (selectedVersions.includes(version)) {
      setSelectedVersions(selectedVersions.filter(v => v !== version));
    } else {
      setSelectedVersions([...selectedVersions, version]);
    }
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

    const volumeExists = manga.volumes.some((v) => v.numero === numero);
    if (volumeExists) {
      alert(t('alert_volume_exists'));
      return;
    }

    const newVolume: MangaVolume = {
      numero,
      coverImages: coverImages.filter(img => img),
      annee,
      auteur,
      dessinateur,
      versions: selectedVersions,
    };

    const updatedVolumes = [...manga.volumes, newVolume].sort((a, b) => a.numero - b.numero);

    const totalVolumes = manga.volumesTotal === 'en_cours' ? Infinity : manga.volumesTotal;
    const allVolumeNumbers = updatedVolumes.map((v) => v.numero);
    const missingVolumes: number[] = [];

    if (manga.volumesTotal !== 'en_cours') {
      for (let i = 1; i <= totalVolumes; i++) {
        if (!allVolumeNumbers.includes(i)) {
          missingVolumes.push(i);
        }
      }
    }

    const isComplete = manga.volumesTotal !== 'en_cours' &&
                       updatedVolumes.length === totalVolumes &&
                       missingVolumes.length === 0;

    try {
      await mangaRepository.update(manga.id!, {
        volumes: updatedVolumes,
        volumesManquants: missingVolumes,
        complet: isComplete,
        note: note,
        updatedAt: new Date(),
      });
      onSuccess();
      onClose();
    } catch (error) {
      console.error('Erreur lors de l\'ajout du volume:', error);
      alert(t('alert_add_volume_error') + (error && (error as any).message ? '\n\n' + (error as any).message : ''));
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
        <h2 className="text-base font-bold text-white">{t('new_volume_title')}</h2>
        <span className="w-9 h-9" />
      </div>

      <form onSubmit={handleSubmit} className="px-4 pb-8 space-y-5 md:max-w-2xl md:mx-auto">
        {/* Recherche coréenne (Aladin) */}
        <AladinSearch
          initialQuery={aladinTitle ? `${aladinTitle} ${numero}` : ''}
          preferVolume={numero}
          autoSearch={!!aladinTitle}
          onSelect={applyAladinResult}
        />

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
                  className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center shadow-md"
                >
                  <Camera size={14} />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Infos du volume */}
        <div className="bg-bg-card rounded-2xl p-4 space-y-3">
          <div>
            <label className={labelClass}>{t('volume_number')}</label>
            <input
              type="number"
              value={numero}
              onChange={(e) => setNumero(parseInt(e.target.value))}
              className={inputClass}
              min="1"
              max={manga.volumesTotal === 'en_cours' ? undefined : manga.volumesTotal}
              required
            />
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

        {/* Note */}
        <div className="bg-bg-card rounded-2xl p-4">
          <span className={labelClass}>{t('note_label')}</span>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                size={26}
                onClick={() => setNote(star)}
                className={`cursor-pointer transition-colors ${
                  star <= note ? 'text-amber-400 fill-amber-400' : 'text-gray-600'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 bg-bg-card text-white rounded-xl font-medium border border-white/10"
          >
            {t('close_btn')}
          </button>
          <button
            type="submit"
            className="flex-1 py-3 bg-primary text-white rounded-xl font-medium"
          >
            {t('add_btn')}
          </button>
        </div>
      </form>
    </div>
  );
};

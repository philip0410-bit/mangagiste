import React, { useState, useEffect } from 'react';
import { mangaRepository } from '../repositories/mangaRepository';
import { Manga, MangaTitle, MANGA_CATEGORIES } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { X, Upload, Star, Check, Camera, SearchCheck, Loader2 } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { takePhoto } from '../utils/camera';
import { AutocompleteInput } from './AutocompleteInput';
import { CollapsibleMultiSelect } from './CollapsibleMultiSelect';
import { MangaSearchResult, searchMangaOnline } from '../services/mangaApi';
import { AladinSearch } from './AladinSearch';
import { AladinBook, fetchAladinImageAsDataUrl } from '../services/aladinApi';

interface NewMangaModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

const inputClass =
  'w-full bg-bg-input text-white placeholder-gray-500 rounded-xl px-4 py-2.5 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50';
const labelClass = 'block text-xs text-gray-400 uppercase tracking-wide mb-1.5';

export const NewMangaModal: React.FC<NewMangaModalProps> = ({
  onClose,
  onSuccess,
}) => {
  const { user } = useAuth();
  const { t, tv } = useLanguage();
  const [auteurs, setAuteurs] = useState<string[]>([]);
  const [dessinateurs, setDessinateurs] = useState<string[]>([]);
  const [onlineQuery, setOnlineQuery] = useState('');
  const [onlineResults, setOnlineResults] = useState<MangaSearchResult[]>([]);
  const [isSearchingOnline, setIsSearchingOnline] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [onlineSearched, setOnlineSearched] = useState(false);
  const [formData, setFormData] = useState({
    titreFrench: '',
    titreKorean: '',
    titreJapanese: '',
    titreAffiche: 'french' as 'french' | 'korean' | 'japanese',
    auteur: '',
    dessinateur: '',
    anneeDebut: new Date().getFullYear(),
    anneeVolume: new Date().getFullYear(),
    origine: '',
    versions: [] as string[],
    categories: [] as string[],
    volumesTotal: 1,
    enCours: false,
    aAcheter: false,
    note: 3,
    numerosJusquA: 1,
    coverImages: ['', '', ''] as string[],
  });

  useEffect(() => {
    const loadAuteurs = async () => {
      if (!user?.id) return;
      const mangas = await mangaRepository.getAllForUser(user.id);
      const uniqueAuteurs = [...new Set(mangas.map(m => m.auteur))];
      const uniqueDessinateurs = [...new Set(mangas.map(m => m.dessinateur).filter(Boolean))];
      setAuteurs(uniqueAuteurs);
      setDessinateurs(uniqueDessinateurs);
    };
    loadAuteurs();
  }, [user]);

  const handleAuteurChange = (value: string) => {
    setFormData({ ...formData, auteur: value });
  };

  const handleDessinateurChange = (value: string) => {
    setFormData({ ...formData, dessinateur: value });
  };

  const handleImageUpload = (index: number) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const newImages = [...formData.coverImages];
        newImages[index] = reader.result as string;
        setFormData({ ...formData, coverImages: newImages });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleTakePhoto = (index: number) => async () => {
    const dataUrl = await takePhoto();
    if (dataUrl) {
      const newImages = [...formData.coverImages];
      newImages[index] = dataUrl;
      setFormData({ ...formData, coverImages: newImages });
    }
  };

  const toggleVersion = (version: string) => {
    const versions = formData.versions.includes(version)
      ? formData.versions.filter(v => v !== version)
      : [...formData.versions, version];
    setFormData({ ...formData, versions });
  };

  const toggleCategorie = (categorie: string) => {
    const categories = formData.categories.includes(categorie)
      ? formData.categories.filter(c => c !== categorie)
      : [...formData.categories, categorie];
    setFormData({ ...formData, categories });
  };

  // Recherche automatique en ligne, avec un léger délai pour éviter
  // de lancer une requête à chaque frappe
  useEffect(() => {
    if (onlineQuery.trim().length < 2) {
      setOnlineResults([]);
      setOnlineError(null);
      setOnlineSearched(false);
      return;
    }
    setIsSearchingOnline(true);
    const timeout = setTimeout(() => {
      runOnlineSearch();
    }, 500);
    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onlineQuery]);

  const runOnlineSearch = async () => {
    setIsSearchingOnline(true);
    setOnlineError(null);
    const outcome = await searchMangaOnline(onlineQuery);
    setOnlineResults(outcome.results);
    setOnlineSearched(true);
    if (outcome.status === 'error') {
      setOnlineError(outcome.errorMessage || t('online_search_error'));
    }
    setIsSearchingOnline(false);
  };

  // Convertit une image distante (ex: couverture MyAnimeList) en fichier
  // intégré à l'app (base64), pour qu'elle reste visible hors-ligne — comme
  // une photo prise ou importée manuellement.
  const embedRemoteImage = async (url: string): Promise<string> => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch {
      // Si le téléchargement échoue (hors-ligne, restriction réseau...),
      // on garde le lien distant plutôt que de perdre l'image.
      return url;
    }
  };

  const applyOnlineResult = async (result: MangaSearchResult) => {
    setFormData((prev) => ({
      ...prev,
      titreFrench: result.title || prev.titreFrench,
      titreJapanese: result.titleJapanese || prev.titreJapanese,
      auteur: result.author || prev.auteur,
      anneeDebut: result.year || prev.anneeDebut,
      anneeVolume: result.year || prev.anneeVolume,
      // Affiche d'abord le lien distant immédiatement (retour visuel rapide)...
      coverImages: result.coverUrl
        ? [result.coverUrl, prev.coverImages[1], prev.coverImages[2]]
        : prev.coverImages,
    }));
    setOnlineResults([]);
    setOnlineQuery('');
    setOnlineSearched(false);
    setOnlineError(null);

    // ...puis on la remplace en arrière-plan par une version intégrée à l'app.
    if (result.coverUrl) {
      const embedded = await embedRemoteImage(result.coverUrl);
      setFormData((prev) =>
        prev.coverImages[0] === result.coverUrl
          ? { ...prev, coverImages: [embedded, prev.coverImages[1], prev.coverImages[2]] }
          : prev
      );
    }
  };


  // Résultat de la recherche coréenne (Aladin) : titre coréen, auteur, année,
  // couverture du tome choisi, et la langue "Coréen" cochée.
  const applyAladinResult = async (book: AladinBook) => {
    setFormData((prev) => ({
      ...prev,
      titreKorean: book.seriesTitle || prev.titreKorean,
      titreAffiche: prev.titreFrench || prev.titreJapanese ? prev.titreAffiche : 'korean',
      auteur: book.author || prev.auteur,
      dessinateur: book.illustrator || book.author || prev.dessinateur,
      anneeVolume: book.year || prev.anneeVolume,
      anneeDebut: book.volumeNumber && book.volumeNumber > 1 ? prev.anneeDebut : book.year || prev.anneeDebut,
      versions: prev.versions.includes('Coréen') ? prev.versions : [...prev.versions, 'Coréen'],
      coverImages: book.coverUrl ? [book.coverUrl, prev.coverImages[1], prev.coverImages[2]] : prev.coverImages,
    }));
    if (book.coverUrl) {
      const embedded = await fetchAladinImageAsDataUrl(book.coverUrl);
      setFormData((prev) =>
        prev.coverImages[0] === book.coverUrl
          ? { ...prev, coverImages: [embedded, prev.coverImages[1], prev.coverImages[2]] }
          : prev
      );
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!user?.id) {
      alert(t('alert_login_required'));
      return;
    }

    if (!formData.titreFrench && !formData.titreKorean && !formData.titreJapanese) {
      alert(t('alert_need_title'));
      return;
    }

    if (formData.versions.length === 0) {
      alert(t('alert_need_version'));
      return;
    }

    const titres: MangaTitle = {
      french: formData.titreFrench || undefined,
      korean: formData.titreKorean || undefined,
      japanese: formData.titreJapanese || undefined,
    };

    const volumes = [];
    for (let i = 1; i <= formData.numerosJusquA; i++) {
      volumes.push({
        numero: i,
        coverImages: i === 1 ? formData.coverImages.filter(img => img) : [],
        annee: i === 1 ? formData.anneeVolume : formData.anneeDebut,
        auteur: formData.auteur,
        dessinateur: formData.dessinateur,
        versions: formData.versions,
      });
    }

    const volumesTotalValue = formData.enCours ? 'en_cours' : formData.volumesTotal;
    const missingAtCreation: number[] =
      volumesTotalValue === 'en_cours'
        ? []
        : Array.from(
            { length: Math.max(0, volumesTotalValue - formData.numerosJusquA) },
            (_, i) => formData.numerosJusquA + 1 + i
          );

    const newManga: Manga = {
      userId: user.id,
      titres,
      titreAffiche: formData.titreAffiche,
      auteur: formData.auteur,
      dessinateur: formData.dessinateur,
      anneeDebut: formData.anneeDebut,
      origine: formData.origine,
      versions: formData.versions,
      categories: formData.categories,
      volumes,
      volumesTotal: volumesTotalValue,
      volumesManquants: missingAtCreation,
      note: formData.note,
      memo: '',
      memoPublic: false,
      complet: !formData.enCours && formData.numerosJusquA === formData.volumesTotal,
      aAcheter: formData.aAcheter,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    try {
      await mangaRepository.add(newManga);
      onSuccess();
      onClose();
    } catch (error) {
      console.error('Erreur lors de l\'ajout:', error);
      alert(t('alert_add_error'));
    }
  };

  const renderStars = (note: number, onChange: (note: number) => void) => (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          size={26}
          onClick={() => onChange(star)}
          className={`cursor-pointer transition-colors ${
            star <= note ? 'text-amber-400 fill-amber-400' : 'text-gray-600'
          }`}
        />
      ))}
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
        <h2 className="text-base font-bold text-white">{t('new_manga_title')}</h2>
        <span className="w-9 h-9" />
      </div>

      <form onSubmit={handleSubmit} className="px-4 pb-8 space-y-5 md:max-w-2xl md:mx-auto">
        {/* Recherche automatique en ligne */}
        <div className="bg-bg-card rounded-2xl p-4">
          <span className={labelClass}>{t('online_search_label')}</span>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <SearchCheck size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                type="text"
                value={onlineQuery}
                onChange={(e) => setOnlineQuery(e.target.value)}
                placeholder={t('online_search_placeholder')}
                className={`${inputClass} pl-9`}
              />
              {isSearchingOnline && (
                <Loader2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 animate-spin" />
              )}
            </div>
            <button
              type="button"
              onClick={runOnlineSearch}
              disabled={onlineQuery.trim().length < 2 || isSearchingOnline}
              className="px-4 py-2 bg-primary text-white rounded-xl text-sm font-medium disabled:opacity-40 shrink-0"
            >
              {t('search_btn')}
            </button>
          </div>
          {onlineError && (
            <p className="text-xs text-red-400 mt-3">{onlineError}</p>
          )}
          {!onlineError && onlineSearched && !isSearchingOnline && onlineResults.length === 0 && (
            <p className="text-xs text-gray-500 mt-3">{t('online_search_no_results')}</p>
          )}
          {onlineResults.length > 0 && (
            <div className="mt-3 space-y-2 max-h-64 overflow-y-auto">
              {onlineResults.map((result, i) => (
                <button
                  type="button"
                  key={i}
                  onClick={() => applyOnlineResult(result)}
                  className="w-full flex items-center gap-3 bg-bg-input rounded-xl p-2 text-left hover:bg-white/10 transition-colors"
                >
                  <div className="w-10 h-14 rounded bg-white/5 overflow-hidden shrink-0 flex items-center justify-center">
                    {result.coverUrl ? (
                      <img src={result.coverUrl} alt={result.title} className="w-full h-full object-cover" />
                    ) : (
                      <Upload size={14} className="text-gray-600" />
                    )}
                  </div>
                  <span className="min-w-0">
                    <span className="block text-white text-sm font-medium truncate">{result.title}</span>
                    <span className="block text-gray-400 text-xs truncate">
                      {result.author}{result.year ? ` · ${result.year}` : ''}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}
          <p className="text-xs text-gray-500 mt-2">{t('online_search_hint')}</p>
        </div>

        {/* Recherche coréenne (Aladin) */}
        <AladinSearch onSelect={applyAladinResult} />

        {/* Couvertures du volume 1 */}
        <div>
          <span className={labelClass}>{t('cover_volume1')}</span>
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="relative aspect-[3/4] bg-bg-card rounded-xl border border-dashed border-white/15 flex flex-col items-center justify-center overflow-hidden"
              >
                {formData.coverImages[index] ? (
                  <img
                    src={formData.coverImages[index]}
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

        {/* Titres */}
        <div className="bg-bg-card rounded-2xl p-4 space-y-3">
          <div>
            <label className={labelClass}>{t('title_french')}</label>
            <input
              type="text"
              value={formData.titreFrench}
              onChange={(e) => setFormData({ ...formData, titreFrench: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>{t('title_korean')}</label>
            <input
              type="text"
              value={formData.titreKorean}
              onChange={(e) => setFormData({ ...formData, titreKorean: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>{t('title_japanese')}</label>
            <input
              type="text"
              value={formData.titreJapanese}
              onChange={(e) => setFormData({ ...formData, titreJapanese: e.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>{t('title_display')}</label>
            <select
              value={formData.titreAffiche}
              onChange={(e) => setFormData({ ...formData, titreAffiche: e.target.value as any })}
              className={inputClass}
            >
              <option value="french">{t('title_french').replace(' français', '')}</option>
              <option value="korean">{t('title_korean').replace(' coréen', '')}</option>
              <option value="japanese">{t('title_japanese').replace(' japonais', '')}</option>
            </select>
          </div>
        </div>

        {/* Auteur / Dessinateur */}
        <div className="bg-bg-card rounded-2xl p-4 space-y-3">
          <div>
            <label className={labelClass}>{t('author_label')}</label>
            <AutocompleteInput
              value={formData.auteur}
              onChange={(v) => handleAuteurChange(v)}
              suggestions={auteurs}
              className={inputClass}
              required
            />
          </div>
          <div>
            <label className={labelClass}>{t('artist_label')}</label>
            <AutocompleteInput
              value={formData.dessinateur}
              onChange={(v) => handleDessinateurChange(v)}
              suggestions={dessinateurs}
              className={inputClass}
              required
            />
          </div>
        </div>

        {/* Versions */}
        <div className="bg-bg-card rounded-2xl p-4">
          <span className={labelClass}>{t('versions_multi')}</span>
          <div className="flex flex-wrap gap-2 mt-1">
            {['Français', 'Coréen', 'Japonais', 'Anglais'].map((version) => {
              const active = formData.versions.includes(version);
              return (
                <button
                  type="button"
                  key={version}
                  onClick={() => toggleVersion(version)}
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

        {/* Catégories */}
        <CollapsibleMultiSelect
          label={t('categories_multi')}
          options={[...MANGA_CATEGORIES]}
          selected={formData.categories}
          onToggle={toggleCategorie}
          getLabel={tv}
        />

        {/* Volumes possédés */}
        <div className="bg-bg-card rounded-2xl p-4">
          <label className={labelClass}>{t('owned_volumes')}</label>
          <input
            type="number"
            value={formData.numerosJusquA}
            onChange={(e) => setFormData({ ...formData, numerosJusquA: Math.max(0, parseInt(e.target.value) || 0) })}
            className={inputClass}
            min="0"
            required
          />
          <p className="text-xs text-gray-500 mt-2">
            {t('owned_volumes_hint')}
          </p>
        </div>

        {/* Origine / Années */}
        <div className="bg-bg-card rounded-2xl p-4 space-y-3">
          <div>
            <label className={labelClass}>{t('filter_origin').replace(':','')}</label>
            <select
              value={formData.origine}
              onChange={(e) => setFormData({ ...formData, origine: e.target.value })}
              className={inputClass}
              required
            >
              <option value="">{t('filter_select')}</option>
              <option value="Japon">{tv('Japon')}</option>
              <option value="Corée du Sud">{tv('Corée du Sud')}</option>
              <option value="Chine">{tv('Chine')}</option>
              <option value="France">{tv('France')}</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>{t('year_start_series')}</label>
              <input
                type="number"
                value={formData.anneeDebut}
                onChange={(e) => setFormData({ ...formData, anneeDebut: parseInt(e.target.value) })}
                className={inputClass}
                min="1900"
                max={new Date().getFullYear()}
                required
              />
            </div>
            <div>
              <label className={labelClass}>{t('year_volume1')}</label>
              <input
                type="number"
                value={formData.anneeVolume}
                onChange={(e) => setFormData({ ...formData, anneeVolume: parseInt(e.target.value) })}
                className={inputClass}
                min="1900"
                max={new Date().getFullYear()}
                required
              />
            </div>
          </div>
        </div>

        {/* Volumes total */}
        <div className="bg-bg-card rounded-2xl p-4 space-y-3">
          <span className={labelClass}>{t('total_volumes_label')}</span>
          <label className="flex items-center gap-2 text-sm text-gray-300">
            <input
              type="checkbox"
              checked={formData.enCours}
              onChange={(e) => setFormData({ ...formData, enCours: e.target.checked })}
              className="rounded text-primary focus:ring-primary"
            />
            {t('ongoing_unknown')}
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-300">
            <input
              type="checkbox"
              checked={formData.aAcheter}
              onChange={(e) => setFormData({ ...formData, aAcheter: e.target.checked })}
              className="rounded text-accent-green focus:ring-accent-green"
            />
            {t('to_buy_field')}
          </label>
          {!formData.enCours && (
            <input
              type="number"
              value={formData.volumesTotal}
              onChange={(e) => setFormData({ ...formData, volumesTotal: parseInt(e.target.value) })}
              className={inputClass}
              min="1"
              required
            />
          )}
        </div>

        {/* Note */}
        <div className="bg-bg-card rounded-2xl p-4">
          <span className={labelClass}>{t('note_label')}</span>
          {renderStars(formData.note, (note) => setFormData({ ...formData, note }))}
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

import React, { useState } from 'react';
import { collectibleRepository } from '../repositories/collectibleRepository';
import { Collectible, CollectibleType, ArtbookIllustration } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { X, Star, Camera, Plus, Video, Trash2 } from 'lucide-react';
import { takePhoto } from '../utils/camera';
import { compressImage, readFileAsDataUrl } from '../utils/thumbs';
import { getAllFilmGenres, getAllMusicGenres } from '../utils/filmGenres';
import { AutocompleteInput } from './AutocompleteInput';
import { CollapsibleMultiSelect } from './CollapsibleMultiSelect';
import {
  PLATEFORMES_JEUX,
  RARETES_CARTES,
  VARIANTES_CARTES,
  ETATS_CARTES,
  ETATS_VINYLE,
  STATUTS_POSSESSION_CARTES,
  GAMMES_FIGURINES,
  ECHELLES_FIGURINES,
  MATERIAUX_FIGURINES,
  ETATS_BOITE,
  FORMATS_DVD,
  FORMATS_CD,
  REGIONS_JEUX,
  COMPLETUDE_JEUX,
  TYPES_EDITION_JEUX,
  TYPES_COUVERTURE,
  ORIENTATIONS_ARTBOOK,
  LANGUES_ARTBOOK,
  EDITIONS_ARTBOOK,
} from '../types';

interface CollectibleModalProps {
  type: CollectibleType;
  existingItem?: Collectible;
  onClose: () => void;
  onSuccess: () => void;
}

const inputClass =
  'w-full bg-bg-input text-white placeholder-gray-500 rounded-xl px-4 py-2.5 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50';
const labelClass = 'block text-xs text-gray-400 uppercase tracking-wide mb-1.5';
const MAX_PHOTOS = 6;
const MAX_VIDEOS = 2;

export const CollectibleModal: React.FC<CollectibleModalProps> = ({
  type,
  existingItem,
  onClose,
  onSuccess,
}) => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const isEdit = !!existingItem;

  const [titre, setTitre] = useState(existingItem?.titre || '');
  const [createur, setCreateur] = useState(existingItem?.createur || '');
  const [annee, setAnnee] = useState(existingItem?.annee || new Date().getFullYear());
  const [origine, setOrigine] = useState(existingItem?.origine || '');
  const [note, setNote] = useState(existingItem?.note ?? 3);
  const [memo, setMemo] = useState(existingItem?.memo || '');
  const [description, setDescription] = useState(existingItem?.description || '');
  const [aAcheter, setAAcheter] = useState(existingItem?.aAcheter || false);
  const [images, setImages] = useState<string[]>(existingItem?.images || []);
  const [videos, setVideos] = useState<string[]>(existingItem?.videos || []);
  const [illustrations, setIllustrations] = useState<ArtbookIllustration[]>(existingItem?.illustrations || []);
  const [addingIllustrations, setAddingIllustrations] = useState(false);
  const [theme, setTheme] = useState(existingItem?.theme || '');
  const [edition, setEdition] = useState(existingItem?.edition || '');
  const [etat, setEtat] = useState(existingItem?.etat || '');
  const [genres, setGenres] = useState<string[]>(existingItem?.genres || []);

  // Financier (commun)
  const [prixAchat, setPrixAchat] = useState<number | ''>(existingItem?.prixAchat ?? '');
  const [dateAchat, setDateAchat] = useState(existingItem?.dateAchat || '');
  const [lieuAchat, setLieuAchat] = useState(existingItem?.lieuAchat || '');
  const [valeurActuelle, setValeurActuelle] = useState<number | ''>(
    existingItem?.valeurActuelle ?? existingItem?.valeurEstimee ?? ''
  );

  // Figurine
  const [custom, setCustom] = useState(existingItem?.custom || false);
  const [gamme, setGamme] = useState(existingItem?.gamme || '');
  const [echelle, setEchelle] = useState(existingItem?.echelle || '');
  const [materiaux, setMateriaux] = useState(existingItem?.materiaux || '');
  const [numeroSerie, setNumeroSerie] = useState(existingItem?.numeroSerie || '');
  const [accessoires, setAccessoires] = useState(existingItem?.accessoires || '');
  const [boite, setBoite] = useState(existingItem?.boite || '');
  const [certificatAuthenticite, setCertificatAuthenticite] = useState(existingItem?.certificatAuthenticite || false);

  // DVD
  const [format, setFormat] = useState(existingItem?.format || '');
  const [emplacement, setEmplacement] = useState(existingItem?.emplacement || '');

  // CD
  const [formatSupport, setFormatSupport] = useState(existingItem?.formatSupport || '');

  // Jeu vidéo
  const [plateforme, setPlateforme] = useState(existingItem?.plateforme || '');
  const [developpeur, setDeveloppeur] = useState(existingItem?.developpeur || '');
  const [region, setRegion] = useState(existingItem?.region || '');
  const [completude, setCompletude] = useState(existingItem?.completude || '');

  // Carte
  const [rarete, setRarete] = useState(existingItem?.rarete || '');
  const [numeroCollection, setNumeroCollection] = useState(existingItem?.numeroCollection || '');
  const [typeCouleur, setTypeCouleur] = useState(existingItem?.typeCouleur || '');
  const [variante, setVariante] = useState(existingItem?.variante || '');
  const [statutPossession, setStatutPossession] = useState(existingItem?.statutPossession || '');

  // Artbook
  const [editeur, setEditeur] = useState(existingItem?.editeur || '');
  const [isbn, setIsbn] = useState(existingItem?.isbn || '');
  const [langue, setLangue] = useState(existingItem?.langue || '');
  const [typeCouverture, setTypeCouverture] = useState(existingItem?.typeCouverture || '');
  const [fourreau, setFourreau] = useState(existingItem?.fourreau || false);
  const [dimensions, setDimensions] = useState(existingItem?.dimensions || '');
  const [orientation, setOrientation] = useState(existingItem?.orientation || '');
  const [couleurTranche, setCouleurTranche] = useState(existingItem?.couleurTranche || '');

  const TYPE_LABELS: Record<string, string> = {
    figurine: t('type_figurine'),
    dvd: t('type_dvd'),
    cd: t('type_cd'),
    jeu_video: t('type_jeu_video'),
    carte: t('type_carte'),
    artbook: t('type_artbook'),
  };
  const CREATOR_LABELS: Record<string, string> = {
    figurine: t('creator_figurine'),
    dvd: t('creator_dvd'),
    cd: t('creator_cd'),
    jeu_video: t('creator_jeu_video'),
    carte: t('creator_carte'),
    artbook: t('creator_artbook'),
  };
  const typeLabel = TYPE_LABELS[type];
  const creatorLabel = CREATOR_LABELS[type];
  const allFilmGenres = getAllFilmGenres();
  const allMusicGenres = getAllMusicGenres();

  const toggleGenre = (genre: string) => {
    setGenres((g) => (g.includes(genre) ? g.filter((x) => x !== genre) : [...g, genre]));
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

  // Plusieurs images d'un coup : toutes les pages / illustrations du livre
  const handleAddIllustrations = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setAddingIllustrations(true);
    try {
      const added: ArtbookIllustration[] = [];
      for (const file of files) {
        const raw = await readFileAsDataUrl(file);
        const image = await compressImage(raw);
        added.push({ image, nom: file.name.replace(/\.[^.]+$/, '') });
      }
      setIllustrations((list) => [...list, ...added]);
    } finally {
      setAddingIllustrations(false);
    }
  };

  const handleAddIllustrationCamera = async () => {
    const dataUrl = await takePhoto();
    if (dataUrl) {
      const image = await compressImage(dataUrl);
      setIllustrations((list) => [...list, { image, nom: '' }]);
    }
  };

  const removeImage = (index: number) => {
    setImages((imgs) => imgs.filter((_, i) => i !== index));
  };

  const handleAddVideo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || videos.length >= MAX_VIDEOS) return;
    const reader = new FileReader();
    reader.onloadend = () => setVideos((v) => [...v, reader.result as string]);
    reader.readAsDataURL(file);
  };

  const removeVideo = (index: number) => {
    setVideos((v) => v.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    if (!titre.trim()) {
      alert(t('alert_need_title'));
      return;
    }

    const data: any = {
      userId: user.id,
      type,
      titre: titre.trim(),
      createur: createur.trim(),
      annee,
      origine,
      note,
      memo,
      description,
      aAcheter,
      images,
      videos,
      prixAchat: prixAchat === '' ? undefined : prixAchat,
      dateAchat,
      lieuAchat,
      valeurActuelle: valeurActuelle === '' ? undefined : valeurActuelle,
      updatedAt: new Date(),
    };

    if (type === 'figurine') {
      data.theme = theme.trim();
      data.custom = custom;
      data.gamme = gamme.trim();
      data.echelle = echelle.trim();
      data.materiaux = materiaux.trim();
      data.numeroSerie = numeroSerie.trim();
      data.accessoires = accessoires.trim();
      data.etat = etat.trim();
      data.boite = boite.trim();
      data.certificatAuthenticite = certificatAuthenticite;
    }
    if (type === 'dvd') {
      data.genres = genres;
      data.theme = theme.trim();
      data.format = format.trim();
      data.emplacement = emplacement.trim();
    }
    if (type === 'cd') {
      data.genres = genres;
      data.formatSupport = formatSupport.trim();
      data.etat = etat.trim();
    }
    if (type === 'jeu_video') {
      data.plateforme = plateforme.trim();
      data.developpeur = developpeur.trim();
      data.edition = edition.trim();
      data.region = region.trim();
      data.completude = completude.trim();
      data.etat = etat.trim();
    }
    if (type === 'carte') {
      data.edition = edition.trim();
      data.rarete = rarete.trim();
      data.numeroCollection = numeroCollection.trim();
      data.typeCouleur = typeCouleur.trim();
      data.variante = variante.trim();
      data.etat = etat.trim();
      data.statutPossession = statutPossession.trim();
    }
    if (type === 'artbook') {
      data.theme = theme.trim();
      data.editeur = editeur.trim();
      data.isbn = isbn.trim();
      data.langue = langue.trim();
      data.typeCouverture = typeCouverture.trim();
      data.fourreau = fourreau;
      data.edition = edition.trim();
      data.dimensions = dimensions.trim();
      data.orientation = orientation.trim();
      data.couleurTranche = couleurTranche.trim();
      data.etat = etat.trim();
      data.illustrations = illustrations;
    }

    try {
      if (isEdit && existingItem?.id) {
        await collectibleRepository.update(existingItem.id, data);
      } else {
        await collectibleRepository.add({ ...data, createdAt: new Date() } as Collectible);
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
        <h2 className="text-base font-bold text-white">
          {isEdit ? t('edit_item_of_type', { type: typeLabel }) : t('new_item_of_type', { type: typeLabel })}
        </h2>
        <span className="w-9 h-9" />
      </div>

      <form onSubmit={handleSubmit} className="px-4 pb-8 space-y-5 md:max-w-2xl md:mx-auto">
        {/* Photos (jusqu'à 6) */}
        <div>
          <span className={labelClass}>
            {t('item_cover')} ({images.length}/{MAX_PHOTOS})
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

        {/* Artbook : toutes les illustrations du livre (nom seul sous chaque image) */}
        {type === 'artbook' && (
          <div>
            <span className={labelClass}>
              {t('illustrations_label')} ({illustrations.length})
            </span>
            <p className="text-gray-500 text-xs mb-2">{t('illustrations_hint')}</p>
            <div className="grid grid-cols-3 gap-2">
              {illustrations.map((il, index) => (
                <div key={index} className="space-y-1">
                  <div className="relative aspect-square bg-bg-card rounded-xl overflow-hidden">
                    <img src={il.image} alt="" className="w-full h-full object-contain" />
                    <button
                      type="button"
                      onClick={() => setIllustrations((list) => list.filter((_, i) => i !== index))}
                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-red-500/90 text-white flex items-center justify-center"
                      aria-label={t('delete_btn')}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={il.nom}
                    onChange={(e) =>
                      setIllustrations((list) => list.map((x, i) => (i === index ? { ...x, nom: e.target.value } : x)))
                    }
                    placeholder={t('illustration_name')}
                    className="w-full bg-bg-input text-white placeholder-gray-500 rounded-lg px-2 py-1 text-[11px] border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
              ))}
              <div className="relative aspect-square bg-bg-card rounded-xl border border-dashed border-white/15 flex flex-col items-center justify-center overflow-hidden">
                <div className="text-center px-1">
                  <Plus size={20} className="mx-auto text-gray-500 mb-1" />
                  <p className="text-gray-500 text-[11px]">{addingIllustrations ? '...' : t('add_illustrations')}</p>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleAddIllustrations}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
                <button
                  type="button"
                  onClick={handleAddIllustrationCamera}
                  title={t('take_photo')}
                  aria-label={t('take_photo')}
                  className="absolute bottom-1 right-1 w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center shadow-md z-10"
                >
                  <Camera size={14} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Vidéos */}
        <div>
          <span className={labelClass}>
            {t('videos_label')} ({videos.length}/{MAX_VIDEOS})
          </span>
          <div className="space-y-2">
            {videos.map((vid, index) => (
              <div key={index} className="relative bg-bg-card rounded-xl overflow-hidden">
                <video src={vid} controls className="w-full max-h-40" />
                <button
                  type="button"
                  onClick={() => removeVideo(index)}
                  className="absolute top-1 right-1 w-6 h-6 rounded-full bg-red-500/90 text-white flex items-center justify-center"
                  aria-label={t('delete_btn')}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
            {videos.length < MAX_VIDEOS && (
              <label className="flex items-center justify-center gap-2 bg-bg-card rounded-xl border border-dashed border-white/15 py-3 text-sm text-gray-400 cursor-pointer">
                <Video size={16} />
                {t('add_video')}
                <input type="file" accept="video/*" onChange={handleAddVideo} className="hidden" />
              </label>
            )}
          </div>
        </div>

        {/* Infos de base */}
        <div className="bg-bg-card rounded-2xl p-4 space-y-3">
          <div>
            <label className={labelClass}>{t('item_title')}</label>
            <input
              type="text"
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              className={inputClass}
              required
            />
          </div>
          <div>
            <label className={labelClass}>{creatorLabel}</label>
            <input
              type="text"
              value={createur}
              onChange={(e) => setCreateur(e.target.value)}
              className={inputClass}
            />
          </div>
          {type === 'jeu_video' && (
            <div>
              <label className={labelClass}>{t('developer_label')}</label>
              <input
                type="text"
                value={developpeur}
                onChange={(e) => setDeveloppeur(e.target.value)}
                className={inputClass}
              />
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>{t('filter_year')}</label>
              <input
                type="number"
                value={annee}
                onChange={(e) => setAnnee(parseInt(e.target.value))}
                className={inputClass}
                min="1900"
                max={new Date().getFullYear() + 1}
              />
            </div>
            <div>
              <label className={labelClass}>{t('origin_label')}</label>
              <input
                type="text"
                value={origine}
                onChange={(e) => setOrigine(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </div>

        {/* Figurine */}
        {type === 'figurine' && (
          <div className="bg-bg-card rounded-2xl p-4 space-y-3">
            <div>
              <label className={labelClass}>{t('theme_label_figurine')}</label>
              <input type="text" value={theme} onChange={(e) => setTheme(e.target.value)} placeholder={t('theme_placeholder')} className={inputClass} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>{t('range_label')}</label>
                <AutocompleteInput value={gamme} onChange={setGamme} suggestions={[...GAMMES_FIGURINES]} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>{t('scale_label')}</label>
                <AutocompleteInput value={echelle} onChange={setEchelle} suggestions={[...ECHELLES_FIGURINES]} className={inputClass} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>{t('materials_label')}</label>
                <AutocompleteInput value={materiaux} onChange={setMateriaux} suggestions={[...MATERIAUX_FIGURINES]} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>{t('serial_number_label')}</label>
                <input type="text" value={numeroSerie} onChange={(e) => setNumeroSerie(e.target.value)} placeholder="45/500" className={inputClass} />
              </div>
            </div>
            <div>
              <label className={labelClass}>{t('accessories_label')}</label>
              <input type="text" value={accessoires} onChange={(e) => setAccessoires(e.target.value)} className={inputClass} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>{t('condition_label')}</label>
                <AutocompleteInput value={etat} onChange={setEtat} suggestions={[...ETATS_CARTES]} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>{t('box_label')}</label>
                <AutocompleteInput value={boite} onChange={setBoite} suggestions={[...ETATS_BOITE]} className={inputClass} />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-300">
              <input type="checkbox" checked={certificatAuthenticite} onChange={(e) => setCertificatAuthenticite(e.target.checked)} className="rounded text-primary focus:ring-primary" />
              {t('authenticity_cert_label')}
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-300">
              <input type="checkbox" checked={custom} onChange={(e) => setCustom(e.target.checked)} className="rounded text-amber-500 focus:ring-amber-500" />
              {t('custom_figurine')}
            </label>
          </div>
        )}

        {/* DVD */}
        {type === 'dvd' && (
          <div className="bg-bg-card rounded-2xl p-4 space-y-3">
            <div>
              <label className={labelClass}>{t('theme_label_dvd')}</label>
              <input type="text" value={theme} onChange={(e) => setTheme(e.target.value)} placeholder="Harry Potter, Marvel..." className={inputClass} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>{t('format_label')}</label>
                <AutocompleteInput value={format} onChange={setFormat} suggestions={[...FORMATS_DVD]} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>{t('location_label')}</label>
                <input type="text" value={emplacement} onChange={(e) => setEmplacement(e.target.value)} className={inputClass} />
              </div>
            </div>
          </div>
        )}

        {type === 'dvd' && (
          <CollapsibleMultiSelect
            label={t('genres_multi')}
            options={allFilmGenres}
            selected={genres}
            onToggle={toggleGenre}
            footer={<p className="text-xs text-gray-500">{t('manage_genres_desc')} → {t('nav_settings')}</p>}
          />
        )}

        {/* CD / Vinyle */}
        {type === 'cd' && (
          <div className="bg-bg-card rounded-2xl p-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>{t('support_format_label')}</label>
                <AutocompleteInput value={formatSupport} onChange={setFormatSupport} suggestions={[...FORMATS_CD]} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>{t('condition_label')}</label>
                <AutocompleteInput value={etat} onChange={setEtat} suggestions={[...ETATS_VINYLE]} className={inputClass} />
              </div>
            </div>
          </div>
        )}

        {type === 'cd' && (
          <CollapsibleMultiSelect
            label={t('genres_multi')}
            options={allMusicGenres}
            selected={genres}
            onToggle={toggleGenre}
            footer={<p className="text-xs text-gray-500">{t('manage_music_genres_desc')} → {t('nav_settings')}</p>}
          />
        )}

        {/* Jeu vidéo */}
        {type === 'jeu_video' && (
          <div className="bg-bg-card rounded-2xl p-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>{t('platform_label')}</label>
                <AutocompleteInput value={plateforme} onChange={setPlateforme} suggestions={[...PLATEFORMES_JEUX]} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>{t('region_label')}</label>
                <AutocompleteInput value={region} onChange={setRegion} suggestions={[...REGIONS_JEUX]} className={inputClass} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>{t('edition_label_jeu_video')}</label>
                <AutocompleteInput value={edition} onChange={setEdition} suggestions={[...TYPES_EDITION_JEUX]} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>{t('completeness_label')}</label>
                <AutocompleteInput value={completude} onChange={setCompletude} suggestions={[...COMPLETUDE_JEUX]} className={inputClass} />
              </div>
            </div>
            <div>
              <label className={labelClass}>{t('condition_label')}</label>
              <AutocompleteInput value={etat} onChange={setEtat} suggestions={[...ETATS_CARTES]} className={inputClass} />
            </div>
          </div>
        )}

        {/* Carte à collectionner */}
        {type === 'carte' && (
          <div className="bg-bg-card rounded-2xl p-4 space-y-3">
            <div>
              <label className={labelClass}>{t('edition_label_carte')}</label>
              <input type="text" value={edition} onChange={(e) => setEdition(e.target.value)} className={inputClass} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>{t('collection_number_label')}</label>
                <input type="text" value={numeroCollection} onChange={(e) => setNumeroCollection(e.target.value)} placeholder="045/198" className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>{t('rarity_label')}</label>
                <AutocompleteInput value={rarete} onChange={setRarete} suggestions={[...RARETES_CARTES]} className={inputClass} />
              </div>
            </div>
            <div>
              <label className={labelClass}>{t('type_color_label')}</label>
              <input type="text" value={typeCouleur} onChange={(e) => setTypeCouleur(e.target.value)} className={inputClass} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>{t('variant_label')}</label>
                <AutocompleteInput value={variante} onChange={setVariante} suggestions={[...VARIANTES_CARTES]} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>{t('condition_label')}</label>
                <AutocompleteInput value={etat} onChange={setEtat} suggestions={[...ETATS_CARTES]} className={inputClass} />
              </div>
            </div>
            <div>
              <label className={labelClass}>{t('ownership_status_label')}</label>
              <AutocompleteInput value={statutPossession} onChange={setStatutPossession} suggestions={[...STATUTS_POSSESSION_CARTES]} className={inputClass} />
            </div>
          </div>
        )}

        {/* Artbook / Poster */}
        {type === 'artbook' && (
          <div className="bg-bg-card rounded-2xl p-4 space-y-3">
            <div>
              <label className={labelClass}>{t('theme_label_artbook')}</label>
              <input type="text" value={theme} onChange={(e) => setTheme(e.target.value)} placeholder="Star Wars, Final Fantasy..." className={inputClass} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>{t('publisher_label')}</label>
                <input type="text" value={editeur} onChange={(e) => setEditeur(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>{t('isbn_label')}</label>
                <input type="text" value={isbn} onChange={(e) => setIsbn(e.target.value)} className={inputClass} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>{t('language_label')}</label>
                <AutocompleteInput value={langue} onChange={setLangue} suggestions={[...LANGUES_ARTBOOK]} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>{t('edition_label_artbook')}</label>
                <AutocompleteInput value={edition} onChange={setEdition} suggestions={[...EDITIONS_ARTBOOK]} className={inputClass} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>{t('cover_type_label')}</label>
                <AutocompleteInput value={typeCouverture} onChange={setTypeCouverture} suggestions={[...TYPES_COUVERTURE]} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>{t('orientation_label')}</label>
                <AutocompleteInput value={orientation} onChange={setOrientation} suggestions={[...ORIENTATIONS_ARTBOOK]} className={inputClass} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelClass}>{t('dimensions_label')}</label>
                <input type="text" value={dimensions} onChange={(e) => setDimensions(e.target.value)} placeholder="30 x 22 cm" className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>{t('spine_color_label')}</label>
                <input type="text" value={couleurTranche} onChange={(e) => setCouleurTranche(e.target.value)} className={inputClass} />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-300">
              <input type="checkbox" checked={fourreau} onChange={(e) => setFourreau(e.target.checked)} className="rounded text-primary focus:ring-primary" />
              {t('slipcase_label')}
            </label>
            <div>
              <label className={labelClass}>{t('condition_label')}</label>
              <AutocompleteInput value={etat} onChange={setEtat} suggestions={[...ETATS_CARTES]} className={inputClass} />
            </div>
          </div>
        )}

        {/* Description */}
        <div className="bg-bg-card rounded-2xl p-4">
          <span className={labelClass}>{t('description_label')}</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full bg-bg-input text-white placeholder-gray-500 rounded-xl px-3 py-3 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
            rows={3}
            placeholder={t('description_placeholder')}
          />
        </div>

        {/* Informations financières (communes) */}
        <div className="bg-bg-card rounded-2xl p-4 space-y-3">
          <span className={labelClass}>{t('financial_section_title')}</span>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>{t('purchase_price_label')}</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={prixAchat}
                onChange={(e) => setPrixAchat(e.target.value ? parseFloat(e.target.value) : '')}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{t('current_value_label')}</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={valeurActuelle}
                onChange={(e) => setValeurActuelle(e.target.value ? parseFloat(e.target.value) : '')}
                className={inputClass}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>{t('purchase_date_label')}</label>
              <input type="date" value={dateAchat} onChange={(e) => setDateAchat(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>{t('purchase_place_label')}</label>
              <input type="text" value={lieuAchat} onChange={(e) => setLieuAchat(e.target.value)} className={inputClass} />
            </div>
          </div>
        </div>

        {/* À acheter */}
        <div className="bg-bg-card rounded-2xl p-4">
          <label className="flex items-center gap-2 text-sm text-gray-300">
            <input
              type="checkbox"
              checked={aAcheter}
              onChange={(e) => setAAcheter(e.target.checked)}
              className="rounded text-accent-green focus:ring-accent-green"
            />
            {t('to_buy_field')}
          </label>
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

        {/* Mémo */}
        <div className="bg-bg-card rounded-2xl p-4">
          <span className={labelClass}>{t('memo_label')}</span>
          <textarea
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            className="w-full bg-bg-input text-white placeholder-gray-500 rounded-xl px-3 py-3 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
            rows={3}
            placeholder={t('memo_placeholder')}
          />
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

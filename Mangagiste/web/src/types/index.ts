export interface User {
  id: string; // uuid Supabase Auth
  email: string;
  username: string;
}

export interface MangaTitle {
  french?: string;
  korean?: string;
  japanese?: string;
}

export interface MangaVolume {
  numero: number;
  coverImages: string[];
  annee: number;
  auteur: string;
  dessinateur: string;
  versions: string[];
}

export interface Manga {
  id?: number;
  userId: string;
  titres: MangaTitle;
  titreAffiche: 'french' | 'korean' | 'japanese';
  auteur: string;
  dessinateur: string;
  anneeDebut: number;
  origine: string;
  versions: string[];
  categories: string[];
  volumes: MangaVolume[];
  volumesTotal: number | 'en_cours';
  volumesManquants: number[];
  note: number;
  memo: string;
  memoPublic: boolean;
  complet: boolean;
  aAcheter: boolean;
  // Couverture choisie pour l'affichage dans la liste (sinon volume 1, image 1 par défaut)
  coverVolumeNumero?: number;
  coverImageIndex?: number;
  // Image de couverture déjà calculée côté serveur, utilisée pour l'affichage
  // en liste sans avoir à récupérer toutes les images de tous les volumes
  coverImage?: string;
  volumesCount?: number; // nombre de volumes possédés, calculé côté serveur
  imgSig?: string; // signature de l'image de la copie locale (miniature)
  createdAt: Date;
  updatedAt: Date;
}

export interface MangaSearchFilters {
  titre?: string;
  auteur?: string;
  annee?: number;
  origine?: string;
  langue?: string;
  categorie?: string;
  note?: number;
  searchGeneral?: string;
  complet?: boolean;
  manquant?: boolean;
}

export const MANGA_CATEGORIES = [
  'Action',
  'Aventure',
  'Comédie',
  'Drame',
  'Fantastique',
  'Horreur',
  'Mystère',
  'Romance',
  'Science-fiction',
  'Slice of Life',
  'Sports',
  'Surnaturel',
] as const;

export type CollectibleType = 'figurine' | 'dvd' | 'cd' | 'jeu_video' | 'carte' | 'artbook';

export interface ArtbookIllustration {
  image: string;
  nom: string;
}

export interface Collectible {
  id?: number;
  userId: string;
  type: CollectibleType;
  titre: string;
  // Marque/fabricant (figurine), Réalisateur/Studio (dvd), Artiste (cd),
  // Éditeur/Studio (jeu vidéo), Éditeur (carte), Auteur/Illustrateur (artbook)
  createur: string;
  annee?: number;
  origine?: string;
  note: number;
  memo: string;
  description?: string;
  images: string[]; // jusqu'à 6
  videos?: string[];
  // Champ partagé, sens selon le type :
  // figurine = Licence/Œuvre, dvd = Franchise/Saga, artbook = Franchise/Licence
  theme?: string;
  // Champ partagé, sens selon le type :
  // carte = Extension/Set, jeu_video = Type d'édition, artbook = Édition (Standard/Collector...)
  edition?: string;
  // Champ partagé (état de conservation), suggestions différentes selon le type
  etat?: string;
  // Genres : films (dvd) ou musicaux (cd)
  genres?: string[];
  aAcheter: boolean;

  // --- Informations financières (communes à tous les types) ---
  prixAchat?: number;
  dateAchat?: string;
  lieuAchat?: string;
  valeurActuelle?: number;

  // --- Figurine ---
  custom?: boolean; // custom / originale (faite main)
  gamme?: string; // ex: Nendoroid, Pop!, SH Figuarts
  echelle?: string; // ex: 1/6, 1/4, hauteur en cm
  materiaux?: string; // PVC, résine, ABS, métal...
  numeroSerie?: string; // ex: "45/500"
  accessoires?: string;
  boite?: string; // présence + état de la boîte (MISB, MIB...)
  certificatAuthenticite?: boolean;

  // --- DVD ---
  format?: string; // DVD, Blu-ray, 4K
  emplacement?: string; // rangement physique

  // --- CD / Vinyle ---
  formatSupport?: string; // CD, 33 tours, 45 tours, Maxi, Cassette...

  // --- Jeu vidéo ---
  plateforme?: string;
  developpeur?: string;
  region?: string; // PAL, NTSC-U, NTSC-J
  completude?: string; // Loose, En boîte, CIB

  // --- Carte à collectionner ---
  numeroCollection?: string; // ex: "045/198"
  rarete?: string;
  typeCouleur?: string;
  variante?: string;
  valeurEstimee?: number; // ancien champ, conservé pour compatibilité (voir valeurActuelle)
  statutPossession?: string;

  // --- Artbook / Poster ---
  editeur?: string; // maison d'édition (distincte de l'auteur/illustrateur)
  isbn?: string;
  langue?: string;
  typeCouverture?: string; // Rigide, Souple
  fourreau?: boolean; // présence d'un slipcase
  dimensions?: string;
  orientation?: string; // Portrait, Paysage
  couleurTranche?: string;
  // Pages / illustrations du livre : toutes les images du contenu, avec leur nom
  illustrations?: ArtbookIllustration[];

  imgSig?: string; // signature de l'image de la copie locale (miniature)
  createdAt: Date;
  updatedAt: Date;
}

export const DEFAULT_FILM_GENRES = [
  'Action',
  'Animation',
  'Comédie',
  'Documentaire',
  'Drame',
  'Fantastique',
  'Horreur',
  'Romance',
  'Science-fiction',
  'Thriller',
] as const;

export const DEFAULT_MUSIC_GENRES = [
  'Bande originale (OST)',
  'Blues',
  'Chanson française',
  'Classique',
  'Électronique',
  'Hip-Hop',
  'Jazz',
  'Metal',
  'Pop',
  'Reggae',
  'Rock',
] as const;

export const PLATEFORMES_JEUX = [
  'Nintendo Switch',
  'Nintendo Switch 2',
  'PlayStation 5',
  'PlayStation 4',
  'PlayStation 3',
  'Xbox Series X/S',
  'Xbox One',
  'PC',
  'Nintendo 3DS',
  'Nintendo DS',
  'Game Boy / Game Boy Advance',
  'Autre rétro',
];

export const RARETES_CARTES = [
  'Commune (C)',
  'Peu commune (U)',
  'Rare (R)',
  'Holographique',
  'Ultra Rare',
  'Secrète',
  'Promo',
];

export const VARIANTES_CARTES = ['Standard', 'Brillante (Holo)', 'Inversée (Reverse)', 'Secrète', 'Édition limitée'];

// États de conservation génériques (figurine, jeu vidéo, carte)
export const ETATS_CARTES = ['Neuf', 'Excellent', 'Bon', 'Moyen', 'Endommagé'];

// États spécifiques aux disques (CD/vinyles), notation standard des collectionneurs
export const ETATS_VINYLE = ['Mint (M)', 'Near Mint (NM)', 'Very Good Plus (VG+)', 'Very Good (VG)', 'Good (G)', 'Fair', 'Poor'];

export const STATUTS_POSSESSION_CARTES = ['Collection principale', 'Dans un deck', 'Doublon à échanger'];

export const GAMMES_FIGURINES = ['Nendoroid', 'Figma', 'Pop! (Funko)', 'S.H.Figuarts', 'Scale Figure', 'Statue résine', 'Autre'];

export const ECHELLES_FIGURINES = ['1/4', '1/6', '1/7', '1/8', '1/10', 'Taille réelle', 'Non à l\'échelle'];

export const MATERIAUX_FIGURINES = ['PVC', 'Résine', 'ABS', 'Métal', 'Polystone', 'Tissu'];

export const ETATS_BOITE = ['Pas de boîte', 'MISB - Scellée', 'MIB - Boîte ouverte, figurine neuve', 'Boîte présente, abîmée'];

export const FORMATS_DVD = ['DVD', 'Blu-ray', '4K Ultra HD', 'VHS'];

export const FORMATS_CD = ['CD', 'Vinyle 33 tours', 'Vinyle 45 tours', 'Maxi 45 tours', 'Cassette', 'Digital'];

export const REGIONS_JEUX = ['PAL (Europe)', 'NTSC-U (USA)', 'NTSC-J (Japon)'];

export const COMPLETUDE_JEUX = ['Loose (support seul)', 'En boîte', 'CIB (Complete In Box)'];

export const TYPES_EDITION_JEUX = ['Standard', 'Collector', 'Édition limitée', 'Steelbook'];

export const TYPES_COUVERTURE = ['Rigide (Hardcover)', 'Souple (Softcover / Broché)'];

export const ORIENTATIONS_ARTBOOK = ['Portrait', 'Paysage'];

export const LANGUES_ARTBOOK = ['Japonais', 'Anglais', 'Français', 'Coréen', 'Multilingue'];

export const EDITIONS_ARTBOOK = ['Standard', 'Collector', 'Édition limitée', 'Deluxe'];

// --- Portfolio (pour les artistes : dessinateur, sculpteur, etc.) ---

export interface PortfolioProfile {
  id?: number;
  userId: string;
  nom: string;
  titrePro: string; // titre professionnel, ex: "Illustratrice freelance"
  bio: string;
  photo?: string;
  categories: string[]; // disciplines créatives (dessinateur, sculpteur, couturier...)
  createdAt: Date;
  updatedAt: Date;
}

export interface PortfolioWork {
  id?: number;
  userId: string;
  portfolioId: number; // à quel portfolio (activité) cette œuvre appartient
  titre: string;
  client?: string; // client, contexte réel/fictif, ou travail d'études
  role?: string; // rôle précis si travail d'équipe
  date?: string; // année ou date de réalisation
  outils?: string; // logiciels, médiums, matériel
  brief?: string; // demande initiale / objectif
  cible?: string; // public visé
  inspiration?: string; // concept, choix artistiques, symbolique
  etapesCles?: string; // du croquis au résultat final
  defis?: string; // difficultés rencontrées et solutions
  categories?: string[]; // discipline(s) concernée(s) par cette œuvre précise
  images: string[]; // recherches, croquis, étapes, résultat final (jusqu'à 8)
  imgSig?: string; // signature de l'image de la copie locale (miniature)
  createdAt: Date;
  updatedAt: Date;
}

export const DEFAULT_PORTFOLIO_CATEGORIES = [
  'Animateur 2D/3D',
  'Bijoutier',
  'Calligraphe',
  'Céramiste',
  'Couturier / Styliste',
  'Décorateur d\'intérieur',
  'Designer graphique',
  'Dessinateur / Illustrateur',
  'Game designer',
  'Maquettiste',
  'Menuisier / Ébéniste',
  'Musicien / Compositeur',
  'Peintre',
  'Photographe',
  'Sculpteur',
  'Tatoueur',
] as const;



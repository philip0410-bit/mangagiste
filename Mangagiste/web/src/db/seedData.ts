import { db } from './database';
import { Manga } from '../types';

export const seedDemoData = async (userId: number) => {
  const demoMangas: Omit<Manga, 'id'>[] = [
    {
      userId,
      titres: {
        french: 'One Piece',
        japanese: 'ワンピース',
      },
      auteur: 'Eiichiro Oda',
      anneeDebut: 1997,
      origine: 'Japon',
      langue: 'Français',
      volumes: [
        { numero: 1, coverImage: '', annee: 1997, auteur: 'Eiichiro Oda' },
        { numero: 2, coverImage: '', annee: 1997, auteur: 'Eiichiro Oda' },
        { numero: 3, coverImage: '', annee: 1998, auteur: 'Eiichiro Oda' },
      ],
      volumesTotal: 105,
      volumesManquants: Array.from({ length: 102 }, (_, i) => i + 4),
      note: 5,
      memo: 'Le meilleur manga shonen de tous les temps !',
      memoPublic: true,
      complet: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      userId,
      titres: {
        french: 'Naruto',
        japanese: 'ナルト',
      },
      auteur: 'Masashi Kishimoto',
      anneeDebut: 1999,
      origine: 'Japon',
      langue: 'Français',
      volumes: Array.from({ length: 72 }, (_, i) => ({
        numero: i + 1,
        coverImage: '',
        annee: 1999 + Math.floor(i / 4),
        auteur: 'Masashi Kishimoto',
      })),
      volumesTotal: 72,
      volumesManquants: [],
      note: 5,
      memo: 'Collection complète ! Un chef-d\'œuvre du début à la fin.',
      memoPublic: true,
      complet: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      userId,
      titres: {
        french: 'Solo Leveling',
        korean: '나 혼자만 레벨업',
      },
      auteur: 'Chugong',
      anneeDebut: 2018,
      origine: 'Corée du Sud',
      langue: 'Français',
      volumes: [
        { numero: 1, coverImage: '', annee: 2018, auteur: 'Chugong' },
        { numero: 2, coverImage: '', annee: 2018, auteur: 'Chugong' },
      ],
      volumesTotal: 14,
      volumesManquants: Array.from({ length: 12 }, (_, i) => i + 3),
      note: 4,
      memo: 'Un manhwa coréen incroyable avec de superbes illustrations.',
      memoPublic: false,
      complet: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      userId,
      titres: {
        french: 'Death Note',
        japanese: 'デスノート',
      },
      auteur: 'Tsugumi Ohba',
      anneeDebut: 2003,
      origine: 'Japon',
      langue: 'Français',
      volumes: Array.from({ length: 13 }, (_, i) => ({
        numero: i + 1,
        coverImage: '',
        annee: 2003 + Math.floor(i / 3),
        auteur: 'Tsugumi Ohba',
      })),
      volumesTotal: 13,
      volumesManquants: [],
      note: 5,
      memo: 'Une histoire brillante avec un suspense haletant.',
      memoPublic: true,
      complet: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    {
      userId,
      titres: {
        french: 'My Hero Academia',
        japanese: '僕のヒーローアカデミア',
      },
      auteur: 'Kohei Horikoshi',
      anneeDebut: 2014,
      origine: 'Japon',
      langue: 'Français',
      volumes: Array.from({ length: 30 }, (_, i) => ({
        numero: i + 1,
        coverImage: '',
        annee: 2014 + Math.floor(i / 3),
        auteur: 'Kohei Horikoshi',
      })),
      volumesTotal: 37,
      volumesManquants: Array.from({ length: 7 }, (_, i) => i + 31),
      note: 4,
      memo: 'Un shonen moderne avec de super personnages.',
      memoPublic: false,
      complet: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ];

  try {
    for (const manga of demoMangas) {
      await db.mangas.add(manga as Manga);
    }
    console.log('Données de démonstration ajoutées avec succès');
  } catch (error) {
    console.error('Erreur lors de l\'ajout des données de démo:', error);
  }
};

export const clearAllData = async () => {
  try {
    await db.mangas.clear();
    await db.users.clear();
    console.log('Toutes les données ont été supprimées');
  } catch (error) {
    console.error('Erreur lors de la suppression des données:', error);
  }
};

// Vrai pour la version "locale" (Play Store, sans serveur ni compte) :
// toutes les données restent sur l'appareil. Voir vite.config.ts (mode "playstore").
declare const __LOCAL__: boolean;
export const IS_LOCAL: boolean = typeof __LOCAL__ !== 'undefined' && __LOCAL__;

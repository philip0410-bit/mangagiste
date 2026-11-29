import React, { createContext, useContext, useState, ReactNode } from 'react';
import { Lang, translations, valueLabels } from '../i18n/translations';

interface LanguageContextType {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  tv: (value: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return context;
};

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem('manga_lang');
    return saved === 'ko' ? 'ko' : 'fr';
  });

  const setLang = (newLang: Lang) => {
    setLangState(newLang);
    localStorage.setItem('manga_lang', newLang);
  };

  // Traduit un texte d'interface, avec remplacement optionnel de {variables}
  const t = (key: string, vars?: Record<string, string | number>): string => {
    let text = translations[lang][key] ?? translations.fr[key] ?? key;
    if (vars) {
      Object.entries(vars).forEach(([k, v]) => {
        text = text.replace(`{${k}}`, String(v));
      });
    }
    return text;
  };

  // Traduit une valeur fixe déjà stockée en français (origine, version, catégorie)
  const tv = (value: string): string => {
    return valueLabels[lang][value] ?? value;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, tv }}>
      {children}
    </LanguageContext.Provider>
  );
};

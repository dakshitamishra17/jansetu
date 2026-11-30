import React, { createContext, useCallback, useContext, useState } from 'react';
import type { Language } from '../types';
import { getTranslations } from '../i18n/translations';

const LANG_STORAGE_KEY = 'jansetu_lang';

function isSupportedLanguage(val: unknown): val is Language {
  return val === 'en' || val === 'hi' || val === 'mr' || val === 'kn';
}

function readStoredLanguage(): Language {
  if (typeof window === 'undefined') return 'en';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (isSupportedLanguage(saved)) return saved;
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: ReturnType<typeof getTranslations>;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(readStoredLanguage);

  const setLang = useCallback((next: Language) => {
    const safe: Language = isSupportedLanguage(next) ? next : 'en';
    setLangState(safe);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, safe);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const t = getTranslations(lang);

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}

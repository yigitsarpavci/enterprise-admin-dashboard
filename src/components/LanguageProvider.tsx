'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { translations, Language } from '@/lib/translations';
import { useRouter } from 'next/navigation';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children, initialLanguage = 'tr' }: { children: React.ReactNode; initialLanguage?: Language }) {
  const [language, setLanguageState] = useState<Language>(initialLanguage);
  const router = useRouter();

  useEffect(() => {
    // Check cookie first (server source of truth)
    const cookies = document.cookie.split('; ');
    const langCookie = cookies.find(row => row.startsWith('nexus-lang='));
    const savedLang = langCookie ? langCookie.split('=')[1] as Language : localStorage.getItem('nexus-lang') as Language;
    
    if (savedLang && (savedLang === 'tr' || savedLang === 'en')) {
      // Browser-only storage must be read after hydration to avoid an SSR mismatch.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLanguageState(savedLang);
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
    localStorage.setItem('nexus-lang', lang);
    document.cookie = `nexus-lang=${lang}; path=/; max-age=31536000; SameSite=Lax`; // 1 year
    
    // Crucial: Refresh to update server-side translations
    router.refresh();
  };

  const t = (key: string, params?: Record<string, string | number>) => {
    let text: string = (translations[language] as Record<string, string | undefined>)?.[key] || (translations['en'] as Record<string, string | undefined>)?.[key] || key;
    if (params && typeof text === 'string') {
      Object.entries(params).forEach(([pKey, pVal]) => {
        text = text.replace(new RegExp(`{${pKey}}`, 'g'), String(pVal));
      });
    }
    return text;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}

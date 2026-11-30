import React from 'react';
import { Globe } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { Language } from '../types';

interface LanguageSelectorProps {
  variant?: 'light' | 'dark';
  compact?: boolean;
}

export const LANGUAGE_OPTIONS: Array<{ value: Language; label: string; short: string }> = [
  { value: 'en', label: 'English (EN)', short: 'EN' },
  { value: 'hi', label: 'हिंदी (HI)', short: 'हिंदी' },
  { value: 'mr', label: 'मराठी (MR)', short: 'मराठी' },
  { value: 'kn', label: 'ಕನ್ನಡ (KN)', short: 'ಕನ್ನಡ' },
];

export function LanguageSelector({ variant = 'light', compact = false }: LanguageSelectorProps) {
  const { lang, setLang } = useLanguage();

  const isDark = variant === 'dark';

  return (
    <div
      className={`relative inline-flex items-center rounded-lg border ${
        isDark
          ? 'border-white/25 bg-black/25 text-primary-fixed'
          : 'border-outline-variant/70 bg-surface-container-low text-on-surface'
      }`}
    >
      <Globe
        aria-hidden="true"
        className={`pointer-events-none shrink-0 ml-2 ${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} ${
          isDark ? 'text-tertiary-fixed' : 'text-primary'
        }`}
      />
      <select
        aria-label="Select interface language"
        value={lang}
        onChange={(e) => setLang(e.target.value as Language)}
        className={`appearance-none bg-transparent font-semibold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg ${
          compact ? 'text-xs pl-1.5 pr-6 py-1.5' : 'text-xs sm:text-sm pl-2 pr-7 py-1.5'
        } ${isDark ? 'text-white' : 'text-primary'}`}
      >
        {LANGUAGE_OPTIONS.map((opt) => (
          <option
            key={opt.value}
            value={opt.value}
            className="bg-surface text-on-surface"
          >
            {opt.label}
          </option>
        ))}
      </select>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute right-2 text-[10px] ${
          isDark ? 'text-primary-fixed-dim' : 'text-on-surface-variant'
        }`}
      >
        ▾
      </span>
    </div>
  );
}

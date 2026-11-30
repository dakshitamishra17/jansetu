import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useLanguage } from '../context/LanguageContext';
import { pickLang } from '../i18n/translations';

interface PWAInstallButtonProps {
  compact?: boolean;
  variant?: 'light' | 'dark';
}

export function PWAInstallButton({ compact = false, variant = 'light' }: PWAInstallButtonProps) {
  const { canInstall, isIOS, isInstalled, install } = usePWAInstall();
  const { lang } = useLanguage();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled || (!canInstall && !isIOS)) return null;

  const label = pickLang(lang, {
    en: compact ? 'Install' : 'Install App',
    hi: compact ? 'इंस्टॉल' : 'ऐप इंस्टॉल करें',
    mr: compact ? 'इंस्टॉल' : 'अॅप इंस्टॉल करा',
    kn: compact ? 'ಸ್ಥಾಪಿಸಿ' : 'ಆ್ಯಪ್ ಸ್ಥಾಪಿಸಿ',
  });

  const handleClick = async () => {
    const outcome = await install();
    if (outcome === 'ios-guide') {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label={label}
        className={`inline-flex items-center gap-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          compact ? 'px-2.5 py-1.5' : 'px-3 py-1.5'
        } ${
          variant === 'dark'
            ? 'bg-tertiary-fixed text-on-tertiary-fixed-variant hover:bg-tertiary-fixed/90'
            : 'border border-primary/40 bg-primary/10 text-primary hover:bg-primary/15'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </button>

      {showIOSGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install JANSETU on iOS"
          className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-xl bg-surface-container-lowest border border-outline-variant p-5 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-bold text-primary">
                {pickLang(lang, {
                  en: 'Install JANSETU App',
                  hi: 'जनसेतु ऐप इंस्टॉल करें',
                  mr: 'जनसेतू अॅप इंस्टॉल करा',
                  kn: 'ಜನಸೇತು ಆ್ಯಪ್ ಸ್ಥಾಪಿಸಿ',
                })}
              </h2>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close install instructions"
                className="p-1 rounded text-on-surface-variant hover:bg-surface-container cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              {pickLang(lang, {
                en: 'On Safari (iPhone/iPad), tap the Share button in the browser bar and choose "Add to Home Screen" to install JANSETU.',
                hi: 'Safari (iPhone/iPad) में, ब्राउज़र बार में Share बटन दबाएं और "Add to Home Screen" चुनें।',
                mr: 'Safari (iPhone/iPad) वर ब्राउझर बारमधील Share बटणावर टॅप करा आणि "Add to Home Screen" निवडा.',
                kn: 'Safari (iPhone/iPad) ನಲ್ಲಿ, ಬ್ರೌಸರ್ ಬಾರ್‌ನಲ್ಲಿರುವ Share ಬಟನ್ ಟ್ಯಾಪ್ ಮಾಡಿ "Add to Home Screen" ಆಯ್ಕೆಮಾಡಿ.',
              })}
            </p>
            <div className="flex items-center gap-2 p-3 rounded-lg bg-surface-container-low border border-outline-variant/50 text-xs font-semibold text-primary">
              <Share className="w-4 h-4 shrink-0" />
              <span>Share → Add to Home Screen</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

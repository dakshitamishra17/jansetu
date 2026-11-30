import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useLanguage } from '../context/LanguageContext';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  const { t } = useLanguage();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-50 bg-secondary text-on-secondary border-b border-on-secondary/20 px-4 py-2.5 shadow-sm"
    >
      <div className="max-w-[1360px] mx-auto flex flex-wrap items-center justify-center sm:justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 font-bold">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>{t.offline.bannerTitle}</span>
        </div>
        <span className="text-on-secondary/95 font-medium">{t.offline.bannerBody}</span>
      </div>
    </div>
  );
}

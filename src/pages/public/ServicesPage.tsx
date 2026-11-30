import React from 'react';
import { AlertTriangle, ArrowRight, FileText, Receipt, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';

interface ServicesPageProps {
  onNavigate: (path: string) => void;
  embeddedInDashboard?: boolean;
}

export function ServicesPage({ onNavigate, embeddedInDashboard = false }: ServicesPageProps) {
  const { t } = useLanguage();
  const { isAuthenticated } = useAuth();

  const icons = [AlertTriangle, Receipt, FileText, ShieldCheck];

  const handleOpen = (path: string) => {
    if (path.startsWith('/dashboard') && !isAuthenticated) {
      onNavigate(`/auth?next=${encodeURIComponent(path)}`);
      return;
    }
    onNavigate(path);
  };

  return (
    <div
      className={
        embeddedInDashboard
          ? 'space-y-8'
          : 'max-w-[1280px] mx-auto px-4 sm:px-6 pt-12 pb-[calc(5.5rem+env(safe-area-inset-bottom))] space-y-8'
      }
    >
      <div className="max-w-3xl space-y-2">
        <div className="text-xs font-semibold text-secondary">{t.servicesPage.kicker}</div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-primary">{t.servicesPage.title}</h1>
        <p className="text-base text-on-surface-variant">{t.servicesPage.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {t.fourWays.cards.map((card, idx) => {
          const Icon = icons[idx] || FileText;
          const requiresSignIn = card.path.startsWith('/dashboard') && !isAuthenticated;
          return (
            <div
              key={card.num}
              className="bg-surface-container-lowest rounded-lg border border-outline-variant/60 p-6 flex flex-col justify-between hover:border-primary transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-outline">{card.num}</span>
                  <div className="w-9 h-9 rounded-lg bg-primary-container text-tertiary-fixed flex items-center justify-center">
                    <Icon className="w-5 h-5" />
                  </div>
                </div>
                <h2 className="font-display text-xl font-bold text-primary">{card.title}</h2>
                <p className="text-sm text-on-surface-variant leading-relaxed">{card.desc}</p>
              </div>
              <div className="mt-6 pt-4 border-t border-outline-variant/30 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => handleOpen(card.path)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container transition-colors cursor-pointer"
                >
                  <span>{requiresSignIn ? t.servicesPage.signInToOpen : t.servicesPage.openModule}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

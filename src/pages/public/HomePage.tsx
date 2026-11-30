import React, { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  FileText,
  Landmark,
  Phone,
  Radar,
  Receipt,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';

interface HomePageProps {
  onNavigate: (path: string) => void;
  embeddedInDashboard?: boolean;
}

export function HomePage({ onNavigate, embeddedInDashboard = false }: HomePageProps) {
  const { t } = useLanguage();
  const { isAuthenticated } = useAuth();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroImgError, setHeroImgError] = useState(false);
  const [dirImgError, setDirImgError] = useState(false);

  const cardIcons = [AlertTriangle, Receipt, FileText, ShieldCheck];

  const handleServiceAction = (path: string) => {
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
          ? 'w-full'
          : 'w-full pb-[calc(2rem+env(safe-area-inset-bottom))]'
      }
    >
      {/* 1. Hero Section */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-10 pb-14 lg:pt-14 lg:pb-16">
        <div className="max-w-3xl space-y-5">
          <div className="text-xs font-semibold tracking-wide text-secondary">
            {t.hero.kicker}
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-primary leading-[1.12] [text-wrap:balance]">
            {t.hero.title}
          </h1>
          <p className="text-base sm:text-lg text-on-surface-variant leading-relaxed max-w-2xl">
            {t.hero.subtitle}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('/services')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>{t.hero.primaryCta}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/track')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-primary text-sm font-semibold hover:bg-surface-container transition-colors cursor-pointer whitespace-nowrap"
            >
              <Radar className="w-4 h-4" />
              <span>{t.hero.secondaryCta}</span>
            </button>
          </div>
        </div>

        {/* Hero Editorial Image */}
        <div className="mt-8 rounded-xl overflow-hidden border border-outline-variant/60 bg-surface-container-low">
          {!heroImgError ? (
            <div className="relative aspect-[16/9] max-h-[500px] w-full overflow-hidden">
              <img
                src="/src/assets/images/hero_civic_desk_1795974257562.jpg"
                alt={t.hero.captionTitle}
                referrerPolicy="no-referrer"
                onError={() => setHeroImgError(true)}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-4 sm:p-6 text-white">
                <div className="text-xs font-semibold text-tertiary-fixed">{t.hero.captionTitle}</div>
                <div className="text-sm sm:text-base text-white/90 mt-0.5">{t.hero.captionText}</div>
              </div>
            </div>
          ) : (
            <div className="aspect-[16/9] max-h-[420px] w-full flex flex-col items-center justify-center p-8 bg-surface-container text-center">
              <Landmark className="w-12 h-12 text-primary mb-3" />
              <div className="font-display text-lg font-bold text-primary">{t.hero.captionTitle}</div>
              <div className="text-sm text-on-surface-variant mt-1 max-w-md">{t.hero.captionText}</div>
            </div>
          )}
        </div>
      </section>

      {/* 2. Four Ways JANSETU Assists You */}
      <section className="border-t border-outline-variant/40 bg-surface-container-low/60 py-14">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
          <div className="mb-8">
            <div className="text-xs font-semibold text-secondary">{t.fourWays.kicker}</div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-primary mt-1">
              {t.fourWays.title}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {t.fourWays.cards.map((card, idx) => {
              const Icon = cardIcons[idx] || FileText;
              return (
                <div
                  key={card.num}
                  className="bg-surface-container-lowest rounded-lg border border-outline-variant/60 p-6 flex flex-col justify-between hover:border-primary transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-outline mb-4">
                      <span className="font-mono text-primary">{card.num}</span>
                      <Icon className="w-5 h-5 text-primary" />
                    </div>
                    <h3 className="font-display text-lg font-bold text-primary">{card.title}</h3>
                    <p className="text-sm text-on-surface-variant leading-relaxed mt-2">{card.desc}</p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-outline-variant/30">
                    <button
                      type="button"
                      onClick={() => handleServiceAction(card.path)}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-secondary hover:text-on-secondary-container cursor-pointer"
                    >
                      <span>{card.cta}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. How It Works (3 Steps) */}
      <section className="border-t border-outline-variant/40 py-14">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
          <div className="mb-8">
            <div className="text-xs font-semibold text-secondary">{t.howItWorks.kicker}</div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-primary mt-1">
              {t.howItWorks.title}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {t.howItWorks.steps.map((step) => (
              <div
                key={step.num}
                className="bg-surface-container-low rounded-lg border border-outline-variant/50 p-6 space-y-3"
              >
                <div className="font-mono text-2xl font-bold text-secondary tabular-nums">{step.num}</div>
                <h3 className="font-display text-lg font-bold text-primary">{step.title}</h3>
                <p className="text-sm text-on-surface-variant leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Essential Civic Directory */}
      <section className="border-t border-outline-variant/40 bg-surface-container-low/60 py-14">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 space-y-8">
          <div className="rounded-xl overflow-hidden border border-outline-variant/60 bg-surface-container-lowest">
            {!dirImgError ? (
              <div className="aspect-[16/9] max-h-[340px] w-full overflow-hidden">
                <img
                  src="/src/assets/images/civic_directory_community_1795974258239.jpg"
                  alt={t.directory.title}
                  referrerPolicy="no-referrer"
                  onError={() => setDirImgError(true)}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <div className="h-44 flex items-center justify-center bg-surface-container">
                <Phone className="w-10 h-10 text-primary" />
              </div>
            )}
            <div className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-t border-outline-variant/40">
              <div>
                <div className="text-xs font-semibold text-secondary">{t.directory.kicker}</div>
                <h2 className="font-display text-2xl font-bold text-primary mt-1">{t.directory.title}</h2>
                <p className="text-sm text-on-surface-variant mt-1 max-w-2xl">{t.directory.subtitle}</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {t.directory.items.map((item) => (
              <div
                key={item.title}
                className="bg-surface-container-lowest rounded-lg border border-outline-variant/60 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <h3 className="font-display text-base font-bold text-primary">{item.title}</h3>
                  <p className="text-sm text-on-surface-variant mt-1">{item.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(item.path)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-outline-variant text-primary text-sm font-semibold hover:bg-surface-container transition-colors shrink-0 cursor-pointer"
                >
                  <span>{item.action}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {t.directory.safeguards.map((item) => (
              <div
                key={item.title}
                className="bg-surface-container-lowest rounded-lg border border-outline-variant/50 p-4 space-y-1.5"
              >
                <h4 className="font-display text-sm font-bold text-primary">{item.title}</h4>
                <p className="text-xs text-on-surface-variant leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Frequently Asked Questions */}
      <section className="border-t border-outline-variant/40 py-14">
        <div className="max-w-[900px] mx-auto px-4 sm:px-6">
          <div className="mb-8">
            <div className="text-xs font-semibold text-secondary">{t.faq.kicker}</div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-primary mt-1">
              {t.faq.title}
            </h2>
          </div>

          <div className="divide-y divide-outline-variant/50 border border-outline-variant/60 rounded-lg bg-surface-container-lowest overflow-hidden">
            {t.faq.items.map((item, index) => {
              const isOpen = openFaq === index;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : index)}
                    aria-expanded={isOpen}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-surface-container-low/60 transition-colors cursor-pointer"
                  >
                    <span className="font-display text-base font-semibold text-primary">{item.q}</span>
                    <ChevronDown
                      className={`w-5 h-5 text-outline shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-primary' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-on-surface-variant leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}

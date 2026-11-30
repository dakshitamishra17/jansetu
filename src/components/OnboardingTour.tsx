import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BellRing,
  CheckCircle2,
  LayoutGrid,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface OnboardingTourProps {
  open: boolean;
  onClose: () => void;
  onNavigate?: (path: string) => void;
}

const STEP_ICONS = [LayoutGrid, AlertTriangle, BellRing, ShieldCheck];
const STEP_ROUTES = ['/dashboard', '/dashboard/complaints', '/dashboard/bills', '/dashboard/schemes'];

export function OnboardingTour({ open, onClose, onNavigate }: OnboardingTourProps) {
  const { t } = useLanguage();
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setStepIndex(0);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const steps = t.onboarding.steps;
  const total = steps.length;
  const current = steps[stepIndex] || steps[0];
  const Icon = STEP_ICONS[stepIndex] || LayoutGrid;
  const isLast = stepIndex >= total - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-tour-title"
      className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg rounded-xl bg-surface-container-lowest border border-outline-variant shadow-2xl overflow-hidden">
        {/* Top bar */}
        <div className="px-5 py-4 bg-primary text-on-primary flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-tertiary-fixed">
              {t.onboarding.title} · {t.onboarding.stepLabel} {stepIndex + 1}/{total}
            </div>
            <h2 id="onboarding-tour-title" className="font-display text-lg font-bold mt-0.5">
              {current.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.onboarding.skipBtn}
            className="p-1.5 rounded-lg text-primary-fixed hover:bg-primary-container cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Progress Strip */}
        <div className="px-5 pt-4 flex items-center gap-2">
          {steps.map((st, idx) => (
            <button
              key={st.title}
              type="button"
              onClick={() => setStepIndex(idx)}
              aria-label={`${t.onboarding.stepLabel} ${idx + 1}: ${st.title}`}
              className={`h-2 flex-1 rounded-full transition-colors cursor-pointer ${
                idx <= stepIndex ? 'bg-primary' : 'bg-surface-container-high'
              }`}
            />
          ))}
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-lg bg-primary/10 text-primary flex items-center justify-center border border-primary/20 shrink-0">
              <Icon className="w-5 h-5" />
            </div>
            <p className="text-sm text-on-surface-variant leading-relaxed">{current.body}</p>
          </div>

          {onNavigate && (
            <button
              type="button"
              onClick={() => {
                const target = STEP_ROUTES[stepIndex];
                onClose();
                if (target) onNavigate(target);
              }}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              {current.title} →
            </button>
          )}

          <div className="pt-3 border-t border-outline-variant/40 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-semibold text-on-surface-variant hover:text-primary cursor-pointer"
            >
              {t.onboarding.skipBtn}
            </button>

            <div className="flex items-center gap-2">
              {stepIndex > 0 && (
                <button
                  type="button"
                  onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-outline-variant text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{t.onboarding.backBtn}</span>
                </button>
              )}

              {!isLast ? (
                <button
                  type="button"
                  onClick={() => setStepIndex((i) => Math.min(total - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container cursor-pointer"
                >
                  <span>{t.onboarding.nextBtn}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-secondary text-on-secondary text-xs font-semibold hover:bg-secondary/90 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{t.onboarding.finishBtn}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import React from 'react';
import { Check, Circle } from 'lucide-react';
import type { Language } from '../types';

interface PasswordStrengthMeterProps {
  password: string;
  lang: Language;
}

export function evaluatePasswordStrength(password: string) {
  const checks = {
    length: password.length >= 8,
    mixedCase: /[a-z]/.test(password) && /[A-Z]/.test(password),
    number: /\d/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };
  const score = Object.values(checks).filter(Boolean).length;
  return { checks, score };
}

export function PasswordStrengthMeter({ password, lang }: PasswordStrengthMeterProps) {
  if (!password) return null;

  const { checks, score } = evaluatePasswordStrength(password);

  const label =
    score <= 1
      ? { en: 'Weak', hi: 'कमज़ोर', textClass: 'text-error', barClass: 'bg-error' }
      : score === 2
      ? { en: 'Fair', hi: 'सामान्य', textClass: 'text-secondary', barClass: 'bg-secondary' }
      : score === 3
      ? { en: 'Good', hi: 'अच्छा', textClass: 'text-primary', barClass: 'bg-primary/80' }
      : { en: 'Strong', hi: 'मज़बूत', textClass: 'text-primary', barClass: 'bg-primary' };

  const criteria = [
    { ok: checks.length, en: '8+ chars', hi: '8+ अक्षर' },
    { ok: checks.mixedCase, en: 'Upper & lower', hi: 'बड़े व छोटे अक्षर' },
    { ok: checks.number, en: 'Number', hi: 'अंक' },
    { ok: checks.special, en: 'Symbol', hi: 'विशेष चिह्न' },
  ];

  return (
    <div className="mt-2 space-y-1.5" aria-live="polite">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-on-surface-variant font-medium">
          {lang === 'hi' ? 'पासवर्ड मजबूती:' : 'Password strength:'}
        </span>
        <span className={`font-bold ${label.textClass}`}>
          {lang === 'hi' ? label.hi : label.en}
        </span>
      </div>
      <div className="grid grid-cols-4 gap-1" role="progressbar" aria-valuenow={score} aria-valuemin={0} aria-valuemax={4}>
        {[1, 2, 3, 4].map((step) => (
          <div
            key={step}
            className={`h-1.5 rounded-full transition-colors ${
              score >= step ? label.barClass : 'bg-surface-container-high'
            }`}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-on-surface-variant">
        {criteria.map((c) => (
          <span
            key={c.en}
            className={`inline-flex items-center gap-1 ${c.ok ? 'text-primary font-semibold' : 'text-outline'}`}
          >
            {c.ok ? <Check className="w-3 h-3" /> : <Circle className="w-2.5 h-2.5" />}
            <span>{lang === 'hi' ? c.hi : c.en}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

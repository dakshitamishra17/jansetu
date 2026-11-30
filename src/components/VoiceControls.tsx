import React from 'react';
import { Mic, MicOff, Square, Volume2 } from 'lucide-react';
import { useReadAloud, useVoiceDictation } from '../hooks/useWebSpeech';
import type { Language } from '../types';

interface VoiceMicButtonProps {
  lang: Language;
  onTranscript: (spokenText: string) => void;
  label?: string;
  compact?: boolean;
  className?: string;
}

export function VoiceMicButton({
  lang,
  onTranscript,
  label,
  compact = false,
  className = '',
}: VoiceMicButtonProps) {
  const { isSupported, isListening, error, toggleListening } = useVoiceDictation({
    lang,
    onTranscript,
  });

  if (!isSupported) {
    return (
      <span
        className={`inline-flex items-center text-[11px] text-on-surface-variant ${className}`}
        role="status"
      >
        {compact
          ? lang === 'hi'
            ? 'वॉइस उपलब्ध नहीं'
            : 'Voice unsupported'
          : lang === 'hi'
          ? 'इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है।'
          : 'Voice input is not supported in this browser.'}
      </span>
    );
  }

  const defaultLabel = isListening
    ? lang === 'hi'
      ? 'सुन रहा है...'
      : 'Listening...'
    : label || (lang === 'hi' ? 'बोलकर लिखें' : 'Voice Input');

  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <button
        type="button"
        onClick={toggleListening}
        aria-pressed={isListening}
        aria-label={defaultLabel}
        title={defaultLabel}
        className={`inline-flex items-center gap-1.5 rounded-lg border font-semibold transition-colors cursor-pointer ${
          compact ? 'px-2 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
        } ${
          isListening
            ? 'bg-secondary text-on-secondary border-secondary animate-pulse'
            : 'bg-surface-container-lowest text-primary border-outline-variant/80 hover:bg-surface-container'
        }`}
      >
        {isListening ? (
          <MicOff className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Mic className="w-3.5 h-3.5 shrink-0" />
        )}
        {!compact && <span>{defaultLabel}</span>}
      </button>
      {error && !compact && (
        <span className="text-[11px] text-error font-medium" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}

interface ReadAloudButtonProps {
  lang: Language;
  text: string;
  compact?: boolean;
  className?: string;
}

export function ReadAloudButton({
  lang,
  text,
  compact = false,
  className = '',
}: ReadAloudButtonProps) {
  const { isSupported, isSpeaking, toggleSpeak } = useReadAloud({ lang, text });

  if (!isSupported) {
    return (
      <span
        className={`inline-flex items-center text-[11px] text-on-surface-variant ${className}`}
        role="status"
      >
        {lang === 'hi'
          ? 'इस ब्राउज़र में पढ़कर सुनाने की सुविधा उपलब्ध नहीं है।'
          : 'Read aloud is not supported in this browser.'}
      </span>
    );
  }

  const label = isSpeaking
    ? lang === 'hi'
      ? 'पढ़ना रोकें'
      : 'Stop reading'
    : lang === 'hi'
    ? 'पढ़कर सुनाएं'
    : 'Read aloud';

  return (
    <button
      type="button"
      onClick={toggleSpeak}
      aria-pressed={isSpeaking}
      aria-label={label}
      className={`inline-flex items-center gap-1.5 rounded-lg border font-semibold transition-colors cursor-pointer ${
        compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
      } ${
        isSpeaking
          ? 'bg-secondary text-on-secondary border-secondary'
          : 'bg-surface-container-lowest text-primary border-outline-variant/80 hover:bg-surface-container'
      } ${className}`}
    >
      {isSpeaking ? (
        <Square className="w-3 h-3 shrink-0 fill-current" />
      ) : (
        <Volume2 className="w-3.5 h-3.5 shrink-0" />
      )}
      <span>{label}</span>
    </button>
  );
}

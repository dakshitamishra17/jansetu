import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Loader2,
  MessageSquareText,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { VoiceMicButton } from './VoiceControls';
import type { AssistantMessage, AssistantSourceItem } from '../types';

interface AssistantWidgetProps {
  onNavigate: (path: string) => void;
}

export function AssistantWidget({ onNavigate }: AssistantWidgetProps) {
  const { lang } = useLanguage();
  const { authFetch } = useAuth();

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);

  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages, sending]);

  const starterPrompts =
    lang === 'hi'
      ? [
          'मेरी शिकायतों की स्थिति और SLA समय-सीमा क्या है?',
          'मेरे सहेजे गए बिल और उनकी देय तिथियां बताएं।',
          'किसानों या सौर ऊर्जा के लिए कौन सी योजनाएं उपलब्ध हैं?',
          'मेरी सहेजी गई चेकलिस्ट में क्या बाकी है?',
        ]
      : [
          'What is the status and SLA of my complaints?',
          'Summarize my saved bills and due dates.',
          'Which schemes cover rooftop solar or farmers?',
          'What items are pending in my saved checklists?',
        ];

  const handleSourceClick = (src: AssistantSourceItem) => {
    setOpen(false);
    if (src.kind === 'complaint') {
      onNavigate(`/dashboard/complaints?id=${encodeURIComponent(src.id)}`);
    } else if (src.kind === 'bill' || src.kind === 'comparison') {
      onNavigate(`/dashboard/bills?id=${encodeURIComponent(src.id)}`);
    } else if (src.kind === 'document') {
      onNavigate(`/dashboard/documents?id=${encodeURIComponent(src.id)}`);
    } else {
      onNavigate('/dashboard/schemes');
    }
  };

  const sendQuestion = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (q.length < 2 || sending) return;

    setError(null);
    const userMsg: AssistantMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: q,
    };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setSending(true);

    try {
      const historyPayload = nextMessages.slice(-6).map((m) => ({
        role: m.role,
        text: m.text,
      }));
      const res = await authFetch('/api/assistant/chat', {
        method: 'POST',
        body: JSON.stringify({
          question: q,
          language: lang,
          history: historyPayload,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Assistant request failed.');
      }

      const assistantMsg: AssistantMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: data.answer,
        uncertain: Boolean(data.uncertain),
        sourcesUsed: Array.isArray(data.sourcesUsed) ? data.sourcesUsed : [],
        disclaimer: data.disclaimer || 'AI suggestion, verify before use',
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'hi'
          ? 'सहायक से उत्तर प्राप्त नहीं हो सका।'
          : 'Unable to reach JANSETU Assistant.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {/* Floating Chat Launcher Button */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={lang === 'hi' ? 'जनसेतु सहायक खोलें' : 'Open JANSETU Assistant'}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 px-4 py-3 rounded-full bg-primary text-on-primary shadow-lg border border-primary-container hover:bg-primary-container transition-all cursor-pointer"
        >
          <MessageSquareText className="w-5 h-5 text-tertiary-fixed shrink-0" />
          <span className="text-sm font-semibold">
            {lang === 'hi' ? 'जनसेतु सहायक' : 'JANSETU Assistant'}
          </span>
        </button>
      )}

      {/* Assistant Drawer / Panel */}
      {open && (
        <section
          role="dialog"
          aria-modal="false"
          aria-label={lang === 'hi' ? 'जनसेतु सहायक चैट' : 'JANSETU Assistant Chat'}
          className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] sm:w-[420px] max-h-[82vh] flex flex-col rounded-xl bg-surface-container-lowest border border-outline-variant shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-primary text-on-primary flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-primary-container text-tertiary-fixed flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-sm font-bold leading-tight truncate">
                  {lang === 'hi' ? 'जनसेतु सहायक' : 'JANSETU Assistant'}
                </h2>
                <p className="text-[11px] text-primary-fixed truncate">
                  {lang === 'hi'
                    ? 'केवल आपके रिकॉर्ड व 16 योजनाओं पर आधारित'
                    : 'Grounded in your records & 16-scheme dataset'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={lang === 'hi' ? 'सहायक बंद करें' : 'Close assistant'}
              className="p-1.5 rounded-lg text-primary-fixed hover:bg-primary-container cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Mandatory AI Notice */}
          <div className="px-4 py-2 bg-tertiary-fixed/40 border-b border-outline-variant/50 flex items-center gap-2 text-[11px] font-semibold text-on-tertiary-fixed-variant shrink-0">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>
              {lang === 'hi'
                ? 'AI सुझाव, उपयोग से पहले सत्यापित करें (AI suggestion, verify before use)'
                : 'AI suggestion, verify before use'}
            </span>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-surface">
            {messages.length === 0 ? (
              <div className="space-y-3">
                <div className="p-3.5 rounded-lg bg-surface-container-low border border-outline-variant/40 text-xs text-on-surface-variant leading-relaxed">
                  {lang === 'hi'
                    ? 'मैं केवल आपकी दर्ज शिकायतों, सहेजे गए बिलों/दस्तावेज़ों, सहेजी गई योजनाओं और जनसेतु के 16-योजना डेटासेट के आधार पर उत्तर देता हूँ। यदि जानकारी उपलब्ध नहीं है, तो मैं स्पष्ट रूप से बताऊँगा।'
                    : 'I answer strictly using your own complaints, saved bills/documents, saved schemes, and the 16-scheme JANSETU dataset. If something is missing from those records, I will say "I don\'t know".'}
                </div>
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-outline">
                    {lang === 'hi' ? 'सुझाए गए प्रश्न' : 'Try asking'}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {starterPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => sendQuestion(prompt)}
                        className="text-left px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/60 hover:border-primary text-xs font-medium text-primary cursor-pointer transition-colors"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[92%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-lowest border border-outline-variant/60 text-on-surface'
                    }`}
                  >
                    {msg.role === 'assistant' && (
                      <div className="mb-1.5 pb-1 border-b border-outline-variant/30 flex items-center justify-between gap-2 text-[10px] font-semibold text-secondary">
                        <span>
                          {lang === 'hi'
                            ? 'AI सुझाव, उपयोग से पहले सत्यापित करें'
                            : 'AI suggestion, verify before use'}
                        </span>
                        {msg.uncertain && (
                          <span className="inline-flex items-center gap-0.5 text-error">
                            <AlertTriangle className="w-3 h-3" />
                            <span>{lang === 'hi' ? 'अनिश्चित' : 'Uncertain'}</span>
                          </span>
                        )}
                      </div>
                    )}
                    <div>{msg.text}</div>

                    {msg.role === 'assistant' &&
                      msg.sourcesUsed &&
                      msg.sourcesUsed.length > 0 && (
                        <div className="mt-2.5 pt-2 border-t border-outline-variant/30 space-y-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-outline">
                            {lang === 'hi' ? 'उपयोग किए गए रिकॉर्ड:' : 'Records used:'}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {msg.sourcesUsed.map((src) => (
                              <button
                                key={src.sourceKey}
                                type="button"
                                onClick={() => handleSourceClick(src)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-container text-[11px] font-semibold text-primary border border-outline-variant/50 hover:border-primary cursor-pointer"
                              >
                                <span className="truncate max-w-[200px]">{src.label}</span>
                                <ArrowUpRight className="w-3 h-3 shrink-0" />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                  </div>
                </div>
              ))
            )}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-on-surface-variant p-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                <span>
                  {lang === 'hi' ? 'आपके रिकॉर्ड की जांच हो रही है...' : 'Checking your records...'}
                </span>
              </div>
            )}

            {error && (
              <div className="p-2.5 rounded-lg bg-error-container/50 border border-error/30 text-xs text-on-error-container">
                {error}
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion(input);
            }}
            className="p-3 border-t border-outline-variant/40 bg-surface-container-low space-y-2 shrink-0"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  lang === 'hi'
                    ? 'अपनी शिकायतों, बिलों या योजनाओं के बारे में पूछें...'
                    : 'Ask about your complaints, bills, or schemes...'
                }
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/70 text-xs focus:outline-none focus:border-primary"
              />
              <VoiceMicButton
                lang={lang}
                compact
                onTranscript={(spoken) =>
                  setInput((prev) => (prev ? `${prev.trim()} ${spoken}` : spoken))
                }
              />
              <button
                type="submit"
                disabled={sending || input.trim().length < 2}
                aria-label={lang === 'hi' ? 'भेजें' : 'Send'}
                className="p-2 rounded-lg bg-primary text-on-primary hover:bg-primary-container disabled:opacity-50 cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </section>
      )}
    </>
  );
}

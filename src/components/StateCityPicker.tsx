import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Loader2, MapPin, Search, X } from 'lucide-react';
import {
  INDIA_LOCATIONS,
  findIndianState,
  type IndiaLocationEntry,
} from '../constants/indiaLocations';
import { useLanguage } from '../context/LanguageContext';

const BADGE_CLASS_MAP: Record<string, string> = {
  '#1F4E3D': 'bg-[#1F4E3D]',
  '#9A4A2E': 'bg-[#9A4A2E]',
  '#2D5F4C': 'bg-[#2D5F4C]',
  '#4D5E2A': 'bg-[#4D5E2A]',
  '#2B5B6C': 'bg-[#2B5B6C]',
  '#6D4C3D': 'bg-[#6D4C3D]',
  '#8A5A2B': 'bg-[#8A5A2B]',
};

interface StateCityPickerProps {
  selectedState: string | null;
  selectedCity: string;
  onSelectLocation: (state: string | null, city: string) => void | Promise<void>;
  saving?: boolean;
  error?: string | null;
  compactHeader?: boolean;
  allowClear?: boolean;
  defaultOpen?: boolean;
  onDone?: () => void;
}

export function StateCityPicker({
  selectedState,
  selectedCity,
  onSelectLocation,
  saving = false,
  error = null,
  compactHeader = false,
  allowClear = true,
  defaultOpen,
  onDone,
}: StateCityPickerProps) {
  const { t } = useLanguage();
  const [isOpen, setIsOpen] = useState<boolean>(
    defaultOpen !== undefined ? defaultOpen : !selectedState
  );
  const [activeStateEntry, setActiveStateEntry] = useState<IndiaLocationEntry | null>(() =>
    findIndianState(selectedState) ?? null
  );
  const [step, setStep] = useState<'states' | 'cities'>('states');
  const [filterText, setFilterText] = useState('');

  const normalizedFilter = filterText.trim().toLowerCase();

  const filteredStates = useMemo(() => {
    return INDIA_LOCATIONS.filter(
      (loc) =>
        loc.kind === 'state' &&
        (!normalizedFilter ||
          loc.name.toLowerCase().includes(normalizedFilter) ||
          loc.code.toLowerCase().includes(normalizedFilter))
    );
  }, [normalizedFilter]);

  const filteredUts = useMemo(() => {
    return INDIA_LOCATIONS.filter(
      (loc) =>
        loc.kind === 'ut' &&
        (!normalizedFilter ||
          loc.name.toLowerCase().includes(normalizedFilter) ||
          loc.code.toLowerCase().includes(normalizedFilter))
    );
  }, [normalizedFilter]);

  const handleStateClick = (loc: IndiaLocationEntry) => {
    setActiveStateEntry(loc);
    setStep('cities');
  };

  const handleCityPick = async (cityName: string) => {
    if (!activeStateEntry) return;
    await onSelectLocation(activeStateEntry.name, cityName);
    setIsOpen(false);
    setStep('states');
    onDone?.();
  };

  const handleClear = async () => {
    setActiveStateEntry(null);
    setStep('states');
    await onSelectLocation(null, '');
    setIsOpen(true);
  };

  const selectedEntry = findIndianState(selectedState);

  const renderStateCard = (loc: IndiaLocationEntry) => {
    const isCurrent = selectedState?.toLowerCase() === loc.name.toLowerCase();
    const badgeBg = BADGE_CLASS_MAP[loc.color] || 'bg-primary';
    return (
      <button
        key={loc.code + loc.name}
        type="button"
        disabled={saving}
        onClick={() => handleStateClick(loc)}
        className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-left transition-colors cursor-pointer disabled:opacity-50 ${
          isCurrent
            ? 'bg-primary/10 border-primary text-primary'
            : 'bg-surface-container-lowest border-outline-variant/60 hover:border-primary text-on-surface'
        }`}
      >
        <span
          className={`w-9 h-9 rounded-full ${badgeBg} text-white font-display text-xs font-bold flex items-center justify-center shrink-0 tracking-wide`}
          aria-hidden="true"
        >
          {loc.code}
        </span>
        <span className="text-xs font-semibold leading-snug line-clamp-2 flex-1">
          {loc.name}
        </span>
      </button>
    );
  };

  return (
    <div className="space-y-3">
      {/* Your Location Chip */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-lg bg-surface-container-lowest border border-outline-variant/60">
        <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
          <MapPin className="w-4 h-4 text-secondary shrink-0" />
          <span className="text-xs font-semibold text-outline">
            {t.searchPage.yourLocationLabel}:
          </span>
          {selectedState ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/25 text-xs font-bold text-primary">
              {selectedEntry && (
                <span
                  className={`w-4 h-4 rounded-full ${
                    BADGE_CLASS_MAP[selectedEntry.color] || 'bg-primary'
                  } text-white text-[9px] font-bold inline-flex items-center justify-center shrink-0`}
                  aria-hidden="true"
                >
                  {selectedEntry.code}
                </span>
              )}
              <span>
                {selectedState}
                {selectedCity ? ` · ${selectedCity}` : ''}
              </span>
            </span>
          ) : (
            <span className="text-xs text-on-surface-variant">{t.searchPage.locationNotSet}</span>
          )}
          {saving && (
            <span className="inline-flex items-center gap-1 text-[11px] text-primary font-semibold">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>{t.searchPage.savingLocation}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {selectedState && allowClear && (
            <button
              type="button"
              disabled={saving}
              onClick={handleClear}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-outline-variant/70 text-xs font-semibold text-on-surface-variant hover:text-error hover:border-error/40 cursor-pointer disabled:opacity-50"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t.searchPage.clearLocationBtn}</span>
            </button>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={() => {
              setIsOpen((prev) => !prev);
              setStep('states');
            }}
            className="px-3 py-1 rounded-lg bg-surface-container border border-outline-variant text-xs font-semibold text-primary hover:bg-surface-container-high cursor-pointer disabled:opacity-50"
          >
            {isOpen ? t.searchPage.closePickerBtn : t.searchPage.changeBtn}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-xs font-semibold text-error">
          {error}
        </p>
      )}

      {/* Expandable Picker Body */}
      {isOpen && (
        <div
          className={`rounded-lg border border-outline-variant/60 bg-surface-container-low ${
            compactHeader ? 'p-3.5' : 'p-4'
          } space-y-4`}
        >
          {step === 'states' ? (
            <>
              <div className="relative max-w-sm">
                <Search className="w-3.5 h-3.5 text-outline absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder={t.searchPage.filterStatesPlaceholder}
                  className="w-full pl-8 pr-8 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/70 text-xs text-on-surface focus:outline-none focus:border-primary"
                />
                {filterText && (
                  <button
                    type="button"
                    onClick={() => setFilterText('')}
                    aria-label={t.searchPage.clearBtn}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-outline hover:text-primary cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {filteredStates.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-outline">
                    {t.searchPage.statesLabel}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                    {filteredStates.map(renderStateCard)}
                  </div>
                </div>
              )}

              {filteredUts.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-outline">
                    {t.searchPage.utsLabel}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                    {filteredUts.map(renderStateCard)}
                  </div>
                </div>
              )}
            </>
          ) : (
            activeStateEntry && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-8 h-8 rounded-full ${
                        BADGE_CLASS_MAP[activeStateEntry.color] || 'bg-primary'
                      } text-white text-xs font-bold flex items-center justify-center shrink-0`}
                      aria-hidden="true"
                    >
                      {activeStateEntry.code}
                    </span>
                    <div>
                      <div className="text-xs text-outline">{t.searchPage.pickCityPrompt}</div>
                      <div className="font-display text-base font-bold text-primary">
                        {activeStateEntry.name}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setStep('states')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs font-semibold text-primary hover:bg-surface-container cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>{t.searchPage.backToStatesBtn}</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {activeStateEntry.cities.map((cityName) => {
                    const isCityActive =
                      selectedState?.toLowerCase() === activeStateEntry.name.toLowerCase() &&
                      selectedCity.toLowerCase() === cityName.toLowerCase();
                    return (
                      <button
                        key={cityName}
                        type="button"
                        disabled={saving}
                        onClick={() => handleCityPick(cityName)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                          isCityActive
                            ? 'bg-primary text-on-primary border-primary'
                            : 'bg-surface-container-lowest border-outline-variant/70 text-primary hover:border-primary hover:bg-surface-container'
                        }`}
                      >
                        {isCityActive && <Check className="w-3.5 h-3.5" />}
                        <span>{cityName}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleCityPick('')}
                    className="px-3.5 py-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest text-xs font-semibold text-on-surface-variant hover:text-primary hover:border-primary cursor-pointer disabled:opacity-50"
                  >
                    {t.searchPage.skipCityBtn}
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

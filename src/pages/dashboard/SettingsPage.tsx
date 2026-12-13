import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, MapPin, Save, Trash2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { StateCityPicker } from '../../components/StateCityPicker';
import type { DashboardResponse, Language } from '../../types';

interface SettingsPageProps {
  onNavigate?: (path: string) => void;
  dashboardStats?: DashboardResponse['stats'] | null;
}

export function SettingsPage({ onNavigate, dashboardStats = null }: SettingsPageProps) {
  const { lang, t } = useLanguage();
  const { user, updateProfile, updateLocation, deleteAccount } = useAuth();
  const isOnline = useOnlineStatus();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [ward, setWard] = useState(user?.ward || '');
  const [city, setCity] = useState(user?.city || '');
  const [preferredLanguage, setPreferredLanguage] = useState<Language>(
    user?.preferredLanguage || lang
  );
  const [reducedMotion, setReducedMotion] = useState<boolean>(user?.reducedMotion ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const [savingLocation, setSavingLocation] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setCity(user?.city || '');
  }, [user?.city]);

  const handleLocationSave = async (nextState: string | null, nextCity: string) => {
    setSavingLocation(true);
    setLocationError(null);
    try {
      const updated = await updateLocation(nextState, nextCity || null);
      setCity(updated.city || '');
    } catch (err) {
      setLocationError(err instanceof Error ? err.message : 'Unable to save location.');
    } finally {
      setSavingLocation(false);
    }
  };

  const profileChecks = [
    {
      label: lang === 'hi' ? 'नाम और ईमेल सत्यापित' : 'Account Name & Email',
      done: Boolean(user?.name && user?.email),
    },
    {
      label: lang === 'hi' ? 'वार्ड / मोहल्ला दर्ज' : 'Ward / Locality Configured',
      done: Boolean(user?.ward),
    },
    {
      label: lang === 'hi' ? 'राज्य / शहर दर्ज' : 'State / City Configured',
      done: Boolean(user?.state || user?.city),
    },
    {
      label: lang === 'hi' ? 'योजना या शिकायत सहेजी गई' : 'Saved Scheme or Filing',
      done: Boolean(
        dashboardStats && (dashboardStats.savedSchemes > 0 || dashboardStats.totalComplaints > 0)
      ),
    },
  ];
  const completedChecks = profileChecks.filter((c) => c.done).length;
  const profilePercent = Math.round((completedChecks / profileChecks.length) * 100);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(false);
    try {
      await updateProfile({ name, phone, ward, city, preferredLanguage, reducedMotion });
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteAccount();
      onNavigate?.('/');
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete account.');
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-[760px] space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-primary">{t.settingsPage.title}</h1>
        <p className="text-sm text-on-surface-variant mt-1">{t.settingsPage.subtitle}</p>
      </div>

      {/* Account Readiness (moved from Overview) */}
      <section className="bg-surface-container-low rounded-lg border border-outline-variant/40 overflow-hidden">
        <div className="p-4 border-b border-outline-variant/30 bg-surface-container flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-primary">
              {t.dashboard.readinessTitle}
            </h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              {t.dashboard.readinessSubtitle}
            </p>
          </div>
          <span className="font-bold text-sm text-primary tabular-nums">{profilePercent}%</span>
        </div>
        <div className="p-4 space-y-3">
          <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all"
              style={{ width: `${profilePercent}%` }}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {profileChecks.map((check) => (
              <div key={check.label} className="flex items-center gap-2">
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${
                    check.done ? 'text-primary' : 'text-outline-variant'
                  }`}
                />
                <span className={check.done ? 'text-on-surface' : 'text-on-surface-variant'}>
                  {check.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Saved State & City Location Card */}
      <section className="bg-surface-container-low rounded-lg border border-outline-variant/50 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <MapPin className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-sm font-bold text-primary">
                {t.locationField.savedLocationLabel}
              </h2>
              <p className="text-xs text-on-surface-variant mt-0.5">
                {user?.state
                  ? `${user.state}${user.city ? ` · ${user.city}` : ''}`
                  : user?.city
                  ? user.city
                  : t.locationField.notSet}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={!isOnline}
            onClick={() => setLocationPickerOpen((v) => !v)}
            className="px-3.5 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-xs font-semibold text-primary hover:border-primary cursor-pointer disabled:opacity-50"
          >
            {locationPickerOpen ? t.searchPage.closePickerBtn : t.locationField.changeBtn}
          </button>
        </div>

        {locationPickerOpen && (
          <StateCityPicker
            selectedState={user?.state ?? null}
            selectedCity={user?.city ?? ''}
            onSelectLocation={handleLocationSave}
            saving={savingLocation}
            error={locationError}
            defaultOpen
            compactHeader
            onDone={() => setLocationPickerOpen(false)}
          />
        )}
      </section>

      <form
        onSubmit={handleSubmit}
        className="bg-surface-container-low rounded-lg border border-outline-variant/50 p-6 space-y-5"
      >
        {error && (
          <div className="p-3 rounded-lg bg-error-container/50 border border-error/30 flex items-center gap-2 text-sm text-on-error-container">
            <AlertCircle className="w-4 h-4 text-error shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="p-3 rounded-lg bg-primary/10 border border-primary/25 flex items-center gap-2 text-sm text-primary font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{t.settingsPage.savedSuccess}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-primary mb-1.5">
              {t.authPage.nameLabel}
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-primary mb-1.5">
              {t.authPage.emailLabel}
            </label>
            <input
              type="email"
              readOnly
              value={user?.email || ''}
              className="w-full px-3.5 py-2 rounded-lg bg-surface-container border border-outline-variant/50 text-sm text-on-surface-variant"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-primary mb-1.5">
              {t.authPage.wardLabel}
            </label>
            <input
              type="text"
              maxLength={120}
              value={ward}
              onChange={(e) => setWard(e.target.value)}
              placeholder={t.authPage.wardPlaceholder}
              className="w-full px-3.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-primary mb-1.5">
              {t.authPage.cityLabel}
            </label>
            <input
              type="text"
              maxLength={120}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder={t.authPage.cityPlaceholder}
              className="w-full px-3.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-primary mb-1.5">
            {lang === 'hi' ? 'फ़ोन नंबर (वैकल्पिक)' : 'Phone Number (Optional)'}
          </label>
          <input
            type="tel"
            maxLength={20}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98XXXXXXXX"
            className="w-full px-3.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-primary mb-1.5">
              {lang === 'hi' ? 'पसंदीदा भाषा' : 'Preferred Language'}
            </label>
            <select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as Language)}
              className="w-full px-3.5 py-2 rounded-lg bg-surface-container-lowest border border-outline-variant/70 text-sm focus:outline-none focus:border-primary"
            >
              <option value="en">English (EN)</option>
              <option value="hi">हिंदी (Hindi)</option>
              <option value="mr">मराठी (Marathi)</option>
              <option value="kn">ಕನ್ನಡ (Kannada)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-primary mb-1.5">
              {t.settingsPage.roleLabel}
            </label>
            <input
              type="text"
              readOnly
              value={
                user?.role === 'super_admin'
                  ? lang === 'hi'
                    ? 'सुपर एडमिन'
                    : 'Super Admin'
                  : user?.role === 'officer'
                  ? `${lang === 'hi' ? 'विभाग अधिकारी' : 'Department Officer'}${
                      user.department ? ` (${user.department})` : ''
                    }`
                  : t.dashboard.citizenBadge
              }
              className="w-full px-3.5 py-2 rounded-lg bg-surface-container border border-outline-variant/50 text-sm text-on-surface-variant"
            />
            <p className="text-[11px] text-outline mt-1">{t.settingsPage.roleHelp}</p>
          </div>
        </div>

        {/* Reduced Motion Accessibility Setting */}
        <label className="flex items-start gap-3 p-3.5 rounded-lg bg-surface-container-lowest border border-outline-variant/60 cursor-pointer">
          <input
            type="checkbox"
            checked={reducedMotion}
            onChange={(e) => setReducedMotion(e.target.checked)}
            className="mt-0.5 rounded border-outline-variant text-primary focus:ring-primary"
          />
          <div className="text-xs">
            <div className="font-semibold text-primary">
              {lang === 'hi'
                ? 'कम गति (Reduced Motion) सुगम्यता मोड'
                : 'Enable Reduced Motion (Accessibility)'}
            </div>
            <p className="text-on-surface-variant mt-0.5">
              {lang === 'hi'
                ? 'पूरे पोर्टल में एनीमेशन और ट्रांज़िशन कम करता है।'
                : 'Minimizes UI animations and transitions across JANSETU.'}
            </p>
          </div>
        </label>

        {!isOnline && (
          <div className="p-3 rounded-lg bg-secondary/10 border border-secondary/30 text-xs font-semibold text-secondary">
            {t.offline.readOnlyHint}
          </div>
        )}

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving || !isOnline}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary text-on-primary text-sm font-semibold hover:bg-primary-container disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? t.settingsPage.saving : t.settingsPage.saveBtn}</span>
          </button>
        </div>
      </form>

      {/* Account Deletion */}
      <section className="bg-error-container/25 rounded-lg border border-error/30 p-6 space-y-3">
        <h2 className="font-display text-base font-bold text-error flex items-center gap-2">
          <Trash2 className="w-4 h-4" />
          <span>
            {lang === 'hi' ? 'मेरा खाता और डेटा हटाएं' : 'Delete My Account & Data'}
          </span>
        </h2>
        <p className="text-xs text-on-surface-variant leading-relaxed">
          {lang === 'hi'
            ? 'यह आपकी सभी सहेजी गई शिकायतें, अपलोड किए गए फोटो, बिल, दस्तावेज़ विश्लेषण और योजना बुकमार्क डेटाबेस से स्थायी रूप से हटा देगा।'
            : 'Permanently removes your citizen account along with your complaints, uploaded photos, saved bill/document analyses, and notifications.'}
        </p>

        {deleteError && <p className="text-xs text-error font-semibold">{deleteError}</p>}

        {!confirmDelete ? (
          <button
            type="button"
            disabled={!isOnline}
            onClick={() => setConfirmDelete(true)}
            className="px-4 py-2 rounded-lg border border-error/50 text-xs font-semibold text-error hover:bg-error-container/40 cursor-pointer disabled:opacity-50"
          >
            {lang === 'hi' ? 'खाता हटाने की प्रक्रिया शुरू करें' : 'Delete Account'}
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled={deleting || !isOnline}
              onClick={handleDeleteAccount}
              className="px-4 py-2 rounded-lg bg-error text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {deleting
                ? lang === 'hi'
                  ? 'हटाया जा रहा है...'
                  : 'Deleting...'
                : lang === 'hi'
                ? 'हाँ, मेरा खाता स्थायी रूप से हटाएं'
                : 'Confirm Permanent Deletion'}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="px-4 py-2 rounded-lg border border-outline-variant text-xs font-semibold text-on-surface-variant cursor-pointer"
            >
              {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

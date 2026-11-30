import React from 'react';
import { ArrowRight, Building2, ShieldAlert, User } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

interface SignInRolePickerPageProps {
  onNavigate: (path: string) => void;
}

export function SignInRolePickerPage({ onNavigate }: SignInRolePickerPageProps) {
  const { lang } = useLanguage();

  return (
    <div className="max-w-[820px] mx-auto px-4 sm:px-6 pt-12 pb-[calc(5.5rem+env(safe-area-inset-bottom))] space-y-8">
      <div className="text-center space-y-2 max-w-xl mx-auto">
        <div className="text-xs font-semibold uppercase tracking-wider text-secondary">
          {lang === 'hi' ? 'जनसेतु प्रवेश पोर्टल · प्रोटोटाइप' : 'JANSETU Access Gateway · Prototype'}
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-primary">
          {lang === 'hi' ? 'साइन इन करने के लिए अपनी भूमिका चुनें' : 'Choose How You Want to Sign In'}
        </h1>
        <p className="text-sm sm:text-base text-on-surface-variant">
          {lang === 'hi'
            ? 'नागरिक और विभाग अधिकारी पोर्टल अलग-अलग सुरक्षा इंटरफ़ेस के साथ संचालित होते हैं।'
            : 'Citizens and department officials sign in through separate role-verified interfaces.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Citizen Option */}
        <button
          type="button"
          onClick={() => onNavigate('/auth')}
          className="group text-left bg-surface-container-lowest rounded-xl border-2 border-outline-variant/70 hover:border-primary focus-visible:outline-2 focus-visible:outline-primary p-6 sm:p-7 space-y-4 transition-colors cursor-pointer flex flex-col justify-between"
        >
          <div className="space-y-3">
            <div className="w-12 h-12 rounded-xl bg-primary-fixed text-primary flex items-center justify-center">
              <User className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <div className="text-xs font-semibold uppercase tracking-wide text-secondary">
                {lang === 'hi' ? 'सार्वजनिक नागरिक पोर्टल' : 'Public Citizen Portal'}
              </div>
              <h2 className="font-display text-2xl font-bold text-primary">
                {lang === 'hi' ? 'मैं एक नागरिक हूँ' : 'I am a Citizen'}
              </h2>
            </div>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              {lang === 'hi'
                ? 'नागरिक खाता बनाएं या साइन इन करें, शिकायतें दर्ज व ट्रैक करें, उपयोगिता बिल समझें और योजनाओं की पात्रता जांचें।'
                : 'Sign in or create a citizen account to file and track grievances, interpret utility bills, and save welfare schemes.'}
            </p>
          </div>
          <div className="pt-4 border-t border-outline-variant/40 flex items-center justify-between text-sm font-bold text-primary">
            <span>{lang === 'hi' ? 'नागरिक पोर्टल पर जाएं' : 'Continue to Citizen Portal'}</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </div>
        </button>

        {/* Department Officer Option */}
        <button
          type="button"
          onClick={() => onNavigate('/officer/login')}
          className="group text-left bg-[#122019] text-white rounded-xl border-2 border-[#2a4236] hover:border-tertiary-fixed focus-visible:outline-2 focus-visible:outline-primary p-6 sm:p-7 space-y-4 transition-colors cursor-pointer flex flex-col justify-between"
        >
          <div className="space-y-3">
            <div className="w-12 h-12 rounded-xl bg-[#21382d] text-tertiary-fixed flex items-center justify-center border border-[#3a594a]">
              <Building2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <div className="text-xs font-semibold uppercase tracking-wide text-tertiary-fixed">
                {lang === 'hi' ? 'विभाग अधिकारी पोर्टल (प्रोटोटाइप)' : 'Department Officer Portal (Prototype)'}
              </div>
              <h2 className="font-display text-2xl font-bold text-white">
                {lang === 'hi' ? 'मैं एक विभाग अधिकारी हूँ' : 'I am a Department Officer'}
              </h2>
            </div>
            <p className="text-sm text-[#d1e8d9] leading-relaxed">
              {lang === 'hi'
                ? 'अपने विभाग के साथ अधिकारी साइन इन करें या सुपर एडमिन अनुमोदन के लिए अधिकारी पहुंच अनुरोध जमा करें।'
                : 'Sign in with your assigned department or submit an officer access request for Super Admin approval.'}
            </p>
          </div>
          <div className="pt-4 border-t border-white/15 flex items-center justify-between text-sm font-bold text-tertiary-fixed">
            <span>{lang === 'hi' ? 'अधिकारी पोर्टल पर जाएं' : 'Continue to Officer Portal'}</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </div>
        </button>
      </div>

      {/* Super Admin Link */}
      <div className="bg-surface-container-low rounded-xl border border-outline-variant/60 px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-on-surface-variant">
          <ShieldAlert className="w-4 h-4 text-primary shrink-0" />
          <span>
            {lang === 'hi'
              ? 'सुपर एडमिन (अधिकारी अनुमोदन एवं सिस्टम नियंत्रण) के लिए अलग प्रशासक पोर्टल का उपयोग करें।'
              : 'System Super Admins managing officer approvals and all departments should sign in via the Admin Portal.'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('/admin/login')}
          className="font-bold text-primary hover:underline cursor-pointer whitespace-nowrap"
        >
          {lang === 'hi' ? 'सुपर एडमिन लॉगिन →' : 'Super Admin Login →'}
        </button>
      </div>
    </div>
  );
}

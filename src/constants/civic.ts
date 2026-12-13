import {
  CircleAlert,
  Construction,
  Droplets,
  Lightbulb,
  Trash2,
  Trees,
  Waves,
  type LucideIcon,
} from 'lucide-react';
import type { ComplaintStatus, Language } from '../types';

export const CIVIC_CATEGORIES = [
  'Water Supply & Leakage',
  'Road Damage & Potholes',
  'Streetlights & Electrical',
  'Solid Waste & Sanitation',
  'Drainage & Flooding',
  'Public Parks & Encroachment',
  'Other Civic Issue',
] as const;

export interface CategoryVisualConfig {
  color: string;
  icon: LucideIcon;
  svgInner: string;
}

export const CATEGORY_VISUALS: Record<string, CategoryVisualConfig> = {
  'Road Damage & Potholes': {
    color: '#16A34A',
    icon: Construction,
    svgInner:
      '<rect x="2" y="6" width="20" height="8" rx="1"/><path d="M17 14v7"/><path d="M7 14v7"/><path d="M17 3v3"/><path d="M7 3v3"/><path d="M10 14 2.3 6.3"/><path d="m14 6 7.7 7.7"/><path d="m8 6 8 8"/>',
  },
  'Water Supply & Leakage': {
    color: '#2563EB',
    icon: Droplets,
    svgInner:
      '<path d="M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z"/><path d="M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97"/>',
  },
  'Streetlights & Electrical': {
    color: '#EAB308',
    icon: Lightbulb,
    svgInner:
      '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  },
  'Solid Waste & Sanitation': {
    color: '#EA580C',
    icon: Trash2,
    svgInner:
      '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
  },
  'Drainage & Flooding': {
    color: '#7C3AED',
    icon: Waves,
    svgInner:
      '<path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/>',
  },
  'Public Parks & Encroachment': {
    color: '#DB2777',
    icon: Trees,
    svgInner:
      '<path d="M10 10v.2A3 3 0 0 1 8.9 16H5a3 3 0 0 1-1-5.8V10a3 3 0 0 1 6 0Z"/><path d="M7 16v6"/><path d="M13 19v3"/><path d="M12 19h8.3a1 1 0 0 0 .7-1.7L18 14h.3a1 1 0 0 0 .7-1.7L16 9h.2a1 1 0 0 0 .8-1.7L13 3l-1.4 1.5"/>',
  },
  'Other Civic Issue': {
    color: '#6B7280',
    icon: CircleAlert,
    svgInner:
      '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
  },
};

export function getCategoryVisual(category: string): CategoryVisualConfig {
  return CATEGORY_VISUALS[category] ?? CATEGORY_VISUALS['Other Civic Issue'];
}

export const CIVIC_DEPARTMENTS = [
  'Water Supply & Sewerage',
  'Roads & Public Works',
  'Electrical & Streetlighting',
  'Solid Waste & Health',
  'Stormwater Drainage',
  'General Municipal Desk',
] as const;

export const CIVIC_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'] as const;

export const COMPLAINT_STATUSES: ComplaintStatus[] = [
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
  'Reopened',
];

export const ALLOWED_TRANSITIONS: Record<ComplaintStatus, ComplaintStatus[]> = {
  Submitted: ['Under Review'],
  'Under Review': ['Assigned'],
  Assigned: ['In Progress'],
  'In Progress': ['Resolved'],
  Resolved: ['Reopened'],
  Reopened: ['Under Review'],
};

export const CATEGORY_LABELS: Record<string, Record<Language, string>> = {
  'Water Supply & Leakage': {
    en: 'Water Supply & Leakage',
    hi: 'जल आपूर्ति और रिसाव',
    mr: 'पाणीपुरवठा आणि गळती',
    kn: 'ನೀರು ಸರಬರಾಜು ಮತ್ತು ಸೋರಿಕೆ',
  },
  'Road Damage & Potholes': {
    en: 'Road Damage & Potholes',
    hi: 'सड़क क्षति और गड्ढे',
    mr: 'रस्ता नुकसान आणि खड्डे',
    kn: 'ರಸ್ತೆ ಹಾನಿ ಮತ್ತು ಗುಂಡಿಗಳು',
  },
  'Streetlights & Electrical': {
    en: 'Streetlights & Electrical',
    hi: 'स्ट्रीटलाइट और विद्युत',
    mr: 'पथदिवे आणि विद्युत',
    kn: 'ಬೀದಿ ದೀಪಗಳು ಮತ್ತು ವಿದ್ಯುತ್',
  },
  'Solid Waste & Sanitation': {
    en: 'Solid Waste & Sanitation',
    hi: 'ठोस अपशिष्ट और स्वच्छता',
    mr: 'घनकचरा आणि स्वच्छता',
    kn: 'ಘನ ತ್ಯಾಜ್ಯ ಮತ್ತು ನೈರ್ಮಲ್ಯ',
  },
  'Drainage & Flooding': {
    en: 'Drainage & Flooding',
    hi: 'जल निकासी और जलभराव',
    mr: 'निचरा आणि पाणी साचणे',
    kn: 'ಒಳಚರಂಡಿ ಮತ್ತು ಜಲಾವೃತ',
  },
  'Public Parks & Encroachment': {
    en: 'Public Parks & Encroachment',
    hi: 'सार्वजनिक पार्क और अतिक्रमण',
    mr: 'सार्वजनिक उद्याने आणि अतिक्रमण',
    kn: 'ಸಾರ್ವಜನಿಕ ಉದ್ಯಾನವನಗಳು ಮತ್ತು ಅತಿಕ್ರಮಣ',
  },
  'Other Civic Issue': {
    en: 'Other Civic Issue',
    hi: 'अन्य नागरिक समस्या',
    mr: 'इतर नागरी समस्या',
    kn: 'ಇತರ ನಾಗರಿಕ ಸಮಸ್ಯೆ',
  },
};

export const DEPARTMENT_LABELS: Record<string, Record<Language, string>> = {
  'Water Supply & Sewerage': {
    en: 'Water Supply & Sewerage',
    hi: 'जल आपूर्ति एवं सीवरेज',
    mr: 'पाणीपुरवठा व मलनिस्सारण',
    kn: 'ನೀರು ಸರಬರಾಜು ಮತ್ತು ಒಳಚರಂಡಿ',
  },
  'Roads & Public Works': {
    en: 'Roads & Public Works',
    hi: 'सड़क एवं लोक निर्माण',
    mr: 'रस्ते व सार्वजनिक बांधकाम',
    kn: 'ರಸ್ತೆಗಳು ಮತ್ತು ಲೋಕೋಪಯೋಗಿ',
  },
  'Electrical & Streetlighting': {
    en: 'Electrical & Streetlighting',
    hi: 'विद्युत एवं स्ट्रीटलाइटिंग',
    mr: 'विद्युत व पथदिवे विभाग',
    kn: 'ವಿದ್ಯುತ್ ಮತ್ತು ಬೀದಿ ದೀಪ ವಿಭಾಗ',
  },
  'Solid Waste & Health': {
    en: 'Solid Waste & Health',
    hi: 'ठोस अपशिष्ट एवं स्वास्थ्य',
    mr: 'घनकचरा व आरोग्य विभाग',
    kn: 'ಘನ ತ್ಯಾಜ್ಯ ಮತ್ತು ಆರೋಗ್ಯ',
  },
  'Stormwater Drainage': {
    en: 'Stormwater Drainage',
    hi: 'वर्षा जल निकासी',
    mr: 'पावसाळी पाणी निचरा',
    kn: 'ಮಳೆನೀರು ಚರಂಡಿ ವಿಭಾಗ',
  },
  'General Municipal Desk': {
    en: 'General Municipal Desk',
    hi: 'सामान्य नगरपालिका डेस्क',
    mr: 'सामान्य महानगरपालिका कक्ष',
    kn: 'ಸಾಮಾನ್ಯ ನಗರಸಭೆ ವಿಭಾಗ',
  },
};

export const PRIORITY_LABELS: Record<string, Record<Language, string>> = {
  Low: { en: 'Low', hi: 'कम', mr: 'कमी', kn: 'ಕಡಿಮೆ' },
  Medium: { en: 'Medium', hi: 'मध्यम', mr: 'मध्यम', kn: 'ಮಧ್ಯಮ' },
  High: { en: 'High', hi: 'उच्च', mr: 'उच्च', kn: 'ಹೆಚ್ಚಿನ' },
  Urgent: { en: 'Urgent', hi: 'अत्यावश्यक', mr: 'तातडीचे', kn: 'ತುರ್ತು' },
};

export function labelFor(
  map: Record<string, Partial<Record<Language, string>> & { en: string }>,
  key: string,
  lang: Language
): string {
  return map[key]?.[lang] ?? map[key]?.en ?? key;
}

export function statusBadgeClass(status: ComplaintStatus): string {
  switch (status) {
    case 'Resolved':
      return 'bg-primary/10 text-primary border-primary/25';
    case 'In Progress':
    case 'Assigned':
      return 'bg-tertiary-fixed/60 text-on-tertiary-fixed-variant border-outline-variant';
    case 'Reopened':
      return 'bg-error-container/70 text-on-error-container border-error/30';
    case 'Under Review':
    case 'Submitted':
    default:
      return 'bg-surface-container-high text-on-surface border-outline-variant/60';
  }
}

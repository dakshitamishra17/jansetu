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

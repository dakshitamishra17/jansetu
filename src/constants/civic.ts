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

export const CATEGORY_LABELS: Record<string, { en: string; hi: string }> = {
  'Water Supply & Leakage': { en: 'Water Supply & Leakage', hi: 'जल आपूर्ति और रिसाव' },
  'Road Damage & Potholes': { en: 'Road Damage & Potholes', hi: 'सड़क क्षति और गड्ढे' },
  'Streetlights & Electrical': { en: 'Streetlights & Electrical', hi: 'स्ट्रीटलाइट और विद्युत' },
  'Solid Waste & Sanitation': { en: 'Solid Waste & Sanitation', hi: 'ठोस अपशिष्ट और स्वच्छता' },
  'Drainage & Flooding': { en: 'Drainage & Flooding', hi: 'जल निकासी और जलभराव' },
  'Public Parks & Encroachment': { en: 'Public Parks & Encroachment', hi: 'सार्वजनिक पार्क और अतिक्रमण' },
  'Other Civic Issue': { en: 'Other Civic Issue', hi: 'अन्य नागरिक समस्या' },
};

export const DEPARTMENT_LABELS: Record<string, { en: string; hi: string }> = {
  'Water Supply & Sewerage': { en: 'Water Supply & Sewerage', hi: 'जल आपूर्ति एवं सीवरेज' },
  'Roads & Public Works': { en: 'Roads & Public Works', hi: 'सड़क एवं लोक निर्माण' },
  'Electrical & Streetlighting': { en: 'Electrical & Streetlighting', hi: 'विद्युत एवं स्ट्रीटलाइटिंग' },
  'Solid Waste & Health': { en: 'Solid Waste & Health', hi: 'ठोस अपशिष्ट एवं स्वास्थ्य' },
  'Stormwater Drainage': { en: 'Stormwater Drainage', hi: 'वर्षा जल निकासी' },
  'General Municipal Desk': { en: 'General Municipal Desk', hi: 'सामान्य नगरपालिका डेस्क' },
};

export const PRIORITY_LABELS: Record<string, { en: string; hi: string }> = {
  Low: { en: 'Low', hi: 'कम' },
  Medium: { en: 'Medium', hi: 'मध्यम' },
  High: { en: 'High', hi: 'उच्च' },
  Urgent: { en: 'Urgent', hi: 'अत्यावश्यक' },
};

export function labelFor(
  map: Record<string, { en: string; hi: string }>,
  key: string,
  lang: Language
): string {
  return map[key]?.[lang] ?? key;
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

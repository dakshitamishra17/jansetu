export { SCHEMES_DATASET, type SchemeDefinition } from '../shared/schemeRules.ts';

export interface HelplineRecord {
  id: string;
  departmentEn: string;
  departmentHi: string;
  serviceEn: string;
  serviceHi: string;
  number: string;
  hoursEn: string;
  hoursHi: string;
  isPrototypeReference: true;
}

export const HELPLINES_DATASET: HelplineRecord[] = [
  {
    id: 'hl-municipal',
    departmentEn: 'Municipal Corporation Control Room',
    departmentHi: 'नगर निगम नियंत्रण कक्ष',
    serviceEn: 'Road damage, potholes, drainage, and streetlighting',
    serviceHi: 'सड़क क्षति, गड्ढे, जल निकासी और स्ट्रीटलाइट',
    number: '1533 / 080-22660000',
    hoursEn: '24x7 Civic Helpline (Prototype Ref)',
    hoursHi: '24x7 नागरिक हेल्पलाइन (प्रोटोटाइप संदर्भ)',
    isPrototypeReference: true,
  },
  {
    id: 'hl-water',
    departmentEn: 'Water Supply & Sewerage Board',
    departmentHi: 'जल आपूर्ति एवं सीवरेज बोर्ड',
    serviceEn: 'Pipeline leakage, contamination, and water billing queries',
    serviceHi: 'पाइपलाइन रिसाव, जल गुणवत्ता और बिल संबंधी प्रश्न',
    number: '1916',
    hoursEn: '24x7 Emergency & Water Desk',
    hoursHi: '24x7 आपातकालीन और जल सहायता डेस्क',
    isPrototypeReference: true,
  },
  {
    id: 'hl-power',
    departmentEn: 'Electricity Distribution Helpline',
    departmentHi: 'विद्युत वितरण हेल्पलाइन',
    serviceEn: 'Power outages, transformer faults, and tariff explanations',
    serviceHi: 'बिजली कटौती, ट्रांसफार्मर खराबी और टैरिफ जानकारी',
    number: '1912',
    hoursEn: '24x7 Power Emergency Desk',
    hoursHi: '24x7 विद्युत आपातकालीन डेस्क',
    isPrototypeReference: true,
  },
  {
    id: 'hl-citizen',
    departmentEn: 'National Citizen Portal & Cyber Help',
    departmentHi: 'राष्ट्रीय नागरिक एवं साइबर सहायता',
    serviceEn: 'General grievance escalation and digital fraud reporting',
    serviceHi: 'सामान्य शिकायत निवारण और डिजिटल धोखाधड़ी रिपोर्टिंग',
    number: '1930 / 112',
    hoursEn: '24x7 National Emergency',
    hoursHi: '24x7 राष्ट्रीय आपातकालीन सेवा',
    isPrototypeReference: true,
  },
];

export interface EligibilityRules {
  minAge?: number;
  maxAge?: number;
  states?: string[]; // empty or undefined = All India
  maxAnnualIncomeInr?: number;
  occupations?: string[];
  residence?: 'Rural' | 'Urban' | 'Both';
  targetCategories?: string[]; // e.g. ['Women', 'Farmer', 'Artisan', 'Student', 'BPL / Low Income', 'Senior Citizen', 'Unorganized Worker']
  minEducation?: 'None' | 'Primary' | 'Secondary' | 'Graduate';
}

export interface SchemeDefinition {
  id: string;
  level: 'Central' | 'Karnataka State';
  category: 'Energy & Solar' | 'Housing' | 'Skill & Livelihood' | 'Agriculture & Rural' | 'Healthcare' | 'Education' | 'Women & Social Welfare';
  ministryEn: string;
  ministryHi: string;
  titleEn: string;
  titleHi: string;
  benefitEn: string;
  benefitHi: string;
  eligibilitySummaryEn: string;
  eligibilitySummaryHi: string;
  rules: EligibilityRules;
  documentsRequiredEn: string[];
  documentsRequiredHi: string[];
  applicationStepsEn: string[];
  applicationStepsHi: string[];
  officialUrl: string;
  lastVerified: string;
  isPrototypeDataset: true;
}

export interface CitizenEligibilityProfile {
  age?: number | null;
  state?: string;
  district?: string;
  occupation?: string;
  incomeRange?: 'below_1l' | '1l_to_2_5l' | '2_5l_to_5l' | '5l_to_8l' | 'above_8l' | '';
  education?: 'None' | 'Primary' | 'Secondary' | 'Graduate' | '';
  residence?: 'Rural' | 'Urban' | '';
  socialGroup?: string;
  gender?: 'Female' | 'Male' | 'Other' | '';
  hasRationOrBpl?: 'yes' | 'no' | '';
}

export type EligibilityMatchStatus =
  | 'Likely Eligible'
  | 'More Information Required'
  | 'Likely Not Eligible';

export interface EligibilityEvaluation {
  schemeId: string;
  status: EligibilityMatchStatus;
  matchedConditionsEn: string[];
  matchedConditionsHi: string[];
  missingFactsEn: string[];
  missingFactsHi: string[];
  failedConditionsEn: string[];
  failedConditionsHi: string[];
}

const INCOME_UPPER_BOUND: Record<string, number> = {
  below_1l: 100000,
  '1l_to_2_5l': 250000,
  '2_5l_to_5l': 500000,
  '5l_to_8l': 800000,
  above_8l: 1500000,
};

const INCOME_LOWER_BOUND: Record<string, number> = {
  below_1l: 0,
  '1l_to_2_5l': 100001,
  '2_5l_to_5l': 250001,
  '5l_to_8l': 500001,
  above_8l: 800001,
};

const EDU_RANK: Record<string, number> = {
  None: 0,
  Primary: 1,
  Secondary: 2,
  Graduate: 3,
};

export function evaluateSchemeEligibility(
  scheme: SchemeDefinition,
  profile: CitizenEligibilityProfile
): EligibilityEvaluation {
  const matchedEn: string[] = [];
  const matchedHi: string[] = [];
  const missingEn: string[] = [];
  const missingHi: string[] = [];
  const failedEn: string[] = [];
  const failedHi: string[] = [];

  const rules = scheme.rules;

  // 1. State check
  if (rules.states && rules.states.length > 0) {
    if (!profile.state) {
      missingEn.push(`State of residence (${rules.states.join(', ')} required)`);
      missingHi.push(`निवास राज्य (${rules.states.join(', ')} आवश्यक)`);
    } else if (rules.states.some((s) => s.toLowerCase() === profile.state!.toLowerCase())) {
      matchedEn.push(`Resident of ${profile.state}`);
      matchedHi.push(`${profile.state} के निवासी`);
    } else {
      failedEn.push(`Scheme is restricted to ${rules.states.join(', ')}; selected state is ${profile.state}`);
      failedHi.push(`यह योजना केवल ${rules.states.join(', ')} के लिए है; चुना गया राज्य ${profile.state} है`);
    }
  } else {
    matchedEn.push('Available across all Indian states');
    matchedHi.push('सभी भारतीय राज्यों में उपलब्ध');
  }

  // 2. Age check
  if (rules.minAge !== undefined || rules.maxAge !== undefined) {
    if (profile.age === undefined || profile.age === null || Number.isNaN(profile.age)) {
      missingEn.push('Applicant age');
      missingHi.push('आवेदक की आयु');
    } else {
      const minOk = rules.minAge === undefined || profile.age >= rules.minAge;
      const maxOk = rules.maxAge === undefined || profile.age <= rules.maxAge;
      if (minOk && maxOk) {
        matchedEn.push(`Age ${profile.age} fits requirement`);
        matchedHi.push(`आयु ${profile.age} पात्रता सीमा में है`);
      } else {
        const rangeText =
          rules.minAge !== undefined && rules.maxAge !== undefined
            ? `${rules.minAge}–${rules.maxAge} years`
            : rules.minAge !== undefined
            ? `${rules.minAge}+ years`
            : `up to ${rules.maxAge} years`;
        failedEn.push(`Age ${profile.age} does not meet required range (${rangeText})`);
        failedHi.push(`आयु ${profile.age} आवश्यक सीमा (${rangeText}) में नहीं है`);
      }
    }
  }

  // 3. Income check
  if (rules.maxAnnualIncomeInr !== undefined) {
    if (!profile.incomeRange) {
      missingEn.push(`Annual household income (limit ₹${rules.maxAnnualIncomeInr.toLocaleString('en-IN')})`);
      missingHi.push(`वार्षिक पारिवारिक आय (सीमा ₹${rules.maxAnnualIncomeInr.toLocaleString('en-IN')})`);
    } else {
      const lower = INCOME_LOWER_BOUND[profile.incomeRange] ?? 0;
      const upper = INCOME_UPPER_BOUND[profile.incomeRange] ?? 0;
      if (lower > rules.maxAnnualIncomeInr) {
        failedEn.push(
          `Selected income range exceeds limit of ₹${rules.maxAnnualIncomeInr.toLocaleString('en-IN')}`
        );
        failedHi.push(
          `चुनी गई आय सीमा ₹${rules.maxAnnualIncomeInr.toLocaleString('en-IN')} से अधिक है`
        );
      } else if (upper > rules.maxAnnualIncomeInr) {
        missingEn.push(
          `Exact annual income below ₹${rules.maxAnnualIncomeInr.toLocaleString('en-IN')} needs confirmation`
        );
        missingHi.push(
          `₹${rules.maxAnnualIncomeInr.toLocaleString('en-IN')} से कम सटीक वार्षिक आय की पुष्टि आवश्यक`
        );
      } else {
        matchedEn.push(
          `Income falls within ₹${rules.maxAnnualIncomeInr.toLocaleString('en-IN')} limit`
        );
        matchedHi.push(
          `आय ₹${rules.maxAnnualIncomeInr.toLocaleString('en-IN')} की सीमा के भीतर है`
        );
      }
    }
  }

  // 4. Residence (Rural / Urban)
  if (rules.residence && rules.residence !== 'Both') {
    if (!profile.residence) {
      missingEn.push(`Rural/Urban area type (${rules.residence} required)`);
      missingHi.push(`ग्रामीण/शहरी क्षेत्र (${rules.residence} आवश्यक)`);
    } else if (profile.residence === rules.residence) {
      matchedEn.push(`${profile.residence} area eligibility satisfied`);
      matchedHi.push(`${profile.residence} क्षेत्र पात्रता पूरी`);
    } else {
      failedEn.push(`Requires ${rules.residence} residence; selected ${profile.residence}`);
      failedHi.push(`${rules.residence} निवास आवश्यक है; चुना गया ${profile.residence}`);
    }
  }

  // 5. Occupation check
  if (rules.occupations && rules.occupations.length > 0) {
    if (!profile.occupation) {
      missingEn.push(`Occupation (${rules.occupations.join(' / ')})`);
      missingHi.push(`व्यवसाय (${rules.occupations.join(' / ')})`);
    } else if (rules.occupations.includes(profile.occupation)) {
      matchedEn.push(`Occupation matches (${profile.occupation})`);
      matchedHi.push(`व्यवसाय मेल खाता है (${profile.occupation})`);
    } else {
      failedEn.push(`Targeted at ${rules.occupations.join(', ')}; selected ${profile.occupation}`);
      failedHi.push(`यह ${rules.occupations.join(', ')} के लिए है; चुना गया ${profile.occupation}`);
    }
  }

  // 6. Education check
  if (rules.minEducation) {
    if (!profile.education) {
      missingEn.push(`Education level (minimum ${rules.minEducation})`);
      missingHi.push(`शिक्षा स्तर (न्यूनतम ${rules.minEducation})`);
    } else if ((EDU_RANK[profile.education] ?? 0) >= (EDU_RANK[rules.minEducation] ?? 0)) {
      matchedEn.push(`Education meets minimum (${rules.minEducation})`);
      matchedHi.push(`शिक्षा न्यूनतम मानदंड (${rules.minEducation}) पूरी करती है`);
    } else {
      failedEn.push(`Requires at least ${rules.minEducation} education level`);
      failedHi.push(`कम से कम ${rules.minEducation} शिक्षा स्तर आवश्यक है`);
    }
  }

  // 7. Target categories (e.g. Women, BPL / Low Income)
  if (rules.targetCategories && rules.targetCategories.length > 0) {
    for (const target of rules.targetCategories) {
      if (target === 'Women') {
        if (!profile.gender) {
          missingEn.push('Gender (women-focused benefit)');
          missingHi.push('लिंग (महिला-केंद्रित योजना)');
        } else if (profile.gender === 'Female') {
          matchedEn.push('Woman applicant criterion met');
          matchedHi.push('महिला आवेदक पात्रता पूर्ण');
        } else {
          failedEn.push('Scheme is exclusively for women beneficiaries');
          failedHi.push('यह योजना केवल महिला लाभार्थियों के लिए है');
        }
      } else if (target === 'BPL / Low Income') {
        if (!profile.hasRationOrBpl) {
          missingEn.push('BPL / Antyodaya ration card status');
          missingHi.push('BPL / अंत्योदय राशन कार्ड स्थिति');
        } else if (profile.hasRationOrBpl === 'yes') {
          matchedEn.push('BPL / eligible ration card holder');
          matchedHi.push('BPL / पात्र राशन कार्ड धारक');
        } else {
          failedEn.push('Requires eligible BPL / Antyodaya / priority household card');
          failedHi.push('पात्र BPL / अंत्योदय राशन कार्ड आवश्यक है');
        }
      }
    }
  }

  let status: EligibilityMatchStatus = 'Likely Eligible';
  if (failedEn.length > 0) {
    status = 'Likely Not Eligible';
  } else if (missingEn.length > 0) {
    status = 'More Information Required';
  }

  return {
    schemeId: scheme.id,
    status,
    matchedConditionsEn: matchedEn,
    matchedConditionsHi: matchedHi,
    missingFactsEn: missingEn,
    missingFactsHi: missingHi,
    failedConditionsEn: failedEn,
    failedConditionsHi: failedHi,
  };
}

export const SCHEMES_DATASET: SchemeDefinition[] = [
  {
    id: 'pm-surya-ghar',
    level: 'Central',
    category: 'Energy & Solar',
    ministryEn: 'Ministry of New and Renewable Energy (Union)',
    ministryHi: 'नवीन और नवीकरणीय ऊर्जा मंत्रालय (केंद्र)',
    titleEn: 'PM Surya Ghar: Muft Bijli Yojana',
    titleHi: 'पीएम सूर्य घर: मुफ्त बिजली योजना',
    benefitEn: 'Up to ₹78,000 direct capital subsidy for 1–3 kW residential rooftop solar installations.',
    benefitHi: '1–3 किलोवाट आवासीय रूफटॉप सोलर सिस्टम के लिए ₹78,000 तक की सीधी सब्सिडी।',
    eligibilitySummaryEn: 'Indian resident homeowners aged 18+ with a domestic electricity connection and suitable roof space.',
    eligibilitySummaryHi: 'वैध घरेलू बिजली कनेक्शन और उपयुक्त छत वाले 18+ वर्ष के भारतीय गृहस्वामी।',
    rules: { minAge: 18, residence: 'Both' },
    documentsRequiredEn: ['Aadhaar Card', 'Latest Electricity Bill', 'Bank Account Passbook', 'Property Ownership Proof'],
    documentsRequiredHi: ['आधार कार्ड', 'नवीनतम बिजली बिल', 'बैंक खाता पासबुक', 'संपत्ति स्वामित्व प्रमाण'],
    applicationStepsEn: [
      'Register on the PM Surya Ghar National Portal using your state and electricity consumer number.',
      'Submit rooftop solar feasibility request and await DISCOM approval.',
      'Install system through an empanelled vendor and submit bank details after net-meter inspection.',
    ],
    applicationStepsHi: [
      'अपने राज्य और बिजली उपभोक्ता संख्या के साथ पीएम सूर्य घर पोर्टल पर पंजीकरण करें।',
      'रूफटॉप सोलर व्यवहार्यता अनुरोध सबमिट करें और DISCOM की स्वीकृति की प्रतीक्षा करें।',
      'सूचीबद्ध विक्रेता से सिस्टम लगवाएं और नेट-मीटर निरीक्षण के बाद बैंक विवरण जमा करें।',
    ],
    officialUrl: 'https://pmsuryaghar.gov.in/',
    lastVerified: '2026-10-15',
    isPrototypeDataset: true,
  },
  {
    id: 'gruha-jyothi',
    level: 'Karnataka State',
    category: 'Energy & Solar',
    ministryEn: 'Department of Energy, Government of Karnataka',
    ministryHi: 'ऊर्जा विभाग, कर्नाटक सरकार',
    titleEn: 'Gruha Jyothi Electricity Subsidy Scheme',
    titleHi: 'गृह ज्योति बिजली सब्सिडी योजना',
    benefitEn: 'Zero-bill monthly electricity entitlement up to 200 units for eligible Karnataka domestic households.',
    benefitHi: 'पात्र कर्नाटक घरेलू परिवारों को प्रति माह 200 यूनिट तक मुफ्त बिजली सहायता।',
    eligibilitySummaryEn: 'Karnataka domestic electricity consumers (owners or tenants) aged 18+ with Aadhaar-linked RR number.',
    eligibilitySummaryHi: 'आधार से जुड़े आरआर नंबर वाले कर्नाटक के 18+ वर्षीय घरेलू बिजली उपभोक्ता।',
    rules: { minAge: 18, states: ['Karnataka'], residence: 'Both' },
    documentsRequiredEn: ['Aadhaar Card', 'Electricity Account / RR Number', 'Tenancy Agreement (if tenant)'],
    documentsRequiredHi: ['आधार कार्ड', 'बिजली खाता / आरआर नंबर', 'किरायानामा (यदि किरायेदार हैं)'],
    applicationStepsEn: [
      'Visit Seva Sindhu Gruha Jyothi portal or Karnataka One / Grama One center.',
      'Link your ESCOM Consumer ID / RR Number with your Aadhaar via OTP.',
      'Download acknowledgment receipt; subsidy reflects automatically on eligible monthly bills.',
    ],
    applicationStepsHi: [
      'सेवा सिंधु गृह ज्योति पोर्टल या कर्नाटक वन / ग्राम वन केंद्र पर जाएं।',
      'ओटीपी के माध्यम से अपने ESCOM आरआर नंबर को आधार से लिंक करें।',
      'पावती रसीद डाउनलोड करें; पात्र मासिक बिलों पर सब्सिडी स्वतः लागू होगी।',
    ],
    officialUrl: 'https://sevasindhugs.karnataka.gov.in/',
    lastVerified: '2026-10-12',
    isPrototypeDataset: true,
  },
  {
    id: 'gruha-lakshmi-ka',
    level: 'Karnataka State',
    category: 'Women & Social Welfare',
    ministryEn: 'Dept. of Women & Child Development, Govt. of Karnataka',
    ministryHi: 'महिला एवं बाल विकास विभाग, कर्नाटक सरकार',
    titleEn: 'Gruha Lakshmi Financial Assistance Scheme',
    titleHi: 'गृह लक्ष्मी वित्तीय सहायता योजना',
    benefitEn: '₹2,000 monthly Direct Benefit Transfer (DBT) to the woman head of eligible Karnataka households.',
    benefitHi: 'पात्र कर्नाटक परिवारों की महिला मुखिया को प्रति माह ₹2,000 की सीधी वित्तीय सहायता।',
    eligibilitySummaryEn: 'Women heads of families in Karnataka holding Antyodaya, BPL, or APL ration cards (non-income-taxpayers).',
    eligibilitySummaryHi: 'कर्नाटक में अंत्योदय, BPL या APL राशन कार्ड धारक परिवारों की महिला मुखिया (गैर-आयकरदाता)।',
    rules: {
      minAge: 18,
      states: ['Karnataka'],
      maxAnnualIncomeInr: 500000,
      targetCategories: ['Women', 'BPL / Low Income'],
      residence: 'Both',
    },
    documentsRequiredEn: ['Ration Card (BPL/APL/Antyodaya)', 'Applicant Aadhaar Card', 'Aadhaar-linked Bank Account'],
    documentsRequiredHi: ['राशन कार्ड (BPL/APL/अंत्योदय)', 'आधार कार्ड', 'आधार से जुड़ा बैंक खाता'],
    applicationStepsEn: [
      'Apply free of cost via Seva Sindhu portal or Bapuji Seva Kendra / Karnataka One.',
      'Verify ration card family head listing and complete Aadhaar e-KYC.',
      'Track DBT transfer status in your bank passbook or Seva Sindhu.',
    ],
    applicationStepsHi: [
      'सेवा सिंधु पोर्टल या बापूजी सेवा केंद्र / कर्नाटक वन के माध्यम से निःशुल्क आवेदन करें।',
      'राशन कार्ड में परिवार की मुखिया का नाम सत्यापित करें और आधार ई-केवाईसी पूरा करें।',
      'बैंक पासबुक या सेवा सिंधु पर DBT भुगतान स्थिति ट्रैक करें।',
    ],
    officialUrl: 'https://sevasindhugs.karnataka.gov.in/',
    lastVerified: '2026-10-14',
    isPrototypeDataset: true,
  },
  {
    id: 'shakti-ka',
    level: 'Karnataka State',
    category: 'Women & Social Welfare',
    ministryEn: 'Transport Department, Government of Karnataka',
    ministryHi: 'परिवहन विभाग, कर्नाटक सरकार',
    titleEn: 'Shakti Free Bus Travel Scheme',
    titleHi: 'शक्ति मुफ्त बस यात्रा योजना',
    benefitEn: 'Free travel for women domiciled in Karnataka on KSRTC, BMTC, NWKRTC, and KKRTC ordinary/express buses.',
    benefitHi: 'कर्नाटक की मूल निवासी महिलाओं के लिए सरकारी साधारण/एक्सप्रेस बसों में मुफ्त यात्रा।',
    eligibilitySummaryEn: 'Women residents domiciled in Karnataka across urban and rural routes.',
    eligibilitySummaryHi: 'शहरी और ग्रामीण मार्गों पर कर्नाटक की मूल निवासी महिलाएं।',
    rules: { states: ['Karnataka'], targetCategories: ['Women'], residence: 'Both' },
    documentsRequiredEn: ['Karnataka Residence Proof (Aadhaar / Voter ID / Driving License)', 'Shakti Smart Card (via Seva Sindhu)'],
    documentsRequiredHi: ['कर्नाटक निवास प्रमाण (आधार / मतदाता पहचान पत्र)', 'शक्ति स्मार्ट कार्ड (सेवा सिंधु द्वारा)'],
    applicationStepsEn: [
      'Present valid Karnataka address proof to the bus conductor for zero-fare ticket.',
      'Apply on Seva Sindhu for a permanent Shakti Smart Card if needed.',
    ],
    applicationStepsHi: [
      'शून्य-किराया टिकट के लिए बस कंडक्टर को वैध कर्नाटक पता प्रमाण दिखाएं।',
      'स्थायी शक्ति स्मार्ट कार्ड के लिए सेवा सिंधु पर आवेदन करें।',
    ],
    officialUrl: 'https://sevasindhugs.karnataka.gov.in/',
    lastVerified: '2026-10-10',
    isPrototypeDataset: true,
  },
  {
    id: 'yuva-nidhi-ka',
    level: 'Karnataka State',
    category: 'Skill & Livelihood',
    ministryEn: 'Dept. of Skill Development, Govt. of Karnataka',
    ministryHi: 'कौशल विकास विभाग, कर्नाटक सरकार',
    titleEn: 'Yuva Nidhi Unemployment Assistance',
    titleHi: 'युवा निधि बेरोजगारी सहायता योजना',
    benefitEn: '₹3,000/month for unemployed graduates and ₹1,500/month for diploma holders for up to 24 months.',
    benefitHi: 'बेरोजगार स्नातकों को ₹3,000/माह और डिप्लोमा धारकों को ₹1,500/माह की सहायता (24 माह तक)।',
    eligibilitySummaryEn: 'Karnataka-domiciled unemployed youth aged 18–35 with graduate/diploma qualification.',
    eligibilitySummaryHi: '18–35 वर्ष के कर्नाटक निवासी स्नातक/डिप्लोमा बेरोजगार युवा।',
    rules: {
      minAge: 18,
      maxAge: 35,
      states: ['Karnataka'],
      occupations: ['Student', 'Unemployed / Homemaker'],
      minEducation: 'Graduate',
      residence: 'Both',
    },
    documentsRequiredEn: ['Aadhaar Card', 'Degree / Diploma Certificate', 'Karnataka Domicile Certificate', 'Bank Account'],
    documentsRequiredHi: ['आधार कार्ड', 'डिग्री / डिप्लोमा प्रमाणपत्र', 'कर्नाटक निवास प्रमाणपत्र', 'बैंक खाता'],
    applicationStepsEn: [
      'Log into Seva Sindhu Guarantee Portal and select Yuva Nidhi.',
      'Upload passing certificate and verify unemployment status via self-declaration.',
      'Submit monthly status confirmation to continue DBT transfers.',
    ],
    applicationStepsHi: [
      'सेवा सिंधु गारंटी पोर्टल पर लॉग इन करें और युवा निधि चुनें।',
      'उत्तीर्ण प्रमाणपत्र अपलोड करें और स्व-घोषणा से बेरोजगारी स्थिति सत्यापित करें।',
      'DBT जारी रखने के लिए मासिक स्थिति पुष्टि जमा करें।',
    ],
    officialUrl: 'https://sevasindhugs.karnataka.gov.in/',
    lastVerified: '2026-10-11',
    isPrototypeDataset: true,
  },
  {
    id: 'anna-bhagya-ka',
    level: 'Karnataka State',
    category: 'Women & Social Welfare',
    ministryEn: 'Dept. of Food, Civil Supplies & Consumer Affairs, Karnataka',
    ministryHi: 'खाद्य, नागरिक आपूर्ति एवं उपभोक्ता मामले विभाग, कर्नाटक',
    titleEn: 'Anna Bhagya Food Security Scheme',
    titleHi: 'अन्न भाग्य खाद्य सुरक्षा योजना',
    benefitEn: 'Free monthly food grain / cash equivalent entitlement per member for Antyodaya & BPL households in Karnataka.',
    benefitHi: 'कर्नाटक के अंत्योदय और BPL परिवारों को प्रति सदस्य मुफ्त मासिक खाद्यान्न / नकद सहायता।',
    eligibilitySummaryEn: 'Karnataka residents holding valid BPL or Antyodaya Anna Yojana (AAY) ration cards.',
    eligibilitySummaryHi: 'वैध BPL या अंत्योदय राशन कार्ड धारक कर्नाटक निवासी।',
    rules: {
      states: ['Karnataka'],
      maxAnnualIncomeInr: 250000,
      targetCategories: ['BPL / Low Income'],
      residence: 'Both',
    },
    documentsRequiredEn: ['BPL / AAY Ration Card', 'Aadhaar Card of Family Members', 'Aadhaar-Seeded Bank Account'],
    documentsRequiredHi: ['BPL / AAY राशन कार्ड', 'परिवार के सदस्यों का आधार कार्ड', 'आधार से जुड़ा बैंक खाता'],
    applicationStepsEn: [
      'Ensure your BPL/AAY ration card has completed Aadhaar e-KYC at your Fair Price Shop.',
      'Link bank account of the head of household on Ahara Karnataka portal.',
    ],
    applicationStepsHi: [
      'राशन दुकान पर अपने BPL/AAY राशन कार्ड का आधार ई-केवाईसी पूरा कराएं।',
      'आहार कर्नाटक पोर्टल पर परिवार के मुखिया का बैंक खाता लिंक करें।',
    ],
    officialUrl: 'https://ahara.kar.nic.in/',
    lastVerified: '2026-10-09',
    isPrototypeDataset: true,
  },
  {
    id: 'pmay-urban-2',
    level: 'Central',
    category: 'Housing',
    ministryEn: 'Ministry of Housing and Urban Affairs (MoHUA)',
    ministryHi: 'आवासन और शहरी कार्य मंत्रालय (MoHUA)',
    titleEn: 'Pradhan Mantri Awas Yojana (Urban 2.0)',
    titleHi: 'प्रधानमंत्री आवास योजना (शहरी 2.0)',
    benefitEn: 'Interest subsidy and financial assistance for urban EWS/LIG/MIG households to build or buy a first pucca house.',
    benefitHi: 'शहरी EWS/LIG/MIG परिवारों को पहला पक्का घर बनाने या खरीदने हेतु ब्याज सब्सिडी।',
    eligibilitySummaryEn: 'Urban adult residents with annual household income up to ₹8 lakh and no existing pucca house.',
    eligibilitySummaryHi: '₹8 लाख तक की वार्षिक आय वाले शहरी वयस्क जिनके पास कोई पक्का घर नहीं है।',
    rules: { minAge: 18, maxAnnualIncomeInr: 800000, residence: 'Urban' },
    documentsRequiredEn: ['Aadhaar Card', 'Income Certificate', 'Urban Residence Proof', 'Bank Passbook'],
    documentsRequiredHi: ['आधार कार्ड', 'आय प्रमाण पत्र', 'शहरी निवास प्रमाण', 'बैंक पासबुक'],
    applicationStepsEn: [
      'Complete eligibility check and online application on the PMAY-U 2.0 unified web portal.',
      'Submit family Aadhaar details and income proof for Urban Local Body verification.',
    ],
    applicationStepsHi: [
      'PMAY-U 2.0 पोर्टल पर पात्रता जांच और ऑनलाइन आवेदन पूरा करें।',
      'शहरी स्थानीय निकाय सत्यापन के लिए परिवार का आधार और आय प्रमाण जमा करें।',
    ],
    officialUrl: 'https://pmaymis.gov.in/',
    lastVerified: '2026-10-08',
    isPrototypeDataset: true,
  },
  {
    id: 'pmay-gramin',
    level: 'Central',
    category: 'Housing',
    ministryEn: 'Ministry of Rural Development',
    ministryHi: 'ग्रामीण विकास मंत्रालय',
    titleEn: 'Pradhan Mantri Awaas Yojana — Gramin (PMAY-G)',
    titleHi: 'प्रधानमंत्री आवास योजना — ग्रामीण (PMAY-G)',
    benefitEn: 'Direct financial assistance of ₹1.20 lakh (plain areas) to ₹1.30 lakh (hilly areas) for rural pucca house construction.',
    benefitHi: 'ग्रामीण पक्का आवास निर्माण के लिए ₹1.20 लाख से ₹1.30 लाख तक की प्रत्यक्ष सहायता।',
    eligibilitySummaryEn: 'Houseless or kutcha-house rural BPL households identified via Gram Sabha / SECC.',
    eligibilitySummaryHi: 'ग्राम सभा / SECC द्वारा चिह्नित आवासहीन या कच्चे घर वाले ग्रामीण BPL परिवार।',
    rules: {
      minAge: 18,
      maxAnnualIncomeInr: 250000,
      residence: 'Rural',
      targetCategories: ['BPL / Low Income'],
    },
    documentsRequiredEn: ['Aadhaar Card', 'Job Card / MGNREGA ID', 'Bank Account', 'Ration Card'],
    documentsRequiredHi: ['आधार कार्ड', 'मनरेगा जॉब कार्ड', 'बैंक खाता', 'राशन कार्ड'],
    applicationStepsEn: [
      'Contact your Gram Panchayat secretary or Awaas+ survey desk to verify inclusion.',
      'Submit Aadhaar consent and bank details for installment release.',
    ],
    applicationStepsHi: [
      'सूची में नाम जांचने के लिए अपनी ग्राम पंचायत या आवास+ सर्वे डेस्क से संपर्क करें।',
      'किश्त प्राप्ति के लिए आधार सहमति और बैंक विवरण जमा करें।',
    ],
    officialUrl: 'https://pmayg.nic.in/',
    lastVerified: '2026-10-07',
    isPrototypeDataset: true,
  },
  {
    id: 'ayushman-pmjay',
    level: 'Central',
    category: 'Healthcare',
    ministryEn: 'National Health Authority (Ministry of Health & Family Welfare)',
    ministryHi: 'राष्ट्रीय स्वास्थ्य प्राधिकरण',
    titleEn: 'Ayushman Bharat — Pradhan Mantri Jan Arogya Yojana',
    titleHi: 'आयुष्मान भारत — प्रधानमंत्री जन आरोग्य योजना',
    benefitEn: 'Up to ₹5 lakh per family per year cashless hospitalization cover at empanelled public and private hospitals.',
    benefitHi: 'सूचीबद्ध अस्पतालों में प्रति परिवार प्रति वर्ष ₹5 लाख तक का कैशलेस उपचार कवर।',
    eligibilitySummaryEn: 'BPL / SECC-listed families and senior citizens aged 70+ across India.',
    eligibilitySummaryHi: 'भारत भर के BPL / SECC सूचीबद्ध परिवार और 70+ वर्ष के वरिष्ठ नागरिक।',
    rules: { maxAnnualIncomeInr: 250000, targetCategories: ['BPL / Low Income'], residence: 'Both' },
    documentsRequiredEn: ['Aadhaar Card', 'Ration Card / Family ID', 'Mobile Number for e-KYC'],
    documentsRequiredHi: ['आधार कार्ड', 'राशन कार्ड / परिवार आईडी', 'ई-केवाईसी के लिए मोबाइल नंबर'],
    applicationStepsEn: [
      'Check eligibility on beneficiary.nha.gov.in using mobile OTP and ration card.',
      'Complete Aadhaar e-KYC to download your Ayushman Card.',
    ],
    applicationStepsHi: [
      'beneficiary.nha.gov.in पर मोबाइल ओटीपी और राशन कार्ड से पात्रता जांचें।',
      'आयुष्मान कार्ड डाउनलोड करने के लिए आधार ई-केवाईसी पूरा करें।',
    ],
    officialUrl: 'https://beneficiary.nha.gov.in/',
    lastVerified: '2026-10-20',
    isPrototypeDataset: true,
  },
  {
    id: 'ayushman-vaya-vandana',
    level: 'Central',
    category: 'Healthcare',
    ministryEn: 'National Health Authority (MoHFW)',
    ministryHi: 'राष्ट्रीय स्वास्थ्य प्राधिकरण (स्वास्थ्य मंत्रालय)',
    titleEn: 'Ayushman Vaya Vandana Senior Citizen Cover (70+)',
    titleHi: 'आयुष्मान वय वंदना वरिष्ठ नागरिक स्वास्थ्य कवर (70+)',
    benefitEn: 'Dedicated ₹5 lakh annual health cover for all Indian senior citizens aged 70 years and above regardless of income.',
    benefitHi: 'आय की परवाह किए बिना 70 वर्ष और उससे अधिक आयु के सभी वरिष्ठ नागरिकों के लिए ₹5 लाख का वार्षिक स्वास्थ्य कवर।',
    eligibilitySummaryEn: 'Indian citizens aged 70 years or older across all income brackets.',
    eligibilitySummaryHi: 'सभी आय वर्गों के 70 वर्ष या उससे अधिक आयु के भारतीय नागरिक।',
    rules: { minAge: 70, residence: 'Both' },
    documentsRequiredEn: ['Aadhaar Card (confirming age 70+)', 'Mobile Number for OTP'],
    documentsRequiredHi: ['आधार कार्ड (आयु 70+ प्रमाण हेतु)', 'ओटीपी के लिए मोबाइल नंबर'],
    applicationStepsEn: [
      'Open the Ayushman App or beneficiary.nha.gov.in and select "70+ Senior Citizen Enrollment".',
      'Authenticate via Aadhaar OTP and generate Vaya Vandana Card.',
    ],
    applicationStepsHi: [
      'आयुष्मान ऐप या beneficiary.nha.gov.in खोलें और "70+ वरिष्ठ नागरिक नामांकन" चुनें।',
      'आधार ओटीपी से सत्यापन करें और वय वंदना कार्ड प्राप्त करें।',
    ],
    officialUrl: 'https://beneficiary.nha.gov.in/',
    lastVerified: '2026-10-20',
    isPrototypeDataset: true,
  },
  {
    id: 'pm-vishwakarma',
    level: 'Central',
    category: 'Skill & Livelihood',
    ministryEn: 'Ministry of Micro, Small & Medium Enterprises (MSME)',
    ministryHi: 'सूक्ष्म, लघु और मध्यम उद्यम मंत्रालय (MSME)',
    titleEn: 'PM Vishwakarma Artisan Support Scheme',
    titleHi: 'पीएम विश्वकर्मा कारीगर सहायता योजना',
    benefitEn: 'Skill training stipend (₹500/day), ₹15,000 toolkit e-voucher, and collateral-free enterprise credit at 5% interest.',
    benefitHi: 'प्रशिक्षण भत्ता (₹500/दिन), ₹15,000 टूलकिट ई-वाउचर और 5% ब्याज पर बिना गारंटी ऋण।',
    eligibilitySummaryEn: 'Traditional artisans and craftspeople aged 18+ in recognized trades.',
    eligibilitySummaryHi: 'मान्यता प्राप्त पारंपरिक व्यवसायों में लगे 18+ वर्ष के कारीगर और शिल्पकार।',
    rules: { minAge: 18, occupations: ['Artisan / Self-Employed'], residence: 'Both' },
    documentsRequiredEn: ['Aadhaar Card', 'Aadhaar-linked Bank Account', 'Ration Card'],
    documentsRequiredHi: ['आधार कार्ड', 'आधार से जुड़ा बैंक खाता', 'राशन कार्ड'],
    applicationStepsEn: [
      'Visit nearest Common Service Centre (CSC) with Aadhaar and bank passbook.',
      'Complete biometric authentication and Gram Panchayat / ULB verification.',
    ],
    applicationStepsHi: [
      'आधार और बैंक पासबुक के साथ नजदीकी जन सेवा केंद्र (CSC) पर जाएं।',
      'बायोमेट्रिक सत्यापन और ग्राम पंचायत / शहरी निकाय पुष्टि पूरी करें।',
    ],
    officialUrl: 'https://pmvishwakarma.gov.in/',
    lastVerified: '2026-10-11',
    isPrototypeDataset: true,
  },
  {
    id: 'pm-svanidhi',
    level: 'Central',
    category: 'Skill & Livelihood',
    ministryEn: 'Ministry of Housing and Urban Affairs (MoHUA)',
    ministryHi: 'आवासन और शहरी कार्य मंत्रालय (MoHUA)',
    titleEn: 'PM SVANidhi Street Vendor Micro-Credit Scheme',
    titleHi: 'पीएम स्वनिधि स्ट्रीट वेंडर सूक्ष्म ऋण योजना',
    benefitEn: 'Collateral-free working capital loans (₹10,000 -> ₹20,000 -> ₹50,000) with 7% interest subsidy and cashback.',
    benefitHi: 'बिना गारंटी कार्यशील पूंजी ऋण (₹10,000 से ₹50,000) और 7% ब्याज सब्सिडी।',
    eligibilitySummaryEn: 'Urban street vendors aged 18+ holding vending certificate or Letter of Recommendation.',
    eligibilitySummaryHi: 'शहरी स्ट्रीट वेंडर (आयु 18+) जिनके पास वेंडिंग प्रमाणपत्र या अनुशंसा पत्र है।',
    rules: {
      minAge: 18,
      occupations: ['Artisan / Self-Employed', 'Unorganized Worker'],
      residence: 'Urban',
    },
    documentsRequiredEn: ['Aadhaar Card', 'Certificate of Vending / ULB Letter', 'Bank Account'],
    documentsRequiredHi: ['आधार कार्ड', 'वेंडिंग प्रमाणपत्र / शहरी निकाय पत्र', 'बैंक खाता'],
    applicationStepsEn: [
      'Apply on pmsvanidhi.mohua.gov.in or via your nearest CSC / Municipal Town Vending Committee.',
      'Select preferred lending bank and submit digital KYC.',
    ],
    applicationStepsHi: [
      'pmsvanidhi.mohua.gov.in या नजदीकी CSC / नगर निकाय के माध्यम से आवेदन करें।',
      'पसंदीदा बैंक चुनें और डिजिटल केवाईसी सबमिट करें।',
    ],
    officialUrl: 'https://pmsvanidhi.mohua.gov.in/',
    lastVerified: '2026-10-05',
    isPrototypeDataset: true,
  },
  {
    id: 'pm-shram-yogi',
    level: 'Central',
    category: 'Skill & Livelihood',
    ministryEn: 'Ministry of Labour and Employment',
    ministryHi: 'श्रम एवं रोजगार मंत्रालय',
    titleEn: 'PM Shram Yogi Maan-dhan (PM-SYM) Pension',
    titleHi: 'पीएम श्रम योगी मान-धन (PM-SYM) पेंशन योजना',
    benefitEn: 'Assured minimum monthly pension of ₹3,000 after age 60 with matching government co-contribution.',
    benefitHi: '60 वर्ष की आयु के बाद ₹3,000 की न्यूनतम मासिक पेंशन और सरकार का समान योगदान।',
    eligibilitySummaryEn: 'Unorganized workers aged 18–40 with monthly income up to ₹15,000 (₹1.8L/yr).',
    eligibilitySummaryHi: '18–40 वर्ष के असंगठित श्रमिक जिनकी मासिक आय ₹15,000 तक है।',
    rules: {
      minAge: 18,
      maxAge: 40,
      maxAnnualIncomeInr: 250000,
      occupations: ['Unorganized Worker', 'Artisan / Self-Employed'],
      residence: 'Both',
    },
    documentsRequiredEn: ['Aadhaar Card', 'Savings Bank Account / Jan Dhan Account', 'e-Shram UAN (if available)'],
    documentsRequiredHi: ['आधार कार्ड', 'बचत / जन धन बैंक खाता', 'ई-श्रम कार्ड (यदि उपलब्ध हो)'],
    applicationStepsEn: [
      'Self-enroll via maandhan.in or visit a nearby CSC.',
      'Pay initial monthly contribution (₹55–₹200 based on entry age) to receive PM-SYM card.',
    ],
    applicationStepsHi: [
      'maandhan.in पर स्वयं पंजीकरण करें या नजदीकी CSC केंद्र जाएं।',
      'PM-SYM कार्ड प्राप्त करने के लिए प्रारंभिक मासिक अंशदान जमा करें।',
    ],
    officialUrl: 'https://maandhan.in/',
    lastVerified: '2026-10-04',
    isPrototypeDataset: true,
  },
  {
    id: 'pm-kisan',
    level: 'Central',
    category: 'Agriculture & Rural',
    ministryEn: 'Ministry of Agriculture & Farmers Welfare',
    ministryHi: 'कृषि एवं किसान कल्याण मंत्रालय',
    titleEn: 'Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)',
    titleHi: 'प्रधानमंत्री किसान सम्मान निधि (पीएम-किसान)',
    benefitEn: '₹6,000 annual income support transferred directly in three equal ₹2,000 installments.',
    benefitHi: 'तीन बराबर ₹2,000 की किश्तों में ₹6,000 वार्षिक प्रत्यक्ष आय सहायता।',
    eligibilitySummaryEn: 'Landholding farmer families aged 18+ with cultivable land records.',
    eligibilitySummaryHi: 'कृषि योग्य भूमि अभिलेख वाले 18+ वर्षीय भूमिधारक किसान परिवार।',
    rules: { minAge: 18, occupations: ['Farmer'], residence: 'Both' },
    documentsRequiredEn: ['Aadhaar Card (e-KYC)', 'Landholding / Khatauni Record', 'Aadhaar-Seeded Bank Account'],
    documentsRequiredHi: ['आधार कार्ड (ई-केवाईसी)', 'भूमि स्वामित्व / खतौनी अभिलेख', 'आधार से जुड़ा बैंक खाता'],
    applicationStepsEn: [
      'Register under Farmers Corner on pmkisan.gov.in or via local Patwari / Revenue office.',
      'Complete mandatory Aadhaar e-KYC and land seeding verification.',
    ],
    applicationStepsHi: [
      'pmkisan.gov.in के फार्मर्स कॉर्नर या स्थानीय राजस्व कार्यालय में पंजीकरण करें।',
      'अनिवार्य आधार ई-केवाईसी और भूमि सत्यापन पूरा करें।',
    ],
    officialUrl: 'https://pmkisan.gov.in/',
    lastVerified: '2026-10-18',
    isPrototypeDataset: true,
  },
  {
    id: 'raitha-shakti-ka',
    level: 'Karnataka State',
    category: 'Agriculture & Rural',
    ministryEn: 'Department of Agriculture, Government of Karnataka',
    ministryHi: 'कृषि विभाग, कर्नाटक सरकार',
    titleEn: 'Karnataka Raitha Vidya Nidhi & Farmer Support',
    titleHi: 'कर्नाटक रैत विद्या निधि एवं किसान सहायता',
    benefitEn: 'Annual scholarship support (₹2,500 to ₹11,000) for children of Karnataka farmers pursuing post-matric education.',
    benefitHi: 'कर्नाटक के किसानों के बच्चों को पोस्ट-मैट्रिक शिक्षा के लिए वार्षिक छात्रवृत्ति (₹2,500 से ₹11,000)।',
    eligibilitySummaryEn: 'Students in Karnataka from farmer families pursuing secondary/higher education.',
    eligibilitySummaryHi: 'माध्यमिक/उच्च शिक्षा प्राप्त कर रहे कर्नाटक के किसान परिवारों के छात्र।',
    rules: {
      minAge: 14,
      maxAge: 28,
      states: ['Karnataka'],
      occupations: ['Student', 'Farmer'],
      minEducation: 'Secondary',
      residence: 'Both',
    },
    documentsRequiredEn: ['Student Aadhaar & SSP ID', 'Parent FRUITS / Farmer ID', 'College Bonafide / Admission Proof'],
    documentsRequiredHi: ['छात्र आधार व SSP आईडी', 'अभिभावक FRUITS किसान आईडी', 'कॉलेज प्रवेश प्रमाण'],
    applicationStepsEn: [
      'Create or log into your State Scholarship Portal (SSP) account.',
      'Link parent FRUITS ID and college registration number.',
    ],
    applicationStepsHi: [
      'राज्य छात्रवृत्ति पोर्टल (SSP) पर लॉग इन करें।',
      'अभिभावक की FRUITS आईडी और कॉलेज पंजीकरण संख्या लिंक करें।',
    ],
    officialUrl: 'https://ssp.postmatric.karnataka.gov.in/',
    lastVerified: '2026-10-06',
    isPrototypeDataset: true,
  },
  {
    id: 'nsp-post-matric',
    level: 'Central',
    category: 'Education',
    ministryEn: 'Ministry of Social Justice / Minority Affairs (NSP)',
    ministryHi: 'सामाजिक न्याय एवं अधिकारिता मंत्रालय (NSP)',
    titleEn: 'National Scholarship Portal (NSP) Post-Matric Scholarship',
    titleHi: 'राष्ट्रीय छात्रवृत्ति पोर्टल (NSP) पोस्ट-मैट्रिक छात्रवृत्ति',
    benefitEn: 'Tuition fee reimbursement and maintenance allowance for eligible students from low-income households.',
    benefitHi: 'कम आय वाले परिवारों के पात्र छात्रों को ट्यूशन शुल्क और निर्वाह भत्ता सहायता।',
    eligibilitySummaryEn: 'Students aged 15–30 who have completed Secondary education with family income up to ₹2.5 lakh.',
    eligibilitySummaryHi: 'माध्यमिक शिक्षा पूरी कर चुके 15–30 वर्ष के छात्र जिनकी पारिवारिक आय ₹2.5 लाख तक है।',
    rules: {
      minAge: 15,
      maxAge: 30,
      maxAnnualIncomeInr: 250000,
      occupations: ['Student'],
      minEducation: 'Secondary',
      residence: 'Both',
    },
    documentsRequiredEn: ['Aadhaar Card & OTR ID', 'Income Certificate', 'Previous Marksheet', 'Institution Fee Receipt'],
    documentsRequiredHi: ['आधार कार्ड और OTR आईडी', 'आय प्रमाणपत्र', 'पिछली अंकतालिका', 'संस्थान शुल्क रसीद'],
    applicationStepsEn: [
      'Generate One Time Registration (OTR) on scholarships.gov.in.',
      'Submit Post-Matric application with institute verification before annual deadline.',
    ],
    applicationStepsHi: [
      'scholarships.gov.in पर वन टाइम रजिस्ट्रेशन (OTR) बनाएं।',
      'वार्षिक अंतिम तिथि से पहले संस्थान सत्यापन सहित आवेदन जमा करें।',
    ],
    officialUrl: 'https://scholarships.gov.in/',
    lastVerified: '2026-10-16',
    isPrototypeDataset: true,
  },
];

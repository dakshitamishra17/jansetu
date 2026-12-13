import type { ComplaintStatus, Language } from '../types';
import { knTranslations, mrTranslations } from './mrKnTranslations';

export const STATUS_LABELS: Record<ComplaintStatus, Record<Language, string>> = {
  Submitted: {
    en: 'Submitted',
    hi: 'दर्ज किया गया',
    mr: 'नोंदवलेले',
    kn: 'ಸಲ್ಲಿಸಲಾಗಿದೆ',
  },
  'Under Review': {
    en: 'Under Review',
    hi: 'समीक्षाधीन',
    mr: 'पुनरावलोकनाधीन',
    kn: 'ಪರಿಶೀಲನೆಯಲ್ಲಿದೆ',
  },
  Assigned: {
    en: 'Assigned',
    hi: 'विभाग को आवंटित',
    mr: 'विभागास नेमलेले',
    kn: 'ವಿಭಾಗಕ್ಕೆ ನಿಯೋಜಿಸಲಾಗಿದೆ',
  },
  'In Progress': {
    en: 'In Progress',
    hi: 'कार्य प्रगति पर',
    mr: 'काम प्रगतीपथावर',
    kn: 'ಪ್ರಗತಿಯಲ್ಲಿದೆ',
  },
  Resolved: {
    en: 'Resolved',
    hi: 'समाधान हो गया',
    mr: 'सोडवलेले',
    kn: 'ಪರಿಹರಿಸಲಾಗಿದೆ',
  },
  Reopened: {
    en: 'Reopened',
    hi: 'पुनः खोला गया',
    mr: 'पुन्हा उघडलेले',
    kn: 'ಮತ್ತೆ ತೆರೆಯಲಾಗಿದೆ',
  },
};

export function pickLang(
  lang: Language,
  map: { en: string; hi?: string; mr?: string; kn?: string }
): string {
  return map[lang] || map.en;
}

export const translations = {
  en: {
    brandName: 'JANSETU',
    brandTagline: 'Connecting Citizens. Simplifying Governance.',
    brandSub: 'Citizen Governance Portal',
    prototypeBadge: 'Prototype',
    nav: {
      home: 'Home',
      services: 'Civic Services',
      track: 'Track Complaint',
      schemes: 'Government Schemes',
      help: 'Help',
      signIn: 'Sign In',
      dashboard: 'Dashboard',
      signOut: 'Sign Out',
    },
    bottomNav: {
      home: 'Home',
      services: 'Services',
      track: 'Track',
      schemes: 'Schemes',
      help: 'Help',
    },
    hero: {
      kicker: 'Citizen Governance Platform · Prototype',
      title: 'Connecting Citizens. Simplifying Governance.',
      subtitle:
        'JANSETU helps you register municipal complaints, interpret utility and property tax bills, understand official notices, and discover government welfare schemes in clear, actionable language.',
      primaryCta: 'Explore Civic Services',
      secondaryCta: 'Track a Complaint',
      captionTitle: 'Citizen Assistance Desk (Prototype Preview)',
      captionText: 'Bilingual support in English and Hindi across grievance tracking, bill reading, and scheme eligibility.',
    },
    fourWays: {
      kicker: 'Core Capabilities',
      title: 'Four Ways JANSETU Assists You',
      cards: [
        {
          num: '01',
          title: 'Civic Complaint Registration & Status Tracking',
          desc: 'File municipal issues covering water supply, road repairs, sanitation, and streetlights, and follow resolution stages in real time.',
          cta: 'File or Track Grievance',
          path: '/dashboard/complaints',
        },
        {
          num: '02',
          title: 'Utility & Property Tax Bill Interpretation',
          desc: 'Break down electricity, water, and municipal property tax bills into plain-language line items with due-date and surcharge clarity.',
          cta: 'Interpret a Bill',
          path: '/dashboard/bills',
        },
        {
          num: '03',
          title: 'Government Forms & Notices Understanding',
          desc: 'Translate complex official notices, municipal circulars, and application forms into clear step-by-step preparation checklists.',
          cta: 'Understand a Notice',
          path: '/dashboard/documents',
        },
        {
          num: '04',
          title: 'Government Scheme Eligibility Discovery',
          desc: 'Check Union and State welfare schemes with rule-based eligibility matching, required documents, and verified official links.',
          cta: 'Check Eligibility',
          path: '/schemes',
        },
      ],
    },
    howItWorks: {
      kicker: 'Process',
      title: 'How It Works',
      steps: [
        {
          num: '01',
          title: 'Select Your Civic Need',
          desc: 'Choose whether you want to file or track a grievance, decode a utility bill, review an official notice, or explore government schemes.',
        },
        {
          num: '02',
          title: 'Provide Details or Upload Document',
          desc: 'Enter location and description, upload a readable bill or notice, or enter household profile parameters in English or Hindi.',
        },
        {
          num: '03',
          title: 'Receive Clear Guidance & Track Progress',
          desc: 'Get structured plain-language explanations, actionable checklists, or verified complaint reference timelines in your citizen workspace.',
        },
      ],
    },
    directory: {
      kicker: 'Civic Reference Directory · Prototype',
      title: 'Essential Civic Directory',
      subtitle:
        'Curated public links and transparency commitments for citizen grievances, municipal helplines, and official welfare disclosures.',
      items: [
        {
          title: 'Municipal & Utility Helplines',
          desc: 'Reference directory for water supply, road maintenance, streetlight faults, and emergency numbers.',
          action: 'View Helplines',
          path: '/help',
        },
        {
          title: 'Public Grievance Lookup',
          desc: 'Check sanitized resolution progress using a reference number without exposing private citizen details.',
          action: 'Track Reference',
          path: '/track',
        },
      ],
      safeguards: [
        {
          title: 'Client-Side PII Masking',
          desc: 'Guidance to mask account numbers, property IDs, and personal identifiers before uploading documents.',
        },
        {
          title: 'Zero Third-Party Sharing',
          desc: 'Citizen records remain isolated inside your authenticated session and are never sold or shared externally.',
        },
        {
          title: 'Saved Workspace Control',
          desc: 'Manage your saved analyses, scheme bookmarks, and profile details from your citizen dashboard.',
        },
        {
          title: 'Transparent Prototype Labeling',
          desc: 'All demonstration records and sample directories are clearly marked as Prototype across every screen.',
        },
      ],
    },
    faq: {
      kicker: 'Questions',
      title: 'Frequently Asked Questions',
      items: [
        {
          q: 'Is JANSETU an official government portal?',
          a: 'No. JANSETU is an independent prototype citizen-assistance platform designed to help residents understand civic processes, interpret bills and notices, and organize grievances clearly alongside official municipal channels.',
        },
        {
          q: 'Which languages are supported?',
          a: 'JANSETU supports English and Hindi across the public website, citizen dashboard navigation, and supported plain-language explanations.',
        },
        {
          q: 'How is my uploaded bill or notice handled?',
          a: 'Documents are processed securely through server-side routes so API keys never reach your browser. Saved records are stored strictly under your authenticated citizen account.',
        },
        {
          q: 'Can I track a complaint without signing in?',
          a: 'Yes. Public reference lookup shows sanitized status, general area, department, and public milestone notes. Full complaint records and private evidence require signing in.',
        },
        {
          q: 'How are administrator accounts created?',
          a: 'Public registration creates citizen accounts only. Department administrator permissions are assigned separately in the database and cannot be selected during sign-up.',
        },
      ],
    },
    footer: {
      disclosureTitle: 'Prototype Disclosure',
      disclosureBody:
        'Developed as a demonstration civic governance platform. JANSETU is not an official government portal and does not transmit live submissions to municipal authorities.',
      colServices: 'Civic Services',
      colSupport: 'Help & Support',
      colPolicies: 'Policies & Access',
      links: {
        allServices: 'All Civic Services',
        track: 'Track Complaint',
        schemes: 'Government Schemes',
        bills: 'Bill Interpreter',
        docs: 'Document Assistant',
        help: 'Helplines & Support',
        signIn: 'Citizen Sign In',
        register: 'Create Citizen Account',
        privacy: 'Privacy & Data Hygiene',
        terms: 'Prototype Terms of Use',
        accessibility: 'Accessibility & Bilingual Support',
      },
      copyright: 'JANSETU Prototype · Citizen Governance & Assistance Platform',
    },
    servicesPage: {
      kicker: 'Public Service Directory · Prototype',
      title: 'Civic Services Assisted by JANSETU',
      subtitle: 'Select any citizen module below. Signing in opens your personal persistent workspace.',
      openModule: 'Open Module',
      signInToOpen: 'Sign In to Open',
    },
    trackPage: {
      kicker: 'Public & Citizen Dossier Lookup',
      title: 'Track Citizen Grievance Dossier',
      subtitle:
        'Enter your complaint reference number to view sanitized status milestones and department updates.',
      placeholder: 'Enter reference number (e.g. KA-BLR-2024-8821)',
      submit: 'Check Status',
      tryPrototype: 'Try Prototype Sample: #KA-BLR-2024-8821',
      loading: 'Fetching grievance status...',
      emptyHint: 'Enter a complaint reference number above or test with the clearly labelled Prototype sample record.',
      protoBanner: 'Prototype Demonstration Record — Sample data for workflow verification only.',
      department: 'Department',
      category: 'Category',
      priority: 'Priority',
      generalArea: 'General Area',
      assignedTo: 'Assigned Officer',
      filedOn: 'Filed On',
      lastUpdated: 'Last Updated',
      timelineTitle: 'Status Timeline',
    },
    schemesPage: {
      kicker: 'Welfare Directory · Prototype Dataset',
      title: 'Government Welfare Schemes',
      subtitle:
        'Browse curated Union and State welfare schemes with plain-language benefits, eligibility criteria, and official portal links.',
      searchPlaceholder: 'Search schemes by name, ministry, or benefit...',
      allCategory: 'All',
      eligibilityTitle: 'Eligibility Summary',
      documentsTitle: 'Required Documents',
      lastVerified: 'Last Verified',
      officialLink: 'Official Portal',
      saveScheme: 'Save Scheme',
      savedScheme: 'Saved',
      signInToSave: 'Sign in to save',
      disclaimer:
        'Prototype Dataset: Eligibility summaries are for guidance only. Official authorities make final eligibility determinations.',
    },
    helpPage: {
      kicker: 'Civic Support · Prototype Reference',
      title: 'Civic Municipal Helplines & Help Guide',
      subtitle:
        'Public helpline directory, privacy best practices, and troubleshooting steps for citizens and reviewers.',
      helplinesTitle: 'Municipal & Utility Helplines (Prototype Reference)',
      colDept: 'Department / Agency',
      colService: 'Scope of Assistance',
      colNumber: 'Helpline Number',
      colHours: 'Availability',
      troubleTitle: 'Troubleshooting & Privacy Essentials',
      troubleItems: [
        {
          issue: 'Cannot sign in',
          action: 'Verify your registered email and password. New registrations create Citizen accounts only.',
        },
        {
          issue: 'Empty citizen dashboard',
          action: 'New accounts begin with zero records. File a complaint, bookmark a scheme, or analyze a document to populate real records.',
        },
        {
          issue: 'Privacy best practices',
          action: 'Avoid uploading sensitive real financial or identity documents during prototype demonstrations.',
        },
      ],
    },
    authPage: {
      kicker: 'Citizen Portal Access',
      signInTab: 'Sign In',
      registerTab: 'Create Citizen Account',
      signInTitle: 'Sign in to JANSETU',
      signInSubtitle: 'Access your personal grievance dossier, saved analyses, and scheme bookmarks.',
      registerTitle: 'Register Citizen Account',
      registerSubtitle:
        'Public registration creates a citizen account only. Administrator privileges are assigned separately in the database.',
      nameLabel: 'Full Name',
      namePlaceholder: 'e.g. Aarav Sharma',
      emailLabel: 'Email Address',
      emailPlaceholder: 'you@example.com',
      wardLabel: 'Ward / Locality (Optional)',
      wardPlaceholder: 'e.g. Ward 42, Indiranagar',
      cityLabel: 'City / District (Optional)',
      cityPlaceholder: 'e.g. Bengaluru East',
      passwordLabel: 'Password',
      passwordPlaceholder: 'Minimum 8 characters',
      confirmPasswordLabel: 'Confirm Password',
      confirmPasswordPlaceholder: 'Re-enter password',
      consentLabel:
        'I understand that JANSETU is a prototype civic assistance platform (not an official municipal submission portal) and accept the terms of use.',
      signInBtn: 'Sign In to Dashboard',
      registerBtn: 'Create Citizen Account',
      submitting: 'Please wait...',
      citizenOnlyNote: 'Citizen registration only · Admin role cannot be selected at sign-up',
    },
    dashboard: {
      portalCrumb: 'Portal',
      dashboardCrumb: 'Citizen Dashboard',
      sidebarMain: 'Main Navigation',
      sidebarSystem: 'System & User',
      navItems: {
        overview: 'Overview',
        complaints: 'Civic Complaints',
        track: 'Track Complaint',
        bills: 'Bill Interpreter',
        documents: 'Document Assistant',
        schemes: 'Government Schemes',
        saved: 'Saved Results',
        notifications: 'Notifications',
        help: 'Help & Support',
        settings: 'Settings',
      },
      searchPlaceholder: 'Search services, complaints, schemes...',
      greeting: 'Namaste',
      citizenBadge: 'Citizen Account',
      adminBadge: 'Department Admin',
      wardNotSet: 'Ward not configured',
      welcomeDesc:
        'Welcome to your JanSetu Citizen Desk. View your live municipal petitions, saved utility breakdowns, and bookmarked welfare schemes.',
      fileGrievanceBtn: 'File New Grievance',
      uploadDocBtn: 'Upload Notice / Bill',
      statActive: 'Active Grievances',
      statResolved: 'Resolved Cases',
      statSchemes: 'Saved Schemes',
      statAnalyses: 'Saved Analyses',
      statActiveSub: 'In progress or open',
      statEmptySub: 'No active filings yet',
      statResolvedSub: 'Closed petitions',
      statSchemesSub: 'Bookmarked in profile',
      statAnalysesSub: 'Bills & notices',
      servicesHeader: 'Civic Services Architecture',
      servicesProtoTag: 'Prototype Citizen Desk',
      serviceTiles: [
        {
          kicker: '01 GRIEVANCES',
          title: 'Civic Complaint Registration',
          desc: 'Automated routing guidance, location tagging, and transparent SLA status timeline.',
          path: '/dashboard/complaints',
        },
        {
          kicker: '02 UTILITIES',
          title: 'Utility & Tax Interpreter',
          desc: 'Break down electricity tariff tiers, water charges, property tax items, and due dates.',
          path: '/dashboard/bills',
        },
        {
          kicker: '03 OFFICIAL REVENUE',
          title: 'Circulars & Legal Assistant',
          desc: 'Plain-language digest of official notices, circulars, required documents, and deadlines.',
          path: '/dashboard/documents',
        },
        {
          kicker: '04 DIRECT WELFARE',
          title: 'Welfare Eligibility Radar',
          desc: 'Rule-based eligibility matching across Union and State welfare schemes.',
          path: '/dashboard/schemes',
        },
      ],
      dossierTitle: 'Active Grievance Dossier',
      dossierSubtitle: 'Your real civic complaint records stored in your JANSETU account',
      filterAll: 'All',
      filterActive: 'Active',
      filterResolved: 'Resolved',
      emptyComplaintsTitle: 'No complaints filed yet',
      emptyComplaintsBody:
        'A new citizen account begins with an empty dossier. When you register a civic issue, it will appear here with real-time status updates.',
      emptyComplaintsCta: 'Go to Civic Complaints',
      analysesTitle: 'Document & Utility Tariff Interpretations',
      analysesSubtitle: 'Plain-language breakdowns of bills and official notices saved to your account',
      scanNewBtn: 'Analyze New Bill',
      emptyAnalysesTitle: 'No saved bill or notice analyses yet',
      emptyAnalysesBody:
        'Upload an electricity, water, or property tax bill or government notice to generate a structured explanation and save it here.',
      colDoc: 'Document / Utility',
      colAmount: 'Billed Sum',
      colFlag: 'Audit Flag',
      colDate: 'Due / Saved Date',
      readinessTitle: 'Account Readiness',
      readinessSubtitle: 'Real profile completeness based on your account details',
      profileStrength: 'Citizen Profile Strength',
      completeProfileBtn: 'Complete Profile in Settings',
      savedSchemesTitle: 'Saved Welfare Schemes',
      savedSchemesSubtitle: 'Schemes bookmarked from the directory',
      emptySchemesTitle: 'No schemes bookmarked yet',
      emptySchemesBody: 'Browse Government Schemes to save relevant Union and State programs to your desk.',
      browseSchemesBtn: 'Browse Government Schemes',
      helpdeskTitle: 'Civic Helpdesk & Prototype Info',
      helpdeskBody:
        'This workspace displays strictly your real database records. Sample demonstration items are never mixed into your personal ledger.',
      loadingText: 'Loading your citizen workspace...',
      errorTitle: 'Unable to load dashboard records',
      retryBtn: 'Retry',
      upcomingStepNotice: 'Module scheduled for the next build step',
      upcomingStepDesc:
        'Per the build sequence, Steps 1 and 2 (public portal, citizen authentication, and real-record dashboard) are live now. Interactive grievance submission, Gemini bill/document analysis, and admin workflows will be enabled in Steps 3–6.',
    },
    settingsPage: {
      title: 'Account Settings & Language',
      subtitle: 'Manage your citizen profile details and preferred interface language.',
      saveBtn: 'Save Profile Changes',
      saving: 'Saving...',
      savedSuccess: 'Profile updated successfully.',
      roleLabel: 'Account Role',
      roleHelp: 'Roles are managed strictly in the database.',
    },
    demoMode: {
      title: 'Demo Mode (Prototype Citizen)',
      subtitle: 'Sign in immediately as the labelled demo citizen with sample complaints, reminders, and saved records.',
      buttonLabel: 'Demo Mode — Sign in as Demo Citizen',
      signingIn: 'Signing in Demo Citizen...',
    },
    reminders: {
      panelTitle: 'In-App Bill & Deadline Reminders',
      panelSubtitle: 'Bill due dates and document deadlines (3 days before, 1 day before, and overdue)',
      inAppOnlyNote: 'In-app reminder only — JANSETU does not send email or SMS.',
      emptyTitle: 'No urgent bill due dates or document deadlines',
      emptyBody: 'Bills or notices due within 3 days, 1 day, or overdue will appear here automatically.',
      overdueBadge: 'Overdue',
      due1dBadge: 'Due within 1 day',
      due3dBadge: 'Due within 3 days',
      openRecord: 'Open Record',
    },
    offline: {
      bannerTitle: 'Offline',
      bannerBody:
        'You are offline. You can read previously loaded complaints and saved results, but submitting new data is disabled until you reconnect.',
      readOnlyHint: 'Offline: you can read previously loaded records, but submitting is disabled while offline.',
    },
    onboarding: {
      badge: 'New Citizen Tour · 4 Steps',
      skip: 'Skip Tour',
      back: 'Back',
      next: 'Next',
      finish: 'Get Started',
      replayBtn: '4-Step Tour',
      steps: [
        {
          title: '1. File & Track Civic Complaints',
          body: 'Drop a map pin, attach a photo, review AI category suggestions, see similar complaints within 200 m, and monitor live SLA countdowns.',
        },
        {
          title: '2. Interpret Bills, Notices & Reminders',
          body: 'Upload utility bills or government notices for plain-language explanations, compare bills deterministically, and track 3-day, 1-day, and overdue in-app reminders.',
        },
        {
          title: '3. Discover Welfare Schemes',
          body: 'Run the rule-based Eligibility Navigator across 16 Central & State schemes, track preparation checklists, and download PDF summaries.',
        },
        {
          title: '4. Multilingual Voice, Assistant & Offline Access',
          body: 'Switch among English, Hindi, Marathi, and Kannada anytime, use voice dictation or JANSETU Assistant, and read previously loaded records offline.',
        },
      ],
    },
    officerOverview: {
      tabOverview: 'Overview',
      tabQueue: 'Incoming Queue',
      tabAnalytics: 'Analytics',
      greeting: 'Welcome back',
      departmentScopeBadge: 'Department Scope',
      todayLabel: 'Today',
      refreshBtn: 'Refresh',
      openQueueBtn: 'Go to Queue',
      loadingText: 'Loading department overview...',
      errorTitle: 'Unable to load department overview',
      retryBtn: 'Retry',
      cardAssignedTitle: 'Assigned to me / Open',
      cardAssignedSub: 'assigned to you · open in dept',
      cardOverdueTitle: 'Overdue (Past SLA)',
      cardOverdueSub: 'Open complaints past SLA deadline',
      cardResolvedTodayTitle: 'Resolved Today',
      cardResolvedTodaySub: 'Closed in your department today',
      cardAvgTimeTitle: 'Avg Resolution Time',
      cardAvgTimeSub: 'Mean hours across resolved cases',
      noResolutionData: 'No resolved cases yet',
      hoursUnit: 'hrs',
      categoryChartTitle: 'Complaints by Category',
      categoryChartSubtitle: 'Department complaint distribution from SQLite records',
      categoryEmptyTitle: 'No complaints recorded yet',
      categoryEmptyBody: 'Once citizens submit issues for your department, category counts will appear here.',
      priorityQueueTitle: 'Priority Queue',
      priorityQueueSubtitle: 'Top 5 most urgent open complaints requiring attention',
      priorityEmptyTitle: 'No open complaints in queue',
      priorityEmptyBody: 'All department complaints are currently resolved.',
      openBtn: 'Open',
      overdueBadge: 'OVERDUE',
      openCountLabel: 'open',
      recentActivityTitle: 'Recent Activity',
      recentActivitySubtitle: 'Latest 8 complaint events for your department',
      recentActivityEmptyTitle: 'No recent activity',
      recentActivityEmptyBody: 'Status changes, assignments, and SLA events will appear here.',
    },
  },
  hi: {
    brandName: 'जनसेतु (JANSETU)',
    brandTagline: 'नागरिकों को जोड़ना। शासन को सरल बनाना।',
    brandSub: 'नागरिक शासन पोर्टल',
    prototypeBadge: 'प्रोटोटाइप',
    nav: {
      home: 'होम',
      services: 'नागरिक सेवाएं',
      track: 'शिकायत ट्रैक करें',
      schemes: 'सरकारी योजनाएं',
      help: 'सहायता',
      signIn: 'साइन इन',
      dashboard: 'डैशबोर्ड',
      signOut: 'साइन आउट',
    },
    bottomNav: {
      home: 'होम',
      services: 'सेवाएँ',
      track: 'ट्रैक',
      schemes: 'योजनाएँ',
      help: 'सहायता',
    },
    hero: {
      kicker: 'नागरिक शासन मंच · प्रोटोटाइप',
      title: 'नागरिकों को जोड़ना। शासन को सरल बनाना।',
      subtitle:
        'जनसेतु आपको नगरपालिका शिकायतें दर्ज करने, बिजली-पानी व संपत्ति कर बिलों को समझने, सरकारी नोटिस पढ़ने और कल्याणकारी योजनाओं की पात्रता जानने में सरल भाषा में मदद करता है।',
      primaryCta: 'नागरिक सेवाएं देखें',
      secondaryCta: 'शिकायत ट्रैक करें',
      captionTitle: 'नागरिक सहायता केंद्र (प्रोटोटाइप पूर्वावलोकन)',
      captionText: 'शिकायत ट्रैकिंग, बिल विश्लेषण और योजना पात्रता के लिए अंग्रेजी और हिंदी में द्विभाषी सहायता।',
    },
    fourWays: {
      kicker: 'मुख्य क्षमताएं',
      title: 'जनसेतु आपकी सहायता कैसे करता है',
      cards: [
        {
          num: '01',
          title: 'नागरिक शिकायत पंजीकरण और स्थिति ट्रैकिंग',
          desc: 'जल आपूर्ति, सड़क मरम्मत, स्वच्छता और स्ट्रीटलाइट से जुड़ी समस्याएं दर्ज करें और समाधान चरणों को ट्रैक करें।',
          cta: 'शिकायत दर्ज या ट्रैक करें',
          path: '/dashboard/complaints',
        },
        {
          num: '02',
          title: 'उपयोगिता और संपत्ति कर बिल व्याख्या',
          desc: 'बिजली, पानी और संपत्ति कर बिलों के शुल्कों, देय तिथि और अधिभार को सरल भाषा में समझें।',
          cta: 'बिल समझें',
          path: '/dashboard/bills',
        },
        {
          num: '03',
          title: 'सरकारी फॉर्म और नोटिस की समझ',
          desc: 'जटिल सरकारी नोटिस, परिपत्र और आवेदन पत्रों को चरण-दर-चरण तैयारी चेकलिस्ट में बदलें।',
          cta: 'नोटिस समझें',
          path: '/dashboard/documents',
        },
        {
          num: '04',
          title: 'सरकारी योजना पात्रता खोज',
          desc: 'नियम-आधारित जांच के साथ केंद्र और राज्य की योजनाओं, आवश्यक दस्तावेजों और आधिकारिक लिंक की जानकारी पाएं।',
          cta: 'पात्रता जांचें',
          path: '/schemes',
        },
      ],
    },
    howItWorks: {
      kicker: 'प्रक्रिया',
      title: 'यह कैसे काम करता है',
      steps: [
        {
          num: '01',
          title: 'अपनी नागरिक आवश्यकता चुनें',
          desc: 'चुनें कि आप शिकायत दर्ज/ट्रैक करना चाहते हैं, बिल समझना चाहते हैं, नोटिस पढ़ना चाहते हैं या योजनाएं देखना चाहते हैं।',
        },
        {
          num: '02',
          title: 'विवरण दें या दस्तावेज़ अपलोड करें',
          desc: 'अंग्रेजी या हिंदी में समस्या का विवरण दर्ज करें, पठनीय बिल या नोटिस अपलोड करें, या प्रोफ़ाइल जानकारी भरें।',
        },
        {
          num: '03',
          title: 'स्पष्ट मार्गदर्शन प्राप्त करें और प्रगति ट्रैक करें',
          desc: 'अपने नागरिक कार्यक्षेत्र में सरल व्याख्या, उपयोगी चेकलिस्ट या शिकायत संदर्भ समयरेखा प्राप्त करें।',
        },
      ],
    },
    directory: {
      kicker: 'नागरिक संदर्भ निर्देशिका · प्रोटोटाइप',
      title: 'आवश्यक नागरिक निर्देशिका',
      subtitle:
        'नागरिक शिकायतों, नगरपालिका हेल्पलाइन और आधिकारिक कल्याण जानकारी के लिए संकलित सार्वजनिक लिंक और पारदर्शिता प्रतिबद्धताएं।',
      items: [
        {
          title: 'नगरपालिका और उपयोगिता हेल्पलाइन',
          desc: 'जल आपूर्ति, सड़क मरम्मत, स्ट्रीटलाइट खराबी और आपातकालीन नंबरों की संदर्भ निर्देशिका।',
          action: 'हेल्पलाइन देखें',
          path: '/help',
        },
        {
          title: 'सार्वजनिक शिकायत खोज',
          desc: 'निजी नागरिक विवरण उजागर किए बिना संदर्भ संख्या से समाधान की स्थिति देखें।',
          action: 'संदर्भ ट्रैक करें',
          path: '/track',
        },
      ],
      safeguards: [
        {
          title: 'गोपनीयता और PII सुरक्षा',
          desc: 'दस्तावेज़ अपलोड करने से पहले खाता संख्या और व्यक्तिगत पहचान छिपाने का मार्गदर्शन।',
        },
        {
          title: 'कोई तृतीय-पक्ष साझाकरण नहीं',
          desc: 'आपके रिकॉर्ड आपके प्रमाणित सत्र में सुरक्षित रहते हैं और बाहर साझा नहीं किए जाते।',
        },
        {
          title: 'सहेजे गए कार्यक्षेत्र पर नियंत्रण',
          desc: 'अपने डैशबोर्ड से सहेजे गए विश्लेषण, योजनाएं और प्रोफ़ाइल विवरण प्रबंधित करें।',
        },
        {
          title: 'पारदर्शी प्रोटोटाइप लेबलिंग',
          desc: 'सभी डेमो रिकॉर्ड और निर्देशिकाएं प्रत्येक स्क्रीन पर स्पष्ट रूप से प्रोटोटाइप के रूप में चिह्नित हैं।',
        },
      ],
    },
    faq: {
      kicker: 'प्रश्न',
      title: 'अक्सर पूछे जाने वाले प्रश्न',
      items: [
        {
          q: 'क्या जनसेतु एक आधिकारिक सरकारी पोर्टल है?',
          a: 'नहीं। जनसेतु एक स्वतंत्र प्रोटोटाइप नागरिक-सहायता मंच है जिसे नागरिकों को प्रक्रियाएं समझने, बिल व नोटिस पढ़ने और शिकायतों को व्यवस्थित करने में मदद के लिए बनाया गया है।',
        },
        {
          q: 'कौन-सी भाषाएं समर्थित हैं?',
          a: 'जनसेतु सार्वजनिक वेबसाइट, नागरिक डैशबोर्ड और सहायता सामग्री में अंग्रेजी और हिंदी दोनों का समर्थन करता है।',
        },
        {
          q: 'मेरे अपलोड किए गए बिल या नोटिस को कैसे संभाला जाता है?',
          a: 'दस्तावेज़ सुरक्षित सर्वर मार्गों से संसाधित होते हैं और एपीआई कुंजियां कभी ब्राउज़र में नहीं भेजी जातीं। सहेजे गए रिकॉर्ड केवल आपके खाते में रहते हैं।',
        },
        {
          q: 'क्या मैं साइन इन किए बिना शिकायत ट्रैक कर सकता हूँ?',
          a: 'हाँ। सार्वजनिक खोज में संदर्भ संख्या द्वारा सामान्य स्थिति और विभाग की समयरेखा दिखती है। पूर्ण विवरण के लिए साइन इन आवश्यक है।',
        },
        {
          q: 'प्रशासक खाते कैसे बनाए जाते हैं?',
          a: 'सार्वजनिक पंजीकरण केवल नागरिक खाते बनाता है। विभाग प्रशासक की भूमिका डेटाबेस में अलग से दी जाती है।',
        },
      ],
    },
    footer: {
      disclosureTitle: 'प्रोटोटाइप प्रकटीकरण',
      disclosureBody:
        'यह एक प्रदर्शन नागरिक शासन पोर्टल है। जनसेतु आधिकारिक सरकारी पोर्टल नहीं है और सीधे नगरपालिका प्रणालियों में आवेदन नहीं भेजता।',
      colServices: 'नागरिक सेवाएं',
      colSupport: 'सहायता एवं समर्थन',
      colPolicies: 'नीतियां और पहुंच',
      links: {
        allServices: 'सभी नागरिक सेवाएं',
        track: 'शिकायत ट्रैक करें',
        schemes: 'सरकारी योजनाएं',
        bills: 'बिल व्याख्याकार',
        docs: 'दस्तावेज़ सहायक',
        help: 'हेल्पलाइन और सहायता',
        signIn: 'नागरिक साइन इन',
        register: 'नागरिक खाता बनाएं',
        privacy: 'गोपनीयता एवं डेटा सुरक्षा',
        terms: 'प्रोटोटाइप उपयोग की शर्तें',
        accessibility: 'सुगम्यता और द्विभाषी सहायता',
      },
      copyright: 'जनसेतु प्रोटोटाइप · नागरिक शासन एवं सहायता मंच',
    },
    servicesPage: {
      kicker: 'सार्वजनिक सेवा निर्देशिका · प्रोटोटाइप',
      title: 'जनसेतु द्वारा समर्थित नागरिक सेवाएं',
      subtitle: 'नीचे कोई भी सेवा चुनें। साइन इन करने पर आपका व्यक्तिगत कार्यक्षेत्र खुलता है।',
      openModule: 'मॉड्यूल खोलें',
      signInToOpen: 'खोलने के लिए साइन इन करें',
    },
    trackPage: {
      kicker: 'सार्वजनिक एवं नागरिक शिकायत खोज',
      title: 'नागरिक शिकायत स्थिति ट्रैक करें',
      subtitle: 'स्थिति चरण और विभाग अद्यतन देखने के लिए अपनी शिकायत संदर्भ संख्या दर्ज करें।',
      placeholder: 'संदर्भ संख्या दर्ज करें (जैसे KA-BLR-2024-8821)',
      submit: 'स्थिति जांचें',
      tryPrototype: 'प्रोटोटाइप उदाहरण आज़माएं: #KA-BLR-2024-8821',
      loading: 'शिकायत स्थिति लोड हो रही है...',
      emptyHint: 'ऊपर संदर्भ संख्या दर्ज करें या स्पष्ट रूप से चिह्नित प्रोटोटाइप नमूना रिकॉर्ड देखें।',
      protoBanner: 'प्रोटोटाइप प्रदर्शन रिकॉर्ड — केवल कार्यप्रवाह सत्यापन के लिए नमूना डेटा।',
      department: 'विभाग',
      category: 'श्रेणी',
      priority: 'प्राथमिकता',
      generalArea: 'सामान्य क्षेत्र',
      assignedTo: 'नियुक्त अधिकारी',
      filedOn: 'दर्ज तिथि',
      lastUpdated: 'अंतिम अद्यतन',
      timelineTitle: 'स्थिति समयरेखा',
    },
    schemesPage: {
      kicker: 'कल्याण निर्देशिका · प्रोटोटाइप डेटासेट',
      title: 'सरकारी कल्याण योजनाएं',
      subtitle: 'लाभ, पात्रता मानदंड और आधिकारिक पोर्टल लिंक के साथ केंद्र और राज्य की योजनाएं देखें।',
      searchPlaceholder: 'नाम, मंत्रालय या लाभ से योजना खोजें...',
      allCategory: 'सभी',
      eligibilityTitle: 'पात्रता सारांश',
      documentsTitle: 'आवश्यक दस्तावेज़',
      lastVerified: 'अंतिम सत्यापन',
      officialLink: 'आधिकारिक पोर्टल',
      saveScheme: 'योजना सहेजें',
      savedScheme: 'सहेजा गया',
      signInToSave: 'सहेजने के लिए साइन इन करें',
      disclaimer:
        'प्रोटोटाइप डेटासेट: पात्रता सारांश केवल मार्गदर्शन के लिए हैं। अंतिम निर्णय आधिकारिक विभाग द्वारा किया जाता है।',
    },
    helpPage: {
      kicker: 'नागरिक सहायता · प्रोटोटाइप संदर्भ',
      title: 'नगरपालिका हेल्पलाइन एवं सहायता मार्गदर्शिका',
      subtitle: 'नागरिकों और समीक्षकों के लिए सार्वजनिक हेल्पलाइन निर्देशिका, गोपनीयता नियम और समस्या निवारण।',
      helplinesTitle: 'नगरपालिका एवं उपयोगिता हेल्पलाइन (प्रोटोटाइप संदर्भ)',
      colDept: 'विभाग / एजेंसी',
      colService: 'सहायता क्षेत्र',
      colNumber: 'हेल्पलाइन नंबर',
      colHours: 'उपलब्धता',
      troubleTitle: 'समस्या निवारण एवं गोपनीयता',
      troubleItems: [
        {
          issue: 'साइन इन नहीं हो पा रहा',
          action: 'अपना पंजीकृत ईमेल और पासवर्ड जांचें। नया पंजीकरण केवल नागरिक खाता बनाता है।',
        },
        {
          issue: 'खाली नागरिक डैशबोर्ड',
          action: 'नए खाते में प्रारंभ में शून्य रिकॉर्ड होते हैं। शिकायत दर्ज करने या योजना सहेजने पर वास्तविक रिकॉर्ड दिखेंगे।',
        },
        {
          issue: 'गोपनीयता सुरक्षा',
          action: 'प्रोटोटाइप प्रदर्शन के दौरान संवेदनशील वास्तविक पहचान या वित्तीय दस्तावेज़ अपलोड करने से बचें।',
        },
      ],
    },
    authPage: {
      kicker: 'नागरिक पोर्टल प्रवेश',
      signInTab: 'साइन इन',
      registerTab: 'नागरिक खाता बनाएं',
      signInTitle: 'जनसेतु में साइन इन करें',
      signInSubtitle: 'अपनी शिकायतों, सहेजे गए विश्लेषणों और योजनाओं तक पहुंचें।',
      registerTitle: 'नागरिक खाता पंजीकरण',
      registerSubtitle:
        'सार्वजनिक पंजीकरण केवल नागरिक खाता बनाता है। प्रशासक अधिकार केवल डेटाबेस में अलग से दिए जाते हैं।',
      nameLabel: 'पूरा नाम',
      namePlaceholder: 'जैसे आरव शर्मा',
      emailLabel: 'ईमेल पता',
      emailPlaceholder: 'you@example.com',
      wardLabel: 'वार्ड / मोहल्ला (वैकल्पिक)',
      wardPlaceholder: 'जैसे वार्ड 42, इंदिरानगर',
      cityLabel: 'शहर / जिला (वैकल्पिक)',
      cityPlaceholder: 'जैसे बेंगलुरु पूर्व',
      passwordLabel: 'पासवर्ड',
      passwordPlaceholder: 'कम से कम 8 अक्षर',
      confirmPasswordLabel: 'पासवर्ड की पुष्टि करें',
      confirmPasswordPlaceholder: 'पासवर्ड पुनः दर्ज करें',
      consentLabel:
        'मैं समझता/समझती हूँ कि जनसेतु एक प्रोटोटाइप नागरिक सहायता मंच है (आधिकारिक सरकारी पोर्टल नहीं) और उपयोग की शर्तों से सहमत हूँ।',
      signInBtn: 'डैशबोर्ड में साइन इन करें',
      registerBtn: 'नागरिक खाता बनाएं',
      submitting: 'कृपया प्रतीक्षा करें...',
      citizenOnlyNote: 'केवल नागरिक पंजीकरण · साइन-अप में प्रशासक भूमिका नहीं चुनी जा सकती',
    },
    dashboard: {
      portalCrumb: 'पोर्टल',
      dashboardCrumb: 'नागरिक डैशबोर्ड',
      sidebarMain: 'मुख्य नेविगेशन',
      sidebarSystem: 'सिस्टम और उपयोगकर्ता',
      navItems: {
        overview: 'अवलोकन',
        complaints: 'नागरिक शिकायतें',
        track: 'शिकायत ट्रैक करें',
        bills: 'बिल व्याख्याकार',
        documents: 'दस्तावेज़ सहायक',
        schemes: 'सरकारी योजनाएं',
        saved: 'सहेजे गए परिणाम',
        notifications: 'सूचनाएं',
        help: 'सहायता एवं समर्थन',
        settings: 'सेटिंग्स',
      },
      searchPlaceholder: 'सेवाएं, शिकायतें, योजनाएं खोजें...',
      greeting: 'नमस्ते',
      citizenBadge: 'नागरिक खाता',
      adminBadge: 'विभाग प्रशासक',
      wardNotSet: 'वार्ड निर्धारित नहीं',
      welcomeDesc:
        'आपके जनसेतु नागरिक डेस्क में स्वागत है। यहाँ अपनी वास्तविक शिकायतें, सहेजे गए बिल विवरण और बुकमार्क की गई योजनाएं देखें।',
      fileGrievanceBtn: 'नई शिकायत दर्ज करें',
      uploadDocBtn: 'नोटिस / बिल अपलोड करें',
      statActive: 'सक्रिय शिकायतें',
      statResolved: 'सुलझाए गए मामले',
      statSchemes: 'सहेजी गई योजनाएं',
      statAnalyses: 'सहेजे गए विश्लेषण',
      statActiveSub: 'प्रगति पर या खुले मामले',
      statEmptySub: 'अभी कोई सक्रिय शिकायत नहीं',
      statResolvedSub: 'बंद शिकायतें',
      statSchemesSub: 'प्रोफ़ाइल में सहेजी गईं',
      statAnalysesSub: 'बिल और नोटिस',
      servicesHeader: 'नागरिक सेवा संरचना',
      servicesProtoTag: 'प्रोटोटाइप नागरिक डेस्क',
      serviceTiles: [
        {
          kicker: '01 शिकायतें',
          title: 'नागरिक शिकायत पंजीकरण',
          desc: 'स्वचालित विभाग मार्गदर्शन, स्थान टैगिंग और पारदर्शी स्थिति समयरेखा।',
          path: '/dashboard/complaints',
        },
        {
          kicker: '02 उपयोगिता',
          title: 'उपयोगिता एवं कर व्याख्याकार',
          desc: 'बिजली टैरिफ, पानी शुल्क, संपत्ति कर और देय तिथियों का स्पष्ट विवरण।',
          path: '/dashboard/bills',
        },
        {
          kicker: '03 आधिकारिक राजस्व',
          title: 'परिपत्र एवं कानूनी सहायक',
          desc: 'सरकारी नोटिस, परिपत्र, आवश्यक दस्तावेजों और समय-सीमाओं का सरल सारांश।',
          path: '/dashboard/documents',
        },
        {
          kicker: '04 प्रत्यक्ष कल्याण',
          title: 'कल्याण पात्रता रडार',
          desc: 'केंद्र और राज्य की कल्याणकारी योजनाओं में नियम-आधारित पात्रता मिलान।',
          path: '/dashboard/schemes',
        },
      ],
      dossierTitle: 'सक्रिय शिकायत डोज़ियर',
      dossierSubtitle: 'आपके जनसेतु खाते में सहेजे गए वास्तविक नागरिक शिकायत रिकॉर्ड',
      filterAll: 'सभी',
      filterActive: 'सक्रिय',
      filterResolved: 'सुलझी हुई',
      emptyComplaintsTitle: 'अभी कोई शिकायत दर्ज नहीं की गई है',
      emptyComplaintsBody:
        'नए नागरिक खाते में प्रारंभ में कोई शिकायत नहीं होती। जब आप कोई नागरिक समस्या दर्ज करेंगे, तो वह यहाँ दिखेगी।',
      emptyComplaintsCta: 'नागरिक शिकायतों पर जाएं',
      analysesTitle: 'दस्तावेज़ और उपयोगिता बिल विश्लेषण',
      analysesSubtitle: 'आपके खाते में सहेजे गए बिल और सरकारी नोटिस के सरल सारांश',
      scanNewBtn: 'नया बिल विश्लेषित करें',
      emptyAnalysesTitle: 'अभी कोई बिल या नोटिस विश्लेषण सहेजा नहीं गया है',
      emptyAnalysesBody:
        'सरल व्याख्या देखने और यहाँ सहेजने के लिए बिजली, पानी या संपत्ति कर बिल या सरकारी नोटिस अपलोड करें।',
      colDoc: 'दस्तावेज़ / उपयोगिता',
      colAmount: 'कुल राशि',
      colFlag: 'ऑडिट संकेत',
      colDate: 'देय / सहेजी तिथि',
      readinessTitle: 'खाता तैयारी',
      readinessSubtitle: 'आपके प्रोफ़ाइल विवरण पर आधारित वास्तविक पूर्णता',
      profileStrength: 'नागरिक प्रोफ़ाइल पूर्णता',
      completeProfileBtn: 'सेटिंग्स में प्रोफ़ाइल पूरा करें',
      savedSchemesTitle: 'सहेजी गई कल्याण योजनाएं',
      savedSchemesSubtitle: 'निर्देशिका से बुकमार्क की गई योजनाएं',
      emptySchemesTitle: 'अभी कोई योजना सहेजी नहीं गई है',
      emptySchemesBody: 'अपने डेस्क पर उपयोगी योजनाएं जोड़ने के लिए सरकारी योजना निर्देशिका देखें।',
      browseSchemesBtn: 'सरकारी योजनाएं देखें',
      helpdeskTitle: 'नागरिक सहायता डेस्क एवं प्रोटोटाइप सूचना',
      helpdeskBody:
        'यह कार्यक्षेत्र केवल आपके वास्तविक डेटाबेस रिकॉर्ड दिखाता है। आपके व्यक्तिगत खाते में नकली या डेमो डेटा नहीं मिलाया जाता।',
      loadingText: 'आपका नागरिक कार्यक्षेत्र लोड हो रहा है...',
      errorTitle: 'डैशबोर्ड रिकॉर्ड लोड करने में त्रुटि',
      retryBtn: 'पुनः प्रयास करें',
      upcomingStepNotice: 'यह मॉड्यूल अगले निर्माण चरण के लिए निर्धारित है',
      upcomingStepDesc:
        'निर्धारित क्रम के अनुसार चरण 1 और 2 (सार्वजनिक पोर्टल, नागरिक प्रमाणीकरण और वास्तविक-डेटा डैशबोर्ड) अभी सक्रिय हैं। शिकायत निर्माण, जेमिनी बिल/दस्तावेज़ विश्लेषण और प्रशासक कार्यप्रवाह चरण 3–6 में जोड़े जाएंगे।',
    },
    settingsPage: {
      title: 'खाता सेटिंग्स एवं भाषा',
      subtitle: 'अपना नागरिक प्रोफ़ाइल विवरण और पसंदीदा भाषा प्रबंधित करें।',
      saveBtn: 'प्रोफ़ाइल सहेजें',
      saving: 'सहेजा जा रहा है...',
      savedSuccess: 'प्रोफ़ाइल सफलतापूर्वक अद्यतन हो गया।',
      roleLabel: 'खाता भूमिका',
      roleHelp: 'भूमिकाएं केवल डेटाबेस में प्रबंधित की जाती हैं।',
    },
    demoMode: {
      title: 'डेमो मोड (प्रोटोटाइप नागरिक)',
      subtitle: 'नमूना शिकायतों, बिल अनुस्मारकों और सहेजे गए रिकॉर्ड के साथ तुरंत साइन इन करें।',
      buttonLabel: 'डेमो मोड — डेमो नागरिक के रूप में साइन इन करें',
      signingIn: 'डेमो नागरिक साइन इन हो रहा है...',
    },
    reminders: {
      panelTitle: 'इन-ऐप बिल और समय-सीमा अनुस्मारक',
      panelSubtitle: 'बिल देय तिथियां और दस्तावेज़ समय-सीमाएं (3 दिन पहले, 1 दिन पहले और अतिदेय)',
      inAppOnlyNote: 'केवल इन-ऐप अनुस्मारक — जनसेतु ईमेल या एसएमएस नहीं भेजता है।',
      emptyTitle: 'अभी कोई तात्कालिक बिल देय तिथि या दस्तावेज़ समय-सीमा नहीं है',
      emptyBody: '3 दिनों के भीतर देय या अतिदेय बिल व नोटिस समय-सीमाएं यहाँ अपने-आप दिखेंगी।',
      overdueBadge: 'अतिदेय',
      due1dBadge: '1 दिन या आज देय',
      due3dBadge: '3 दिनों में देय',
      openRecord: 'विवरण खोलें',
    },
    offline: {
      bannerTitle: 'ऑफ़लाइन',
      bannerBody:
        'आप ऑफ़लाइन हैं। आप पहले से लोड की गई शिकायतें और सहेजे गए परिणाम पढ़ सकते हैं, लेकिन ऑनलाइन आने तक नया सबमिशन अक्षम है।',
      readOnlyHint: 'ऑफ़लाइन: आप पहले से लोड किए गए रिकॉर्ड पढ़ सकते हैं, लेकिन सबमिट नहीं कर सकते।',
    },
    onboarding: {
      badge: 'नया नागरिक मार्गदर्शन · 4 चरण',
      skip: 'टूर छोड़ें',
      back: 'पीछे',
      next: 'आगे',
      finish: 'शुरू करें',
      replayBtn: '4-चरणीय टूर',
      steps: [
        {
          title: '1. नागरिक शिकायतें दर्ज करें और ट्रैक करें',
          body: 'मानचित्र पर स्थान चुनें, फ़ोटो अपलोड करें, AI सुझाव जांचें, 200 मी के भीतर समान शिकायतें देखें और लाइव SLA काउंटडाउन ट्रैक करें।',
        },
        {
          title: '2. बिल, नोटिस और इन-ऐप अनुस्मारक समझें',
          body: 'उपयोगिता बिल और सरकारी नोटिस सरल भाषा में पढ़ें, बिलों की तुलना करें और 3 दिन / 1 दिन / अतिदेय अनुस्मारक प्राप्त करें।',
        },
        {
          title: '3. कल्याणकारी योजनाओं की पात्रता जांचें',
          body: '16 केंद्र और राज्य योजनाओं में पात्रता जांचें, दस्तावेज़ चेकलिस्ट सहेजें और PDF सारांश डाउनलोड करें।',
        },
        {
          title: '4. बहुभाषी आवाज़, सहायक और ऑफ़लाइन पठन',
          body: 'English, हिंदी, मराठी या ಕನ್ನಡ चुनें, वॉइस डिक्टेशन व JANSETU सहायक का उपयोग करें और ऑफ़लाइन होने पर भी सहेजे गए रिकॉर्ड पढ़ें।',
        },
      ],
    },
    officerOverview: {
      tabOverview: 'अवलोकन',
      tabQueue: 'शिकायत कतार',
      tabAnalytics: 'विश्लेषिकी',
      greeting: 'नमस्ते',
      departmentScopeBadge: 'विभाग कार्यक्षेत्र',
      todayLabel: 'आज की तिथि',
      refreshBtn: 'रीफ्रेश करें',
      openQueueBtn: 'कतार खोलें',
      loadingText: 'विभाग अवलोकन लोड हो रहा है...',
      errorTitle: 'विभाग अवलोकन लोड करने में त्रुटि',
      retryBtn: 'पुनः प्रयास करें',
      cardAssignedTitle: 'मुझे आवंटित / खुले मामले',
      cardAssignedSub: 'आपको आवंटित · विभाग में खुले',
      cardOverdueTitle: 'अतिदेय (SLA से बाहर)',
      cardOverdueSub: 'SLA समय-सीमा पार कर चुके खुले मामले',
      cardResolvedTodayTitle: 'आज सुलझाए गए',
      cardResolvedTodaySub: 'आपके विभाग में आज बंद हुए मामले',
      cardAvgTimeTitle: 'औसत समाधान समय',
      cardAvgTimeSub: 'सुलझे हुए मामलों का औसत समय',
      noResolutionData: 'अभी कोई सुलझा मामला नहीं',
      hoursUnit: 'घंटे',
      categoryChartTitle: 'श्रेणी के अनुसार शिकायतें',
      categoryChartSubtitle: 'डेटाबेस रिकॉर्ड से विभाग की श्रेणीवार स्थिति',
      categoryEmptyTitle: 'अभी कोई शिकायत दर्ज नहीं है',
      categoryEmptyBody: 'आपके विभाग के लिए शिकायतें दर्ज होने पर श्रेणीवार संख्या यहाँ दिखेगी।',
      priorityQueueTitle: 'प्राथमिकता कतार',
      priorityQueueSubtitle: 'शीर्ष 5 सबसे तात्कालिक खुली शिकायतें',
      priorityEmptyTitle: 'कतार में कोई खुला मामला नहीं है',
      priorityEmptyBody: 'आपके विभाग की सभी शिकायतें वर्तमान में सुलझाई जा चुकी हैं।',
      openBtn: 'खोलें',
      overdueBadge: 'अतिदेय',
      openCountLabel: 'खुले',
      recentActivityTitle: 'हाल की गतिविधि',
      recentActivitySubtitle: 'आपके विभाग की नवीनतम 8 शिकायत घटनाएं',
      recentActivityEmptyTitle: 'कोई हालिया गतिविधि नहीं',
      recentActivityEmptyBody: 'स्थिति परिवर्तन, आवंटन और SLA घटनाएं यहाँ दिखेंगी।',
    },
  },
} as const;

export type TranslationShape = typeof translations.en;

function deepMergeWithFallback<T>(base: T, override: unknown): T {
  if (override === undefined || override === null) return base;
  if (typeof base !== 'object' || base === null || Array.isArray(base)) {
    return (override as T) ?? base;
  }
  const result: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  const overObj = typeof override === 'object' ? (override as Record<string, unknown>) : {};
  for (const key of Object.keys(result)) {
    const baseVal = result[key];
    const overVal = overObj[key];
    if (overVal === undefined || overVal === null) continue;
    if (typeof baseVal === 'object' && baseVal !== null && !Array.isArray(baseVal)) {
      result[key] = deepMergeWithFallback(baseVal, overVal);
    } else {
      result[key] = overVal;
    }
  }
  return result as T;
}

const cachedTranslations: Partial<Record<Language, TranslationShape>> = {};

export function getTranslations(lang: Language): TranslationShape {
  if (cachedTranslations[lang]) {
    return cachedTranslations[lang]!;
  }
  let resolved: TranslationShape;
  if (lang === 'en') {
    resolved = translations.en;
  } else if (lang === 'hi') {
    resolved = deepMergeWithFallback(translations.en, translations.hi);
  } else if (lang === 'mr') {
    resolved = deepMergeWithFallback(translations.en, mrTranslations);
  } else if (lang === 'kn') {
    resolved = deepMergeWithFallback(translations.en, knTranslations);
  } else {
    resolved = translations.en;
  }
  cachedTranslations[lang] = resolved;
  return resolved;
}

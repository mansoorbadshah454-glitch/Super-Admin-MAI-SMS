export const DEFAULT_STUDIO_CONTENT = {
  brand: {
    name: 'Mai SMS',
    tagline: 'The Complete School Operating System',
    companyName: 'MAI Tech',
    companyLogoUrl: '/images/mai-tech-logo.jpg',
    primaryColor: '#4f46e5',
    secondaryColor: '#06b6d4',
    logoUrl: '/images/mai-sms-logo.jpg',
  },
  portals: {
    principalLoginUrl: 'https://mai-sms-a8dad.web.app/login',
    teacherAppUrl: '#book-demo',
    parentAppUrl: '#book-demo',
    driverAppUrl: '#book-demo',
  },
  contact: {
    whatsappNumber: '+923001234567',
    phone: '+92 300 1234567',
    email: 'hello@maisms.com',
    address: 'Lahore, Pakistan — Serving Modern Schools Nationwide',
    supportHours: 'Mon–Sat, 8:00 AM – 8:00 PM',
  },
  hero: {
    badge: 'AI-Powered School Ecosystem • Gatekeeper QR • Web · Android · iOS',
    headline: 'Transform Your School Into an',
    highlightText: 'AI-Powered Smart Campus.',
    subheadline:
      'Run your entire school from one screen — with zero fee leakage, zero paperwork, and instant Gatekeeper QR parent alerts.',
    primaryCta: 'Book a 5-Min Live Demo',
    secondaryCta: 'Watch System Tour',
    trustLine: 'Free data migration from Excel • Live in 24 hours • Dedicated WhatsApp onboarding',
    heroImageUrl: '/images/hero-ecosystem.jpg',
  },
  stats: [
    { value: '100%', label: 'Fee Leakage Eliminated', sub: 'Automated receipts & defaulter alerts' },
    { value: '60 sec', label: 'AI Exam Paper Creation', sub: 'Board-formatted papers & keys' },
    { value: '4 Apps', label: '1 Unified Subscription', sub: 'Principal, Teacher, Parent & Driver' },
    { value: '15+ hrs', label: 'Saved Every Week', sub: 'Per principal & admin coordinator' },
  ],
  comparison: {
    badge: 'The Principal Reality Check',
    title: 'Paper Chaos vs. Total Executive Control',
    subtitle:
      'Every month on manual registers silently costs your school lost fees, frustrated parents, and burnt-out teachers. See the difference in 30 seconds.',
    imageUrl: '/images/before-after.jpg',
    beforeTitle: 'Without Mai SMS (Daily Stress)',
    beforePoints: [
      'Uncollected fees & manual receipt books that invite silent leakage',
      'Teachers spending 4+ hours typing & formatting exam papers manually',
      'Parents calling the office non-stop asking about homework, fees & school vans',
      'Fake or tampered School Leaving Certificates hurting school credibility',
      'Zero visibility when you step outside the campus for a single day',
    ],
    afterTitle: 'With Mai SMS (5-Minute Mastery)',
    afterPoints: [
      'Real-time fee collection tracker, instant digital receipts & automated parent reminders',
      'Smart AI Exam Paper Generator builds board-standard papers in under 60 seconds',
      'Parents check live bus GPS, attendance, homework & fee vouchers right on their phone',
      'Tamper-proof QR-Verified School Leaving Certificates (VerifySLC) & Smart ID Cards',
      'Live campus surveillance, instant staff HR payroll & full executive control from anywhere',
    ],
  },
  pricing: {
    badge: 'Simple, Transparent Pricing',
    title: 'Costs Less Than One Missing Fee Slip Per Month',
    subtitle:
      'Choose the plan that fits your campus. Switch to Annual billing and get 1 full month completely FREE — zero hidden setup fees.',
    currency: 'PKR',
    plans: [
      {
        id: 'standard',
        name: 'Standard',
        badge: 'Complete Core Campus',
        monthlyPrice: '12,999',
        yearlyPrice: '11,916',
        yearlyTotal: '142,989',
        yearlySavings: '12,999',
        description: 'Everything your school needs to go 100% paperless & AI-powered — without transport or live CCTV.',
        popular: false,
        ctaText: 'Start Standard Plan',
        features: [
          'Principal Web Portal + Teacher App + Parent App',
          '1-Second Gatekeeper QR Check-In / Check-Out & Digital QR ID Cards',
          'Fee Collections, Instant Receipts & Online Slip Approval',
          'AI Exam Paper Generator & Board Question Bank',
          'QR-Verified School Leaving Certificates (VerifySLC)',
          'School Store (Books & Uniforms), HR Payroll & Excel Importer',
        ],
      },
      {
        id: 'premium',
        name: 'Premium',
        badge: 'Most Popular • All-Inclusive',
        monthlyPrice: '15,999',
        yearlyPrice: '14,666',
        yearlyTotal: '175,989',
        yearlySavings: '15,999',
        description: 'The ultimate AI-powered smart campus — adds Transport, Driver GPS App, Live Cameras & Custom Features.',
        popular: true,
        ctaText: 'Claim Premium + 1 Month Free',
        features: [
          'Everything in Standard Plan included',
          'Complete Transport & Fleet Management System',
          'Driver Mobile App with Live Bus GPS Tracking for Parents',
          'Live Multi-Camera Campus Surveillance Integration',
          'Custom Features & Tailored School Workflows',
          'Priority VIP Onboarding & Dedicated Support Manager',
        ],
      },
    ],
  },
  faqs: [
    {
      question: 'How fast can our school switch from registers or Excel to Mai SMS?',
      answer:
        'Most schools go live within 24 hours. Our Smart Excel Bulk Importer uploads hundreds of students, classes, and fee records in minutes.',
    },
    {
      question: 'Do we need expensive computers or local servers?',
      answer:
        'No! Mai SMS runs 100% in the cloud. Principals can log in from any laptop, tablet, or phone.',
    },
    {
      question: 'Is our school data private and secure from other schools?',
      answer:
        'Yes. Every school operates in a strictly isolated multi-tenant cloud vault backed by Google Firebase enterprise security.',
    },
  ],
  ctaBanner: {
    headline: 'Ready to Upgrade Your School in the Next 5 Minutes?',
    subheadline:
      'See Mai SMS live with your own school name. Zero obligation, zero pressure — just a 5-minute walkthrough.',
    buttonText: 'Schedule My Free 5-Min Demo',
  },
  about: {
    companyLegalName: 'MAI TECH (SMC-PRIVATE) LIMITED',
    registrationBody: 'Securities and Exchange Commission of Pakistan (SECP)',
    registrationNumber: '0359083',
    incorporationDate: 'September 30, 2026',
    incorporationAct: 'Companies Act, 2017 (XIX of 2017) — Limited by Shares',
    secpVerifyUrl: 'https://leap.secp.gov.pk/#/verify-company-info/0359083',
    certificateImageUrl: '/images/secp-certificate.png',
    heroTagline: 'Engineering Next-Generation AI School Infrastructure',
    story:
      'MAI TECH (SMC-PRIVATE) LIMITED is a government-registered technology company dedicated to transforming educational institutions through an AI-Powered Smart School Management System, 1-second Gatekeeper QR safety, and zero-leakage financial automation.',
    mission:
      'To empower every school principal, teacher, parent, and student with world-class, affordable digital infrastructure that eliminates paperwork and builds institutional trust.',
    vision:
      'To become the most trusted education technology powerhouse — powering thousands of paperless, AI-driven smart campuses.',
    ceoName: 'Mansoor Ahmad',
    ceoTitle: 'Founder & Chief Executive Officer (CEO)',
    ceoPhotoUrl: '/images/ceo-mansoor.jpg',
    ceoMessage:
      'We founded MAI TECH (SMC-PRIVATE) LIMITED with a single promise: to give school principals complete control and peace of mind. From instant Gatekeeper QR alerts to AI exam generation and transparent fee collections, our team stands beside every partner school for the long run.',
    officeTitle: 'Kohat Head Office',
    officeAddress: 'Kohat, Khyber Pakhtunkhwa, Pakistan',
    officeHours: 'Monday – Saturday, 9:00 AM – 6:00 PM',
    officeMapUrl: 'https://maps.google.com/?q=Kohat,Khyber+Pakhtunkhwa,Pakistan',
    officePhone: '+92 300 1234567',
    officeEmail: 'info@maischools.com',
    team: [
      {
        id: 'team-1',
        name: 'Hamza Khan',
        role: 'Operations Manager',
        department: 'Operations',
        city: 'Kohat HQ',
        bio: 'Oversees nationwide school onboarding, data migration, and daily campus support operations.',
        photoUrl: '',
        accentColor: '#4f46e5',
      },
      {
        id: 'team-2',
        name: 'Usman Ali',
        role: 'Business Development Officer (BDO)',
        department: 'Growth & Partnerships',
        city: 'Khyber Pakhtunkhwa',
        bio: 'Conducts live 5-minute campus demos and helps school principals transition seamlessly to Mai SMS.',
        photoUrl: '',
        accentColor: '#06b6d4',
      },
      {
        id: 'team-3',
        name: 'Bilal Afridi',
        role: 'Customer Success & Training Lead',
        department: 'School Support',
        city: 'Nationwide',
        bio: 'Trains principals, teachers, and gatekeepers so every partner school goes live within 24 hours.',
        photoUrl: '',
        accentColor: '#10b981',
      },
    ],
  },
};

export function resolvePreviewImage(url, fallback) {
  if (!url) return fallback;
  if (url.startsWith('/images/')) {
    return url.replace('/images/', '/website-images/');
  }
  return url;
}

export function deepMergeContent(target, source) {
  if (!source || typeof source !== 'object') return target;
  const output = { ...target };
  Object.keys(source).forEach((key) => {
    const srcVal = source[key];
    const tgtVal = target[key];
    if (Array.isArray(srcVal)) {
      output[key] = srcVal;
    } else if (
      srcVal &&
      typeof srcVal === 'object' &&
      tgtVal &&
      typeof tgtVal === 'object' &&
      !Array.isArray(tgtVal)
    ) {
      output[key] = deepMergeContent(tgtVal, srcVal);
    } else if (srcVal !== undefined && srcVal !== null) {
      output[key] = srcVal;
    }
  });
  return output;
}

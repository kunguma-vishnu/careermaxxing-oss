/**
 * Hand-written interfaces for every content JSON file, one per file. Each
 * file in content/index.ts is assigned to its typed const via a plain
 * annotated assignment (never `as`), so a missing or renamed key becomes a
 * `tsc --noEmit` failure — this repo's actual verification gate — instead of
 * a silent blank string in production.
 */

// ---------- content/shared ----------

export interface FooterContent {
  links: {
    help: string;
    privacy: string;
    terms: string;
    refundPolicy: string;
  };
  /** Labels for the public SEO/content page links row (components/Footer.tsx). */
  explore: {
    heading: string;
    whatIsCareermaxxing: string;
    careermaxxingGuide: string;
    careermaxxingIndia: string;
    forSoftwareEngineers: string;
    atsResumeChecker: string;
    resumeAnalyzer: string;
    resumeTailoring: string;
    jobMatching: string;
    interviewPreparation: string;
    roadmaps: string;
    hiringNow: string;
    freeResources: string;
  };
  tagline: string;
}

export interface NotFoundContent {
  heading: string;
  body: string;
  goBack: string;
  goHome: string;
  goToProfile: string;
}

export interface ComingSoonContent {
  interestButton: string;
  interestedButton: string;
  workshop: { eyebrow: string; title: string; description: string };
  counselling: { eyebrow: string; title: string; description: string };
}

export interface NavContent {
  brand: string;
  links: {
    jobMatching: string;
    roadmap: string;
    myRoadmap: string;
    pricing: string;
    freeResourcesLine1: string;
    freeResourcesLine2: string;
    freeResourcesMobile: string;
    myProfile: string;
    history: string;
    referrals: string;
    help: string;
  };
  freeMenu: {
    companyLabel: string;
    companySoonBadge: string;
    moreToCome: string;
  };
  credits: {
    label: string;
    tip: string;
  };
  currentPlan: string;
  signOut: string;
  login: string;
  themeLabel: string;
}

// ---------- content/public ----------

export interface HomeContent {
  hero: {
    badge: string;
    headline: string;
    headlineAccent: string;
    subhead: string;
    primaryCta: string;
    secondaryCta: string;
    chipPdf: string;
    chipPrivate: string;
    chipFree: string;
  };
  whatIsIt: {
    heading: string;
    paragraph1: string;
    paragraph2: string;
  };
  howItWorks: {
    heading: string;
    subheading: string;
    steps: {
      upload: { title: string; description: string };
      analyze: { title: string; description: string };
      fix: { title: string; description: string };
      match: { title: string; description: string };
    };
  };
  indianMarket: {
    heading: string;
    body: string;
    chipFreshers: string;
    chipTransitions: string;
    chipCompanies: string;
    chipCities: string;
  };
  rewrite: {
    heading: string;
    subheading: string;
    beforeLabel: string;
    afterLabel: string;
  };
  jobMatch: {
    heading: string;
    subheading: string;
    bandReadout: string;
    gapLabel: string;
    footnote1: string;
    footnote2: string;
    bands: {
      roleMismatch: string;
      notReady: string;
      viable: string;
      strong: string;
      applyNow: string;
    };
  };
  interviewPrep: {
    heading: string;
    hint: string;
    projectPickedBadge: string;
    tradeoffLabel: string;
    promptsLabel: string;
    footnote: string;
    diagramBadge: string;
    defendLabel: string;
  };
  roadmap: {
    heading: string;
    headingAccent: string;
    headingSuffix: string;
    subheading: string;
    interviewReadyTitle: string;
    interviewReadyDescription: string;
    buildProjectTitle: string;
    buildProjectDescription: string;
    moreRolesNote: string;
    paidPlansNote: string;
  };
  portfolio: {
    heading: string;
    subheading: string;
  };
  faq: {
    heading: string;
    items: {
      free: { q: string; a: string };
      jobMatch: { q: string; a: string };
      interviewPrep: { q: string; a: string };
      roadmap: { q: string; a: string };
      credits: { q: string; a: string };
      refund: { q: string; a: string };
    };
  };
  finalCta: {
    buttonLabel: string;
  };
}

export interface FreeContent {
  heading: string;
  subheading: string;
  roadmapsCard: { title: string; descriptionSuffix: string };
  dsa75Card: { title: string; description: string };
  dsaFaqCard: { title: string; description: string };
  footerPrompt: string;
  footerCta: string;
}

export interface PricingContent {
  badge: string;
  heading: string;
  headingAccent: string;
  subhead: string;
  catalogErrorNotice: string;
  mostPopularBadge: string;
  freeIncludedButton: string;
  freeStartButton: string;
  workingButton: string;
  buyButton: string;
  currentPlanLabel: string;
  freePerks: { profileAnalysis: string; portfolioWatermark: string; roadmapLinkedinPortals: string };
  paidPerks: { roadmap: string; linkedinPortals: string; portfolioNoWatermark: string };
  topups: { heading: string; intro: string; disclaimer: string };
  creditUsage: { heading: string; intro: string };
  featureTable: { heading: string; featureColumnLabel: string };
  checkoutErrors: { startFailed: string; scriptLoadFailed: string; networkFailed: string };
  finalCtaButton: string;
}

export interface HelpContent {
  heading: string;
  intro: string;
  sections: {
    whatIsIt: { navLabel: string; body: string };
    uploadAnalyze: { navLabel: string; body1: string; body2: string; body3: string };
    credits: {
      navLabel: string;
      intro: string;
      bulletProfileAnalyze: string;
      bulletJobScan: string;
      bulletCreateResume: string;
      bulletPrepGuide: string;
      bulletPortfolio: string;
      outroPrefix: string;
      pricingLinkLabel: string;
      outroSuffix: string;
    };
    aiReview: { navLabel: string; body1: string; body2: string };
    passes: { navLabel: string; body1: string; body2: string };
    docx: { navLabel: string; body: string };
    roadmap: { navLabel: string; body1: string; body2: string };
    troubleshooting: {
      navLabel: string;
      aiQuotaLabel: string;
      aiQuotaBody: string;
      uploadRejectedLabel: string;
      uploadRejectedBody: string;
      urlWontLoadLabel: string;
      urlWontLoadBody: string;
      stuckSpinnerLabel: string;
      stuckSpinnerBody: string;
      planNotActiveLabel: string;
      planNotActiveBody: string;
    };
    contact: { navLabel: string; configuredPrefix: string; configuredSuffix: string; notConfigured: string };
  };
}

// ---------- content/app ----------

export interface ProfileContent {
  tabs: {
    overview: string;
    optimize: string;
    matches: string;
    linkedin: string;
    apply: string;
    portfolio: string;
  };
  emptyState: {
    heading: string;
    intro: string;
    description: string;
    uploadButton: string;
    hint: string;
  };
}

export interface JobMatchingContent {
  heading: string;
  subheading: string;
  historyLink: string;
  clearWorkspaceButton: string;
  expandAll: string;
  collapseAll: string;
  noResumeNotice: string;
  noResumeCta: string;
}

export interface HistoryContent {
  heading: string;
  subheading: string;
  creditsSpentLabel: string;
  searchPlaceholder: string;
  sortNewest: string;
  sortOldest: string;
  noSearchMatchPrefix: string;
  emptyState: {
    prefix: string;
    analyzeCta: string;
    middle: string;
    matchCta: string;
    suffix: string;
  };
}

export interface RoadmapAppContent {
  heading: string;
  subheading: string;
  sprintLabels: { interviewReady: string; buildProject: string };
  lockedPanel: { heading: string; subheading: string; footnote: string; unlockCta: string };
}

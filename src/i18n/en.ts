export const en = {
  // Onboarding
  appName: 'LegalEyez',
  onbWelcome: 'LegalEyez is your calm, private helper for legal trouble and document checks.',
  onbChooseLanguage: 'Choose your language',
  onbPrivacy: 'Your privacy',
  onbPrivacyBody:
    'Nothing you use in this app is stored on your phone. No history, no accounts.',
  onbConsent: 'Let LegalEyez process my information on the server',
  onbConsentBody:
    'Off by default. If turned on, your recording or document is sent only for the analysis and deleted immediately after. This is still not legal advice.',
  onbDisclaimer: 'What this app is and is not',
  onbDisclaimerBody:
    'LegalEyez gives you information and next steps — it is not a lawyer and this is not legal advice. Risk scores are indicators, not certifications. If you are in danger, call 112 first.',
  onbGetStarted: 'Get Started',
  onbNext: 'Next',
  onbBack: 'Back',

  // Tabs
  tabHome: 'Home',
  tabSettings: 'Settings',

  // Emergency numbers
  numEmergency: 'Emergency',
  numWomen: "Women's helpline",
  numNalsa: 'NALSA · free legal aid',

  // Home
  homeGreeting: 'How can we help?',
  homeSub: 'Private by design. Nothing is saved on this device.',
  cardEmergencyTitle: 'Emergency Help',
  cardEmergencyBody: 'Describe what’s happening — by voice or text — and get a calm step-by-step action plan.',
  cardVerifyTitle: 'Verify a Document',
  cardVerifyBody: 'Scan or upload a document and get a quick authenticity and scam-risk read.',
  nothingSaved: 'Nothing is ever saved on this device.',
  call: 'Call',

  // Emergency
  emergencyTitle: 'Emergency Help',
  emergencyMicHint: 'Hold to describe what’s happening',
  emergencyRecording: 'Listening… tap to stop',
  emergencyMicPermission: 'Microphone is off. You can still type what happened instead.',
  emergencyTextPlaceholder: 'Type what happened…',
  emergencyTextHint: 'Use text instead of voice',
  emergencyConsent: 'Send voice to server for analysis',
  emergencyConsentBody:
    'Off by default. With it on, your recording leaves the phone just for this analysis and is deleted right after.',
  emergencyAnalyze: 'Analyze',
  emergencyAnalyzing: 'Building your action plan…',
  emergencyAnalyzingTips: 'Breathe slowly. If life is in danger, call 112 now.',
  emergencyOffline:
    'You are offline — the analysis service is not reachable. You can still call these numbers directly:',
  emergencyRetry: 'Try again',
  emergencyPlanTitle: 'Your action plan',
  emergencyPlanSub: 'Information only — not legal advice.',
  emergencyCitation: 'Source',
  emergencyNearest: 'Nearest help point',
  emergencyNearestName: 'NALSA free legal aid',
  emergencyOpenMaps: 'Open in maps',
  emergencyRoute: 'Route',
  emergencyDisclaimer:
    'This is information only, not legal advice. For life-threatening danger, call 112.',

  // Verify
  verifyTitle: 'Verify a Document',
  verifySub: 'Scan a document with the camera, or pick one from your files.',
  verifyCamera: 'Open camera',
  verifyCapture: 'Capture',
  verifyPickFile: 'Pick from files',
  verifyScanHint: 'Line the document inside the frame, then capture.',
  verifyNoCamera: 'Camera unavailable — pick a file instead.',
  verifyAnalyzing: 'Analyzing document…',
  verifyAnalyzingSub: 'This usually takes a few seconds.',
  verifyError: 'We could not analyze that document.',
  verifyTryAgain: 'Try again',
  meterAuthenticity: 'Authenticity',
  meterScam: 'Scam intent',
  whyTitle: 'Why',
  whyExpand: 'Show reasons',
  whyCollapse: 'Hide reasons',
  confirmIssuer: 'Confirm with the issuing body',
  confirmIssuerBody:
    'Before acting, ask the organization that issued this document to confirm it is real. Call or visit them — never the person asking you to pay or move money.',
  verifyDisclaimer: 'A risk indicator, not a certification. Information only — not legal advice.',
  tierHigh: 'High risk',
  tierMedium: 'Use caution',
  tierLow: 'Looks consistent',

  // Settings
  settingsTitle: 'Settings',
  settingsLanguage: 'Language',
  settingsLanguageBody: 'Used throughout the app, including Hindi (Devanagari).',
  settingsLocalOnly: 'Local-only mode',
  settingsLocalOnlyBody:
    'Blocks all network calls. Emergency numbers and offline tips keep working.',
  settingsPrivacy: 'Privacy & data',
  settingsPrivacyBody:
    'No history is kept. Recordings and documents are processed and then discarded. Nothing is uploaded unless you turn on the per-action consent.',
  settingsDisclaimer: 'Disclaimers',
  settingsDisclaimerBody:
    'LegalEyez provides information only — it is not a lawyer and not legal advice. Risk scores are indicators, not certifications. In an emergency, always call 112 first.',
  settingsVersion: 'Version 1.0.0',
};

export type Strings = typeof en;

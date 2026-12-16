import type { Strings } from '@/i18n/en';

/**
 * Offline-first action plans. In production these are produced by the
 * backend triage service; when offline (or in local-only mode) the closest
 * matching canned plan is shown so a stressed user always gets something
 * concrete. Every step carries a citation.
 */

export type PlanStep = {
  text: string;
  /** Short source label, e.g. "108 CRZ Act". */
  citation: string;
  /** Optional deep-link: a phone number to dial. */
  call?: string;
};

export type ActionPlan = {
  title: string;
  sub: string;
  steps: PlanStep[];
  nearest: {
    name: string;
    number?: string;
    mapsUrl: string;
    routeUrl: string;
  };
};

const NEAREST = {
  mapsUrl:
    'https://www.google.com/maps/search/NALSA+free+legal+aid+centre?hl=en',
  routeUrl:
    'https://www.google.com/maps/dir/?api=1&destination=NALSA+free+legal+aid+centre',
};

const PLANS = {
  fraud: {
    title: 'If you think you’ve been scammed',
    steps: [
      ['Stop the payment. Do not transfer more money, even if pressured.', 'Bank Fraud Rules 2022'],
      ['Call your bank’s fraud line immediately and ask to block the transaction.', 'RBI Consumer Protection'],
      ['Report to the cybercrime portal (cybercrime.gov.in / 1930).', 'IT Act §66; 1930'],
    ] as [string, string, string?][],
  },
  abuse: {
    title: 'If you are being harassed or abused',
    steps: [
      ['Move to a safe place and note the time, place and who was involved.', 'Evidence guidance'],
      ['Call 1930 (women’s helpline) or 112 for immediate danger.', '1930 / 112'],
      ['File an FIR at the nearest police station; ask for a copy of the report.', 'CrPC §154; NALSA 15100'],
    ] as [string, string, string?][],
  },
  money: {
    title: 'If you were pressured for money or a “fee”',
    steps: [
      ['Do not pay. Ask for the name, registration number and office of the body asking.', 'Consumer Act §21'],
      ['Record who asked, when, and what exact amount was demanded.', 'Evidence guidance'],
      ['Call 1930 for fraud help, or 15100 for free legal counsel.', '1930 / NALSA'],
    ] as [string, string, string?][],
  },
  legal: {
    title: 'Legal document or notice received',
    steps: [
      ['Do not sign or pay anything you don’t understand.', 'General guidance'],
      ['Keep the original and a dated photo of it; read the deadlines it mentions.', 'Evidence guidance'],
      ['Call NALSA 15100 for free advice on your next step.', 'NALSA Helpline'],
    ] as [string, string, string?][],
  },
} as const;

function matchKey(signal: string): keyof typeof PLANS {
  const s = signal.toLowerCase();
  if (/(scam|fraud|paid|money|transfer|upi|blocked|cheat|hack)/.test(s)) return 'fraud';
  if (/(abuse|threat|stalk|harass|violence|hurt|danger|police)/.test(s)) return 'abuse';
  if (/(fee|demand|fine|bribe|pressure|pay)/.test(s)) return 'money';
  return 'legal';
}

export function planFor(t: Strings, signal: string): ActionPlan {
  const plan = PLANS[matchKey(signal)];
  return {
    title: plan.title,
    sub: t.emergencyPlanSub,
    steps: plan.steps.map(([text, citation, call]) => ({ text, citation, call })),
    nearest: {
      name: t.emergencyNearestName,
      number: '15100',
      mapsUrl: NEAREST.mapsUrl,
      routeUrl: NEAREST.routeUrl,
    },
  };
}

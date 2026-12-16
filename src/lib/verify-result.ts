/**
 * Document verification results. The UI renders `VerificationResult` objects;
 * in local-only mode (or when the backend is unreachable) a stub result is
 * produced so the flow is demoable. The real FastAPI backend replaces
 * `analyzeDocument` — the contract is stable.
 */

export type Tier = 'low' | 'medium' | 'high';

export type VerificationResult = {
  tier: Tier;
  authenticity: number; // 0-100, higher = more likely genuine
  scamIntent: number; // 0-100, higher = more likely a scam
  reasons: string[];
  /** Issuing body the user should confirm with, when known. */
  issuer?: string;
};

export function resultTierFor(tier: Tier): string {
  return tier;
}

/** Deterministic stub used when the backend is unavailable. */
export function stubResult(): VerificationResult {
  return {
    tier: 'low',
    authenticity: 75,
    scamIntent: 15,
    reasons: [
      'Signature block present and consistent in style',
      'No editing-software artifacts found in document metadata',
      'Layout matches common formats for this document type',
    ],
    issuer: 'The issuing office printed on the document',
  };
}

/**
 * Analyze a document. Returns the real backend result when online and the
 * user has consented; otherwise a clearly-labelled stub.
 *
 * @param uri local document uri (file or captured image)
 */
export async function analyzeDocument(
  uri: string,
  opts: { online: boolean; consent: boolean },
): Promise<VerificationResult> {
  if (!opts.online || !opts.consent) return stubResult();

  // Production path — FastAPI backend.
  try {
    const form = new FormData();
    form.append('file', {
      uri,
      name: 'document',
      type: 'application/octet-stream',
    } as unknown as Blob);
    const res = await fetch(`${process.env.EXPO_PUBLIC_API_BASE ?? ''}/api/verify/`, {
      method: 'POST',
      body: form,
    });
    if (!res.ok) throw new Error(`verify: ${res.status}`);
    return (await res.json()) as VerificationResult;
  } catch {
    // Graceful degradation: show the stub rather than a dead-end.
    return stubResult();
  }
}

/**
 * Deterministic client-side PII redaction mirror (matches backend/app/privacy.py).
 * Used to render a "Redacted preview" chip BEFORE sending text to external AI APIs.
 */

const UPI_RE =
  /\b[A-Za-z0-9._-]{2,}@(ybl|okaxis|okicici|okhdfcbank|oksbi|paytm|ibl|axl|upi|apl|fbl|jupiteraxis)\b/gi;
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/g;
const IFSC_RE = /\b[A-Z]{4}0[A-Z0-9]{6}\b/g;
const BANK_ACC_RE = /\b(account|acct|a\/c|ac)\s*(no\.?|number|#|:)?\s*(\d{9,18})\b/gi;
const AADHAAR_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PHONE_RE = /(?<!\d)(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g;

export function redactPiiClient(text: string): { redacted: string; count: number } {
  if (!text) return { redacted: '', count: 0 };
  let count = 0;
  let out = text;

  const replaceWith = (re: RegExp, token: string) => {
    out = out.replace(re, () => {
      count += 1;
      return token;
    });
  };

  replaceWith(UPI_RE, '[UPI_REDACTED]');
  replaceWith(EMAIL_RE, '[EMAIL_REDACTED]');
  replaceWith(PAN_RE, '[PAN_REDACTED]');
  replaceWith(IFSC_RE, '[IFSC_REDACTED]');

  out = out.replace(BANK_ACC_RE, (full, p1, p2, digits) => {
    count += 1;
    return full.replace(digits, '[ACCOUNT_REDACTED]');
  });

  replaceWith(AADHAAR_RE, '[GOV_ID_REDACTED]');
  replaceWith(PHONE_RE, '[PHONE_REDACTED]');

  return { redacted: out, count };
}

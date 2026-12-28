/**
 * LegalEYEZ v2 — backend API client (M1: auth + me + classify).
 *
 * The base URL is chosen per platform: on device, the Android emulator
 * reaches the host via 10.0.2.2; iOS simulators share the host network
 * (localhost). Override with EXPO_PUBLIC_API_BASE for real devices.
 */
import { Platform } from 'react-native';

const ANDROID_EMULATOR_HOST = '10.0.2.2';

function defaultBase(): string {
  if (Platform.OS === 'android') {
    return `http://${ANDROID_EMULATOR_HOST}:8000`;
  }
  return 'http://127.0.0.1:8000';
}

export const API_BASE: string = process.env.EXPO_PUBLIC_API_BASE || defaultBase();

// ---------------- types (mirror backend/app/main.py) ----------------

export interface PublicUser {
  id: number;
  email: string | null;
  phone: string | null;
  preferred_language: 'en' | 'hi';
  local_only: boolean;
  ai_sharing_opt_in: boolean;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: PublicUser;
}

export interface DocType {
  id: string;
  label_en: string;
  label_hi: string;
  keywords: string[];
}

export interface ClassifyResult {
  doc_type: string;
  label_en: string;
  label_hi: string;
  confidence: number;
  evidence: string[];
  forced?: boolean;
  note: string | null;
}

/** Mirrors the backend /api/verify contract (backend/app/classifier.py verify()). */
export interface VerifyResult {
  doc_type: string;
  label_en: string;
  label_hi: string;
  confidence: number;
  verdict_level: string;
  verdict_subtype?: string | null;
  verdict_en: string;
  verdict_hi: string;
  score: number;
  score_breakdown: {
    cauth: number;
    clayout: number;
    cval: number;
    cfor: number;
    tier_c_score: number;
    final_score: number;
    cap: string | null;
  };
  tier_results: {
    A: { passed: boolean; check: string };
    B: { passed: boolean; check: string };
    C: { passed: boolean; score: number };
  };
  missing_checks: string[];
  tampered_hard_block: boolean;
  reason: string;
  authenticity_score?: number;
  scam_intent_score?: number;
  doc_explainer?: string | null;
  roadmap?: string[];
  independent_verification_reminder?: string;
  scan_warnings?: string[];
  format_ceiling_notice?: string | null;
  telemetry?: {
    route_used: string;
    pii_redaction_count: number;
    guardrail_rewrites: number;
    latency_ms: number;
    consent_forensic?: boolean;
  };
  findings?: {
    genuine_signals: string[];
    suspicious_signals: string[];
    unclear_items: string[];
  };
}

export interface VaultItem {
  id: number;
  service: 'service1' | 'service2';
  label: string;
  content_type: string;
  has_blob: boolean;
  created_at: string;
}

export interface VaultRecordDetail {
  id: number;
  service: 'service1' | 'service2';
  label: string;
  content_type: string;
  created_at: string;
  metadata: Record<string, any>;
  has_blob: boolean;
  blob_base64?: string | null;
}

// ---------------- requests ----------------

export class ApiError extends Error {
  readonly status: number;
  readonly detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

async function request<T>(path: string, token: string | null, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, 'Backend unreachable — is the API running?');
  }

  const body = await res.text();
  const json = body ? JSON.parse(body) : null;
  if (!res.ok) {
    const detail = (json && (json.detail as string)) || `HTTP ${res.status}`;
    throw new ApiError(res.status, detail);
  }
  return json as T;
}

// ---------------- endpoints ----------------

export const api = {
  register(input: { email?: string; phone?: string; password: string; dpdp_consent: boolean }) {
    return request<AuthResponse>('/api/auth/register', null, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  login(input: { email?: string; phone?: string; password: string }) {
    return request<AuthResponse>('/api/auth/login', null, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  me(token: string | null) {
    return request<PublicUser>('/api/me', token);
  },

  forgotPassword(input: { email?: string; phone?: string }) {
    return request<{ detail?: string; dev_reset_token?: string; ttl_minutes?: number }>(
      '/api/auth/forgot-password',
      null,
      { method: 'POST', body: JSON.stringify(input) },
    );
  },

  resetPassword(token: string | null, password: string) {
    return request<{ detail: string }>('/api/auth/reset-password', token, {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },

  setPreferences(
    token: string | null,
    input: { preferred_language?: string; local_only?: boolean; ai_sharing_opt_in?: boolean },
  ) {
    return request<PublicUser>('/api/me/preferences', token, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },

  docTypes() {
    return request<DocType[]>('/api/doc-types', null);
  },

  classify(
    token: string | null,
    payload: { filename: string; text?: string; mime_type?: string },
  ) {
    return request<ClassifyResult>('/api/classify', token, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  /**
   * POST /api/verify — multipart file upload (backend expects `file`).
   * On web, uses standard fetch + FormData; on native, uses expo-file-system.
   */
  async verify(
    token: string | null,
    opts: { uri: string; filename: string; mime?: string; file?: Blob; consentForensic?: boolean },
  ): Promise<VerifyResult> {
    if (Platform.OS === 'web') {
      const form = new FormData();
      let blob: Blob;
      if (opts.file) {
        blob = opts.file;
      } else {
        const fetched = await fetch(opts.uri);
        blob = await fetched.blob();
      }
      form.append('file', blob, opts.filename);
      form.append('consent_forensic', opts.consentForensic ? 'true' : 'false');

      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      let res: Response;
      try {
        res = await fetch(`${API_BASE}/api/verify`, {
          method: 'POST',
          headers,
          body: form,
        });
      } catch {
        throw new ApiError(0, 'Backend unreachable — is the API running?');
      }

      const body = await res.text();
      const data = body ? (JSON.parse(body) as VerifyResult & { detail?: string }) : null;
      if (!res.ok || !data) {
        throw new ApiError(res.status, data?.detail || `HTTP ${res.status}`);
      }
      return data;
    }

    const { File, UploadType } = await import('expo-file-system');
    const file = new File(opts.uri);
    const task = file.createUploadTask(`${API_BASE}/api/verify`, {
      httpMethod: 'POST',
      uploadType: UploadType.MULTIPART,
      fieldName: 'file',
      parameters: { consent_forensic: opts.consentForensic ? 'true' : 'false' },
      mimeType: opts.mime || 'application/octet-stream',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    const res = await task.uploadAsync();
    const data = res.body ? (JSON.parse(res.body) as VerifyResult & { detail?: string }) : null;
    if (res.status < 200 || res.status >= 300 || !data) {
      throw new ApiError(res.status, data?.detail || `HTTP ${res.status}`);
    }
    return data;
  },

  vaultList(token: string) {
    return request<{ items: VaultItem[] }>('/api/vault', token);
  },

  vaultGet(token: string, id: number) {
    return request<VaultRecordDetail>(`/api/vault/${id}`, token);
  },

  vaultSaveJson(token: string, input: { service: 'service1' | 'service2'; label: string; metadata: Record<string, unknown> }) {
    return request<{ id: number; service: string; label: string }>('/api/vault', token, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async vaultSaveFile(
    token: string,
    opts: { label: string; metadata: Record<string, unknown>; file: Blob; filename: string },
  ) {
    const form = new FormData();
    form.append('service', 'service2');
    form.append('label', opts.label);
    form.append('metadata', JSON.stringify(opts.metadata));
    form.append('file', opts.file, opts.filename);
    const res = await fetch(`${API_BASE}/api/vault`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    const body = await res.text();
    const json = body ? JSON.parse(body) : null;
    if (!res.ok) throw new ApiError(res.status, json?.detail || `HTTP ${res.status}`);
    return json as { id: number; service: string; label: string };
  },

  vaultDelete(token: string, id: number) {
    return request<{ deleted: boolean; id: number }>(`/api/vault/${id}`, token, {
      method: 'DELETE',
    });
  },
};

export const EMERGENCY_NUMBERS = [
  { key: 'police', label: 'Police', number: '112' },
  { key: 'women', label: 'Cyber Fraud', number: '1930' },
  { key: 'child', label: 'Legal Aid', number: '15100' },
] as const;

export const PROJECT_SUPPORT_PHONE = '+917678165428';
export const PROJECT_SUPPORT_PHONE_DISPLAY = '+91 7678165428';
export const PROJECT_SUPPORT_EMAIL = 'parassingh29032008@gmail.com';

import { useState } from 'react';
import { Platform, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { getDocumentAsync } from 'expo-document-picker';

import { PageHeader } from '@/components/page-header';
import { WebFrame } from '@/components/web-frame';
import { ErrorBanner } from '@/components/error-banner';
import { PrimaryButton } from '@/components/buttons';
import { api, ApiError } from '@/lib/api';
import type { VerifyResult } from '@/lib/api';
import { errorMessage, useAuth } from '@/lib/auth';
import { useConsent } from '@/lib/consent';

import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

const serif = Platform.OS === 'web' ? { fontFamily: 'Georgia, ui-serif, serif' } : undefined;

/** Accepts document-ish files; the wildcard keeps .eml reachable on every OS. */
const ACCEPT_TYPES = ['application/pdf', 'image/*', 'text/plain', 'message/rfc822'];

type Picked = { uri: string; filename: string; mime: string; file?: Blob };

export default function Service2Screen() {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { token, signedIn } = useAuth();
  const { consent, updateConsent } = useConsent();

  const [picked, setPicked] = useState<Picked | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveMsg, setSaveMsg] = useState<{ text: string; isError: boolean } | null>(null);
  const [result, setResult] = useState<VerifyResult | null>(null);

  async function pickDocument() {
    setError(null);
    const out = await getDocumentAsync({ type: ACCEPT_TYPES, copyToCacheDirectory: false });
    if (out.canceled || !out.assets?.length) return;
    const asset = out.assets[0];
    setPicked({ uri: asset.uri, filename: asset.name, mime: asset.mimeType ?? '', file: asset.file });
  }

  async function doVerify() {
    if (!picked || busy) return;
    setBusy(true);
    setError(null);
    setSaveMsg(null);
    setResult(null);
    try {
      const res = await api.verify(token, {
        uri: picked.uri,
        filename: picked.filename,
        mime: picked.mime,
        file: picked.file,
        consentForensic: consent.consentForensic,
      });
      setResult(res);

      if (signedIn && token && consent.saveEncryptedCopy && picked.file) {
        try {
          await api.vaultSaveFile(token, {
            label: picked.filename,
            metadata: {
              verdict_level: res.verdict_level,
              verdict_subtype: res.verdict_subtype,
              score: res.score,
              scam_intent_score: res.scam_intent_score,
            },
            file: picked.file,
            filename: picked.filename,
          });
          setSaveMsg({ text: 'Saved encrypted copy of document & verdict to your vault.', isError: false });
        } catch (err) {
          const detail = err instanceof Error ? err.message : 'Unknown error';
          setSaveMsg({ text: `Could not save encrypted copy: ${detail}`, isError: true });
        }
      }
    } catch (err) {
      setResult(null);
      setError(err instanceof ApiError ? `${t('service2.verifyFailed')}: ${err.detail}` : errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function checkLabel(check: string): string {
    const key = `service2.${check}`;
    return i18n.exists(key) ? t(key) : `${t('service2.checkPrefix')}: ${check}`;
  }

  async function exportReport() {
    if (!result) return;
    const lines = [
      `${result.label_en} (${result.doc_type})`,
      `${t('service2.verdict')}: ${result.verdict_en} — ${result.score}/100`,
      result.reason,
    ];
    if (result.missing_checks.length) {
      lines.push(`${t('service2.missingChecksLabel')}: ${result.missing_checks.map(checkLabel).join(', ')}`);
    }
    lines.push('', t('service2.independentCheck'));
    try {
      await Share.share({ message: lines.join('\n') });
    } catch {
      // web/no-op platform — ignore
    }
  }

  const isIncompleteLowRisk = result?.verdict_subtype === 'incomplete_low_risk';
  const vd = result
    ? result.verdict_level === 'unsafe'
      ? '#B91C1C'
      : isIncompleteLowRisk
        ? '#0E7490'
        : result.verdict_level === 'suspicious'
          ? '#B45309'
          : '#15803D'
    : null;

  return (
    <WebFrame>
      <ScrollView
        className="flex-1 bg-canvas"
        contentContainerStyle={{ padding: 20, paddingTop: 16 + insets.top, paddingBottom: 24 + insets.bottom }}
      >
        <PageHeader withToggle />

        <Text className="mt-6 text-4xl text-navy" style={serif}>{t('service2.title')}</Text>
        <Text className="mt-2 text-[15px] leading-6 text-inkSoft">{t('service2.subtitle')}</Text>

        {/* Dashed upload dropzone */}
        <Pressable
          onPress={pickDocument}
          className="mt-5 flex-row items-center gap-3 rounded-xl2 border border-dashed border-border bg-card p-4 shadow-card"
          accessibilityRole="button"
        >
          <View className="h-12 w-12 items-center justify-center rounded-full bg-canvas">
            <MaterialCommunityIcons name="upload" size={22} color="#0F2942" />
          </View>
          <View className="flex-1">
            <Text className="text-base font-semibold text-navy">{t('service2.uploadLabel')}</Text>
            <Text className="mt-0.5 text-xs text-inkSoft">PNG, JPEG, PDF, EML, TXT · Processed in RAM (no retention)</Text>
          </View>
        </Pressable>
        {picked ? (
          <Text className="mt-2 text-xs text-inkSoft">
            📎 {picked.filename}
            {picked.mime ? ` · ${picked.mime}` : ''}
          </Text>
        ) : null}

        <ErrorBanner message={error ?? ''} onDismiss={() => setError(null)} />

        {/* Live summary pills */}
        {result ? (
          <View className="mt-4 flex-row flex-wrap gap-2">
            <View
              className="flex-1 min-w-[150px] rounded-xl2 border bg-card p-3 shadow-card"
              style={{ borderColor: vd ?? '#E2E8F0' }}
            >
              <Text className="text-[11px] font-semibold uppercase tracking-wider text-inkSoft">Verdict</Text>
              <Text className="mt-0.5 text-sm font-bold" style={{ color: vd ?? '#0F2942' }}>
                {result.verdict_en} ({result.score}/100)
              </Text>
            </View>
            <View className="flex-1 min-w-[150px] rounded-xl2 border border-border bg-card p-3 shadow-card">
              <Text className="text-[11px] font-semibold uppercase tracking-wider text-inkSoft">Scam Intent</Text>
              <Text
                className="mt-0.5 text-sm font-bold"
                style={{ color: (result.scam_intent_score ?? 0) > 0 ? '#B91C1C' : '#15803D' }}
              >
                {Math.round(result.scam_intent_score ?? 0)}%
              </Text>
            </View>
          </View>
        ) : null}

        {/* Paste text */}
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t('service2.placeholder')}
          placeholderTextColor="#94A3B8"
          multiline
          className="mt-4 min-h-[120px] rounded-xl2 border border-border bg-card p-3 text-base text-ink"
          style={{ textAlignVertical: 'top' }}
        />

        <View className="mt-4">
          <PrimaryButton label={t('service2.analyze')} loading={busy} disabled={!picked || busy} onPress={doVerify} trailing="→" />
        </View>

        <Pressable
          onPress={() => void updateConsent({ consentForensic: !consent.consentForensic })}
          className="mt-3 flex-row items-start gap-2 rounded-xl border border-border bg-card p-3"
          accessibilityRole="checkbox"
          accessibilityState={{ checked: consent.consentForensic }}
        >
          <View
            className={`mt-0.5 h-4 w-4 items-center justify-center rounded border ${
              consent.consentForensic ? 'border-navy bg-navy' : 'border-border bg-white'
            }`}
          >
            {consent.consentForensic ? <MaterialCommunityIcons name="check" size={12} color="#FFFFFF" /> : null}
          </View>
          <Text className="flex-1 text-[11px] leading-4 text-inkSoft">
            Optional: send up to 3,000 chars of PII-redacted extracted text to Groq for AI forensic review.
          </Text>
        </Pressable>

        {saveMsg ? (
          <Text
            className={`mt-2 text-xs font-medium ${saveMsg.isError ? 'text-[#B91C1C]' : 'text-[#15803D]'}`}
          >
            {saveMsg.text}
          </Text>
        ) : null}

        {/* Scan Warnings & Format-Ceiling Notices (Item 7) */}
        {result?.format_ceiling_notice ? (
          <View className="mt-3 rounded-xl border border-[#BAE6FD] bg-[#F0F9FF] p-3">
            <Text className="text-xs font-bold text-[#0369A1]">Format Ceiling Notice</Text>
            <Text className="mt-0.5 text-xs leading-4 text-inkSoft">{result.format_ceiling_notice}</Text>
          </View>
        ) : null}
        {result?.scan_warnings?.length ? (
          <View className="mt-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3">
            <Text className="text-xs font-bold text-[#B45309]">Scan Quality Notice</Text>
            {result.scan_warnings.map((w, idx) => (
              <Text key={idx} className="mt-0.5 text-xs leading-4 text-inkSoft">• {w}</Text>
            ))}
          </View>
        ) : null}

        {/* Results detail */}
        {result ? (
          <>
            {/* Two-Meter UI: Authenticity & Scam Intent */}
            <View className="mt-4 gap-3 rounded-xl2 border border-border bg-card p-4 shadow-card">
              <View className="flex-row items-center gap-2">
                <View className="h-7 w-7 items-center justify-center rounded-full" style={{ backgroundColor: vd ? `${vd}18` : '#0F294218' }}>
                  <Text className="text-sm font-bold" style={{ color: vd ?? '#0F2942' }}>
                    {isIncompleteLowRisk ? '?' : result.verdict_level === 'suspicious' || result.verdict_level === 'unsafe' ? '!' : '✓'}
                  </Text>
                </View>
                <Text className="text-sm font-semibold text-navy">{result.verdict_en} · {result.score}/100</Text>
              </View>

              {/* Authenticity Meter */}
              <View>
                <View className="flex-row justify-between">
                  <Text className="text-xs font-semibold text-inkSoft">Authenticity</Text>
                  <Text className="text-xs font-bold text-navy">{Math.round((result as any).authenticity_score ?? result.score)}%</Text>
                </View>
                <View className="mt-1 h-2 w-full overflow-hidden rounded-full bg-border">
                  <View
                    className="h-2 rounded-full"
                    style={{
                      width: `${Math.min(100, Math.max(0, (result as any).authenticity_score ?? result.score))}%`,
                      backgroundColor: vd ?? '#0E7490',
                    }}
                  />
                </View>
              </View>

              {/* Scam Intent Meter */}
              <View>
                <View className="flex-row justify-between">
                  <Text className="text-xs font-semibold text-inkSoft">Scam Intent</Text>
                  <Text
                    className="text-xs font-bold"
                    style={{ color: (result.scam_intent_score ?? 0) > 0 ? '#B91C1C' : '#15803D' }}
                  >
                    {Math.round(result.scam_intent_score ?? 0)}%
                  </Text>
                </View>
                <View className="mt-1 h-2 w-full overflow-hidden rounded-full bg-border">
                  <View
                    className="h-2 rounded-full bg-unsafe"
                    style={{
                      width: `${Math.min(100, Math.max(0, (result as any).scam_intent_score ?? 0))}%`,
                    }}
                  />
                </View>
              </View>

              {result.missing_checks.length ? (
                <View className="mt-1 gap-1">
                  {result.missing_checks.map((c) => (
                    <Text key={c} className="text-xs text-inkSoft">• {checkLabel(c)}</Text>
                  ))}
                </View>
              ) : null}
            </View>

            {/* What Was Found: Genuine / Suspicious / Unclear breakdown */}
            {result.findings ? (
              <View className="mt-4 gap-3 rounded-xl2 border border-border bg-card p-4 shadow-card">
                <Text className="text-base font-semibold text-navy">File Findings Breakdown</Text>

                {/* Genuine / Valid Signals */}
                <View className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3">
                  <Text className="text-xs font-bold uppercase tracking-wider text-[#15803D]">
                    ✓ Genuine / Valid Signals ({result.findings.genuine_signals.length})
                  </Text>
                  <View className="mt-1.5 gap-1">
                    {result.findings.genuine_signals.length ? (
                      result.findings.genuine_signals.map((item, idx) => (
                        <Text key={idx} className="text-xs leading-5 text-ink">• {item}</Text>
                      ))
                    ) : (
                      <Text className="text-xs leading-5 text-inkSoft">No strong genuine signals detected yet.</Text>
                    )}
                  </View>
                </View>

                {/* Suspicious / Risk Signals */}
                <View className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3">
                  <Text className="text-xs font-bold uppercase tracking-wider text-[#B91C1C]">
                    ✕ Suspicious / Risk Signals ({result.findings.suspicious_signals.length})
                  </Text>
                  <View className="mt-1.5 gap-1">
                    {result.findings.suspicious_signals.length ? (
                      result.findings.suspicious_signals.map((item, idx) => (
                        <Text key={idx} className="text-xs leading-5 text-ink">• {item}</Text>
                      ))
                    ) : (
                      <Text className="text-xs leading-5 text-inkSoft">None detected in this file.</Text>
                    )}
                  </View>
                </View>

                {/* Unclear / Unverified Checks */}
                <View className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3">
                  <Text className="text-xs font-bold uppercase tracking-wider text-[#B45309]">
                    ? Unclear / Incomplete ({result.findings.unclear_items.length})
                  </Text>
                  <View className="mt-1.5 gap-1">
                    {result.findings.unclear_items.length ? (
                      result.findings.unclear_items.map((item, idx) => (
                        <Text key={idx} className="text-xs leading-5 text-ink">• {item}</Text>
                      ))
                    ) : (
                      <Text className="text-xs leading-5 text-inkSoft">All applicable checks completed.</Text>
                    )}
                  </View>
                </View>
              </View>
            ) : null}

            {/* What This Document Is (when legitimate) */}
            {(result as any).doc_explainer ? (
              <View className="mt-4 rounded-xl2 border border-border bg-card p-4 shadow-card">
                <Text className="text-base font-semibold text-navy">{t('service2.whatThisIs')}</Text>
                <Text className="mt-1 text-sm text-inkSoft">{result.label_en} · {Math.round(result.confidence * 100)}%</Text>
                <Text className="mt-2 text-xs leading-5 text-inkSoft">{(result as any).doc_explainer}</Text>
              </View>
            ) : null}

            {/* Future Roadmap + Independent Verification Reminder */}
            {Array.isArray((result as any).roadmap) && (result as any).roadmap.length ? (
              <View className="mt-4 rounded-xl2 border border-border bg-card p-4 shadow-card">
                <Text className="text-base font-semibold text-navy">Recommended Next Steps</Text>
                <View className="mt-2 gap-1.5">
                  {(result as any).roadmap.map((step: string, idx: number) => (
                    <Text key={idx} className="text-xs leading-5 text-inkSoft">{idx + 1}. {step}</Text>
                  ))}
                </View>
                {(result as any).independent_verification_reminder ? (
                  <Text className="mt-3 text-[11px] font-medium text-teal">
                    {(result as any).independent_verification_reminder}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </>
        ) : null}

        {/* Volatile RAM notice */}
        <View className="mt-4 flex-row items-start gap-2 rounded-xl2 border border-border bg-card p-3">
          <MaterialCommunityIcons name="shield-check" size={16} color="#0E7490" />
          <Text className="flex-1 text-xs leading-5 text-inkSoft">{t('service2.volatileNote')}</Text>
        </View>

        <View className="mt-4">
          <Pressable onPress={exportReport} className="items-center py-1">
            <Text className="text-sm font-medium text-teal">{t('service2.exportReport')}</Text>
          </Pressable>
        </View>

        <Text className="mt-6 px-2 text-center text-[11px] leading-5 text-inkSoft">{t('home.disclaimer')}</Text>
      </ScrollView>
    </WebFrame>
  );
}

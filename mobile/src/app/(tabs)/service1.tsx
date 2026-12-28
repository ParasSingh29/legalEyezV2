import { useRef, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { getDocumentAsync } from 'expo-document-picker';

import { API_BASE, api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useConsent } from '@/lib/consent';
import { redactPiiClient } from '@/lib/pii';
import { MapStubBody } from '@/components/map-stub';
import { WebFrame } from '@/components/web-frame';
import { PageHeader } from '@/components/page-header';
import { PrimaryButton, SecondaryButton } from '@/components/buttons';
import { SectionCard } from '@/components/section-card';

import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

const serif = Platform.OS === 'web' ? { fontFamily: 'Georgia, ui-serif, serif' } : undefined;

/**
 * Service 1 — Emergency Assistance (legal triage).
 *
 * Gemini opt-in OFF by default (Local clause mode). "Tap to Speak" is a
 * placeholder for the Whisper ASR pipeline (M5); text is editable before
 * "Get Action Plan". Information and triage only — never legal advice.
 */
const LANGUAGES = [
  { code: 'auto', label: 'Auto / Dialect' },
  { code: 'English', label: 'English' },
  { code: 'Hindi (हिन्दी)', label: 'हिन्दी' },
  { code: 'Hinglish', label: 'Hinglish' },
  { code: 'Bengali (বাংলা)', label: 'বাংলা' },
  { code: 'Marathi (मराठी)', label: 'मराठी' },
  { code: 'Tamil (தமிழ்)', label: 'தமிழ்' },
  { code: 'Telugu (తెలుగు)', label: 'తెలుగు' },
  { code: 'Gujarati (ગુજરાતી)', label: 'ગુજરાતી' },
  { code: 'Kannada (ಕನ್ನಡ)', label: 'ಕನ್ನಡ' },
  { code: 'Malayalam (മലയാളം)', label: 'മലയാളം' },
  { code: 'Punjabi (ਪੰਜਾਬੀ)', label: 'ਪੰਜਾਬੀ' },
] as const;

export default function Service1Screen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { token, signedIn } = useAuth();
  const { consent, updateConsent } = useConsent();

  const [text, setText] = useState('');
  const [language, setLanguage] = useState('auto');
  const [showLangPicker, setShowLangPicker] = useState(false);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [saveMsg, setSaveMsg] = useState<{ text: string; isError: boolean } | null>(null);
  const mediaRecorderRef = useRef<any>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const [addGis, setAddGis] = useState(false);
  const [result, setResult] = useState<{
    summary: string;
    aspects: string[];
    steps: string[];
    groundingStatus?: string;
    routeUsed?: string;
    piiCount?: number;
  } | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [showModal, setShowModal] = useState(false);

  const piiPreview = redactPiiClient(text);

  async function transcribeAudio(blob: Blob, filename: string) {
    if (!consent.consentTranscription) {
      setVoiceError('Voice transcription consent is OFF. Enable "Voice Transcription" below or in Privacy to send audio to Groq.');
      return;
    }
    setTranscribing(true);
    setVoiceError(null);
    try {
      const form = new FormData();
      form.append('file', blob, filename);
      form.append('language', language);
      form.append('consent_transcription', 'true');
      const resp = await fetch(`${API_BASE}/api/transcribe`, {
        method: 'POST',
        body: form,
      });
      if (!resp.ok) {
        const err = await resp.text();
        setVoiceError(`Transcription failed (${resp.status}). ${err.slice(0, 120)}`);
        return;
      }
      const data = await resp.json();
      if (data.text) {
        setText((prev) => (prev.trim() ? `${prev.trim()} ${data.text}` : data.text));
      } else {
        setVoiceError('No speech detected. Please speak clearly and try again.');
      }
    } catch {
      setVoiceError('Could not reach transcription server. Please try again.');
    } finally {
      setTranscribing(false);
    }
  }

  async function toggleSpeak() {
    setVoiceError(null);
    if (Platform.OS !== 'web' || typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setVoiceError('Live microphone recording is supported in modern browsers. Use the Audio upload button or type below.');
      return;
    }

    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (ev: BlobEvent) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const ext = (recorder.mimeType || '').includes('ogg') ? 'ogg' : (recorder.mimeType || '').includes('mp4') ? 'm4a' : 'webm';
        void transcribeAudio(blob, `recording.${ext}`);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setVoiceError('Microphone permission denied or unavailable. Please allow mic access or type below.');
    }
  }

  async function pickAudio() {
    setVoiceError(null);
    const out = await getDocumentAsync({ type: ['audio/*'], copyToCacheDirectory: false });
    if (out.canceled || !out.assets?.length) return;
    const asset = out.assets[0];
    try {
      const blob = asset.file ?? (await (await fetch(asset.uri)).blob());
      await transcribeAudio(blob, asset.name || 'audio.wav');
    } catch {
      setVoiceError('Could not read selected audio file.');
    }
  }

  async function onSend() {
    if (!text.trim() || busy) return;
    setBusy(true);
    setApiError(null);
    setSaveMsg(null);
    try {
      const resp = await fetch(`${API_BASE}/api/triage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: text.trim(),
          consent_summary: consent.consentSummary,
          gemini_opt_in: consent.consentSummary,
          language,
        }),
      });
      if (!resp.ok) {
        const errBody = await resp.text();
        setApiError(`Could not generate action plan (HTTP ${resp.status}). ${errBody.slice(0, 120)}`);
        return;
      }
      const data = await resp.json();
      let rawSummary: string = String(data.summary_en ?? data.summary ?? '');
      let rawAspects: any[] = Array.isArray(data.legal_aspects) ? data.legal_aspects : [];
      let rawSteps: any[] = Array.isArray(data.next_steps) ? data.next_steps : [];

      if (rawSummary.trim().startsWith('{') && rawSummary.includes('"summary"')) {
        try {
          const parsed = JSON.parse(rawSummary.trim());
          if (parsed.summary) rawSummary = String(parsed.summary);
          if (Array.isArray(parsed.legal_aspects) && parsed.legal_aspects.length) rawAspects = parsed.legal_aspects;
          if (Array.isArray(parsed.next_steps) && parsed.next_steps.length) rawSteps = parsed.next_steps;
        } catch {
          // keep fallback
        }
      }

      const aspects: string[] = rawAspects.length
        ? rawAspects.map((a: any) =>
            typeof a === 'string' ? a : `${a.source ?? ''} (p.${a.page ?? '?'}): ${a.excerpt ?? ''}`
          )
        : [data.gemini_note ?? 'No statute citation matched.'];
      const steps: string[] = rawSteps.length
        ? rawSteps.map((s: string) => String(s).trim().replace(/^\d+[\.)]\s*/, '')).filter(Boolean)
        : [t('service1.roadmapNote')];
      const nextRes = {
        summary: rawSummary || 'No summary returned.',
        aspects,
        steps,
        groundingStatus: String(data.grounding_status ?? 'ungrounded_draft_navigation'),
        routeUsed: String(data.telemetry?.route_used ?? 'local_fallback'),
        piiCount: Number(data.telemetry?.pii_redaction_count ?? piiPreview.count),
      };
      setResult(nextRes);
      setShowModal(true);

      if (signedIn && token && consent.saveEncryptedCopy) {
        try {
          await api.vaultSaveJson(token, {
            service: 'service1',
            label: `Triage · ${text.trim().slice(0, 40)}`,
            metadata: { prompt: text.trim(), ...nextRes },
          });
          setSaveMsg({ text: 'Saved encrypted copy to your vault.', isError: false });
        } catch (err) {
          const detail = err instanceof Error ? err.message : 'Unknown error';
          setSaveMsg({ text: `Could not save encrypted copy: ${detail}`, isError: true });
        }
      }
    } catch {
      setApiError('Unable to reach the LegalEYEZ backend. Please check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <WebFrame>
      <ScrollView
        className="flex-1 bg-canvas"
        contentContainerStyle={{ padding: 20, paddingTop: 16 + insets.top, paddingBottom: 24 + insets.bottom }}
      >
        <PageHeader withToggle />

        <Text className="mt-6 text-4xl text-navy" style={serif}>{t('service1.title')}</Text>
        <Text className="mt-2 text-[15px] leading-6 text-inkSoft">{t('service1.subtitle')}</Text>

        {/* Input card: dark action button + audio secondary, lang selector, textarea, CTA */}
        <SectionCard className="mt-5">
          <View className="flex-row gap-2">
            <Pressable
              onPress={toggleSpeak}
              disabled={transcribing}
              className={`h-[52px] flex-1 flex-row items-center justify-center gap-2 rounded-xl2 shadow-card ${
                recording ? 'bg-[#B91C1C]' : 'bg-navy'
              }`}
              accessibilityRole="button"
            >
              <MaterialCommunityIcons
                name={recording ? 'stop-circle-outline' : 'microphone'}
                size={20}
                color="#FFFFFF"
              />
              <Text className="text-sm font-semibold text-white">
                {transcribing ? 'Transcribing…' : recording ? 'Stop Recording' : t('service1.tapToSpeak')}
              </Text>
            </Pressable>
            <SecondaryButton icon="⬆" label={t('service1.uploadAudio')} onPress={pickAudio} />
          </View>
          {voiceError ? (
            <Text className="mt-2 text-xs text-[#B91C1C]">{voiceError}</Text>
          ) : null}

          <Pressable
            onPress={() => setShowLangPicker((v) => !v)}
            className="mt-4 flex-row items-center justify-between rounded-xl2 border border-border bg-card p-3"
            accessibilityRole="button"
          >
            <View className="flex-1">
              <Text className="text-xs text-inkSoft">{t('service1.langLabel')}</Text>
              <Text className="mt-0.5 text-sm font-medium text-navy">
                {LANGUAGES.find((l) => l.code === language)?.label ?? t('service1.langAuto')}
              </Text>
            </View>
            <MaterialCommunityIcons
              name={showLangPicker ? 'chevron-up' : 'chevron-down'}
              size={20}
              color="#0F2942"
            />
          </Pressable>

          {showLangPicker ? (
            <View className="mt-2 flex-row flex-wrap gap-2">
              {LANGUAGES.map((lang) => {
                const active = language === lang.code;
                return (
                  <Pressable
                    key={lang.code}
                    onPress={() => {
                      setLanguage(lang.code);
                      setShowLangPicker(false);
                    }}
                    className={`rounded-full border px-3 py-1.5 ${
                      active ? 'border-navy bg-navy' : 'border-border bg-card'
                    }`}
                  >
                    <Text className={`text-xs font-semibold ${active ? 'text-white' : 'text-navy'}`}>
                      {lang.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t('service1.placeholder')}
            placeholderTextColor="#94A3B8"
            multiline
            className="mt-3 min-h-[120px] rounded-xl2 border border-border bg-card p-3 text-base text-ink"
            style={{ textAlignVertical: 'top' }}
            accessibilityLabel={t('service1.editableTranscriptPlaceholder')}
          />

          <View className="mt-4">
            <PrimaryButton label={t('service1.getActionPlan')} loading={busy} disabled={!text.trim()} onPress={onSend} trailing="✈" />
          </View>

          {piiPreview.count > 0 ? (
            <View className="mt-3 rounded-xl border border-[#99F6E4] bg-[#F0FDFA] p-3">
              <Text className="text-[11px] font-bold text-[#0E7490]">
                Redacted preview ({piiPreview.count} PII item{piiPreview.count > 1 ? 's' : ''} masked before any AI call)
              </Text>
              <Text className="mt-1 text-xs leading-4 text-inkSoft" numberOfLines={3}>
                {piiPreview.redacted}
              </Text>
            </View>
          ) : null}

          {apiError ? (
            <View className="mt-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3">
              <Text className="text-xs font-medium text-[#B91C1C]">{apiError}</Text>
            </View>
          ) : null}
        </SectionCard>

        {/* PII scrubber + GIS + consent */}
        <SectionCard className="mt-4">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <MaterialCommunityIcons name="shield-check" size={18} color="#0E7490" />
              <Text className="text-sm font-semibold text-navy">{t('service1.piiScrubber')}</Text>
            </View>
            <Pressable
              onPress={() => setAddGis((v) => !v)}
              className={`flex-row items-center gap-1 rounded-full border px-3 py-1.5 ${addGis ? 'border-teal bg-teal/10' : 'border-border bg-card'}`}
            >
              <MaterialCommunityIcons name={addGis ? 'crosshairs-gps' : 'crosshairs'} size={14} color={addGis ? '#0E7490' : '#0F2942'} />
              <Text className="text-xs font-medium" style={{ color: addGis ? '#0E7490' : '#0F2942' }}>
                {t('service1.addGis')}
              </Text>
            </Pressable>
          </View>

          <Pressable
            onPress={() => void updateConsent({ consentSummary: !consent.consentSummary })}
            className="mt-4 flex-row items-start gap-2"
            accessibilityRole="checkbox"
            accessibilityState={{ checked: consent.consentSummary }}
          >
            <View
              className={`mt-0.5 h-5 w-5 items-center justify-center rounded border ${consent.consentSummary ? 'bg-navy border-navy' : 'bg-card border-border'}`}
            >
              {consent.consentSummary ? <MaterialCommunityIcons name="check" size={14} color="#FFFFFF" /> : null}
            </View>
            <Text className="flex-1 text-xs leading-5 text-inkSoft">
              Allow sending PII-redacted text to Groq / Gemini for an AI action plan (unchecked = local-only mode).
            </Text>
          </Pressable>

          <Pressable
            onPress={() => void updateConsent({ consentTranscription: !consent.consentTranscription })}
            className="mt-3 flex-row items-start gap-2"
            accessibilityRole="checkbox"
            accessibilityState={{ checked: consent.consentTranscription }}
          >
            <View
              className={`mt-0.5 h-5 w-5 items-center justify-center rounded border ${consent.consentTranscription ? 'bg-navy border-navy' : 'bg-card border-border'}`}
            >
              {consent.consentTranscription ? <MaterialCommunityIcons name="check" size={14} color="#FFFFFF" /> : null}
            </View>
            <Text className="flex-1 text-xs leading-5 text-inkSoft">
              Allow sending recorded/uploaded audio to Groq Whisper for speech-to-text transcription.
            </Text>
          </Pressable>
        </SectionCard>

        {/* Full-screen Action Plan Modal */}
        <Modal visible={showModal && !!result} animationType="slide" transparent={false} onRequestClose={() => setShowModal(false)}>
          <View className="flex-1 items-center bg-[#F5F6F8]">
            <View className="w-full max-w-[480px] flex-1 bg-canvas">
              <View
                className="flex-row items-center justify-between border-b border-border bg-white px-5 py-4"
                style={{ paddingTop: Math.max(insets.top + 8, 16) }}
              >
                <Text className="text-xl font-semibold text-navy" style={serif}>
                  Action Plan
                </Text>
                <Pressable
                  onPress={() => setShowModal(false)}
                  className="h-9 w-9 items-center justify-center rounded-full border border-border bg-canvas"
                  accessibilityRole="button"
                  accessibilityLabel="Close Action Plan"
                >
                  <Text className="text-base font-bold text-navy">✕</Text>
                </Pressable>
              </View>

              {result ? (
                <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingTop: 16, paddingBottom: 32 + insets.bottom }}>
                  {/* Corpus Status Badge (Item 5) */}
                  <View className="mb-3 flex-row flex-wrap items-center gap-2">
                    <View className="rounded-full border border-[#FDE68A] bg-[#FFFBEB] px-3 py-1">
                      <Text className="text-[11px] font-bold text-[#B45309]">
                        ⚠ Ungrounded / Draft Navigation
                      </Text>
                    </View>
                    {result.routeUsed ? (
                      <View className="rounded-full border border-border bg-white px-2.5 py-1">
                        <Text className="text-[10px] font-semibold text-inkSoft">
                          Route: {result.routeUsed}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  {saveMsg ? (
                    <Text
                      className={`mb-3 text-xs font-medium ${saveMsg.isError ? 'text-[#B91C1C]' : 'text-[#15803D]'}`}
                    >
                      {saveMsg.text}
                    </Text>
                  ) : null}

                  <SectionCard title={t('service1.summary')}>
                    <Text className="text-sm leading-6 text-ink">{result.summary}</Text>
                  </SectionCard>

                  <SectionCard className="mt-4" title={t('service1.legalAspects')}>
                    {result.aspects.map((a, i) => (
                      <View key={i} className="flex-row items-start gap-2">
                        <MaterialCommunityIcons name="format-list-checks" size={16} color="#0E7490" />
                        <Text className="flex-1 text-sm leading-6 text-inkSoft">{a}</Text>
                      </View>
                    ))}
                    <Text className="mt-1 text-xs text-inkSoft">{t('service1.citationsNote')}</Text>
                  </SectionCard>

                  <SectionCard className="mt-4" title={t('service1.roadmap')}>
                    <View className="gap-2.5">
                      {result.steps.map((step, idx) => {
                        const palette = [
                          { bg: '#EFF6FF', border: '#BFDBFE', badge: '#1D4ED8' },
                          { bg: '#F0FDFA', border: '#99F6E4', badge: '#0E7490' },
                          { bg: '#FEFCE8', border: '#FDE68A', badge: '#B45309' },
                          { bg: '#F0FDF4', border: '#BBF7D0', badge: '#15803D' },
                        ][idx % 4];
                        return (
                          <View
                            key={idx}
                            className="flex-row items-start gap-3 rounded-xl border p-3"
                            style={{ backgroundColor: palette.bg, borderColor: palette.border }}
                          >
                            <View
                              className="h-6 w-6 items-center justify-center rounded-full"
                              style={{ backgroundColor: palette.badge }}
                            >
                              <Text className="text-xs font-bold text-white">{idx + 1}</Text>
                            </View>
                            <Text className="flex-1 text-sm leading-5 text-ink">{step}</Text>
                          </View>
                        );
                      })}
                    </View>

                    <View className="mt-3">
                      <SecondaryButton label={t('service1.locate')} onPress={() => setShowMap((v) => !v)} icon="📍" />
                    </View>
                    {showMap ? (
                      <View className="mt-3">
                        <MapStubBody />
                      </View>
                    ) : null}
                  </SectionCard>

                  <Text className="mt-6 px-2 text-center text-[11px] leading-5 text-inkSoft">{t('home.disclaimer')}</Text>
                </ScrollView>
              ) : null}
            </View>
          </View>
        </Modal>

        {result ? (
          <View className="mt-4">
            <SecondaryButton label="View Last Action Plan" onPress={() => setShowModal(true)} icon="📋" />
          </View>
        ) : (
          !busy ? (
            <View className="mt-6 items-center rounded-xl2 border border-dashed border-border bg-card p-4">
              <Text className="text-sm text-inkSoft">{t('service1.empty')}</Text>
            </View>
          ) : null
        )}

        <Text className="mt-6 px-2 text-center text-[11px] leading-5 text-inkSoft">{t('home.disclaimer')}</Text>
      </ScrollView>
    </WebFrame>
  );
}

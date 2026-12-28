import { useState } from 'react';
import { Linking, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import { useConsent } from '@/lib/consent';

const serif = Platform.OS === 'web' ? { fontFamily: 'Georgia, ui-serif, serif' } : undefined;

function CheckRow({
  checked,
  onToggle,
  title,
  sub,
}: {
  checked: boolean;
  onToggle: () => void;
  title: string;
  sub: string;
}) {
  return (
    <Pressable
      onPress={onToggle}
      className="flex-row items-start gap-2.5 rounded-xl border border-border bg-canvas p-3"
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
    >
      <View
        className={`mt-0.5 h-5 w-5 items-center justify-center rounded border ${
          checked ? 'border-navy bg-navy' : 'border-border bg-white'
        }`}
      >
        {checked ? <MaterialCommunityIcons name="check" size={14} color="#FFFFFF" /> : null}
      </View>
      <View className="flex-1">
        <Text className="text-xs font-semibold text-navy">{title}</Text>
        <Text className="mt-0.5 text-[11px] leading-4 text-inkSoft">{sub}</Text>
      </View>
    </Pressable>
  );
}

/**
 * Mandatory blocking Terms, Privacy & Groq AI Consent Gate shown on first launch.
 * Core emergency helplines (112, 1930, 15100) remain tap-to-call accessible even before consent.
 * All AI sharing toggles default to UNCHECKED (local-only Guest Mode).
 */
export function ConsentGateModal() {
  const { ready, consent, acceptTermsAndChoices } = useConsent();
  const [tx, setTx] = useState(false);
  const [sum, setSum] = useState(false);
  const [forRev, setForRev] = useState(false);

  if (!ready || consent.termsAccepted) return null;

  return (
    <Modal visible animationType="fade" transparent={false}>
      <View className="flex-1 items-center justify-center bg-[#F5F6F8] p-3">
        <View className="w-full max-w-[460px] flex-1 overflow-hidden rounded-2xl border border-border bg-white shadow-soft">
          <ScrollView className="flex-1 px-5 py-6">
            <View className="flex-row items-center gap-2.5">
              <View className="h-10 w-10 items-center justify-center rounded-xl bg-navy">
                <MaterialCommunityIcons name="scale-balance" size={20} color="#FFFFFF" />
              </View>
              <Text className="text-xl font-semibold text-navy" style={serif}>
                LegalEYEZ — Terms & Privacy
              </Text>
            </View>

            {/* Always-accessible emergency helplines even before consent */}
            <View className="mt-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3">
              <Text className="text-[11px] font-bold uppercase tracking-wider text-[#991B1B]">
                Emergency Helplines (Always Available)
              </Text>
              <View className="mt-2 flex-row gap-2">
                {[
                  { label: '112 Police', num: '112' },
                  { label: '1930 Cyber', num: '1930' },
                  { label: '15100 Legal Aid', num: '15100' },
                ].map((h) => (
                  <Pressable
                    key={h.num}
                    onPress={() => void Linking.openURL(`tel:${h.num}`).catch(() => {})}
                    className="flex-1 items-center rounded-lg border border-[#FCA5A5] bg-white py-2"
                    accessibilityRole="button"
                  >
                    <Text className="text-[11px] font-bold text-[#991B1B]">{h.label}</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View className="mt-4 gap-2 rounded-xl border border-border bg-canvas p-3.5">
              <Text className="text-xs leading-5 text-ink">
                <Text className="font-bold">(a) Not Legal Advice: </Text>
                LegalEYEZ provides information, triage, and navigation only — never legal advice or document certification.
              </Text>
              <Text className="text-xs leading-5 text-ink">
                <Text className="font-bold">(b) External AI Disclosure: </Text>
                Only if you opt in below, Groq may receive recorded/uploaded audio, complaint text (PII redacted before sending), and up to 3,000 characters of extracted document text.
              </Text>
              <Text className="text-xs leading-5 text-ink">
                <Text className="font-bold">(c) External Retention: </Text>
                Retention and handling by external AI providers (Groq / Google Gemini) are outside LegalEYEZ&apos;s control.
              </Text>
            </View>

            <Text className="mt-4 text-xs font-bold uppercase tracking-wider text-skyText">
              Optional AI Processing (Unchecked by Default)
            </Text>
            <View className="mt-2 gap-2">
              <CheckRow
                checked={tx}
                onToggle={() => setTx((v) => !v)}
                title="Voice Transcription (Groq Whisper)"
                sub="Allow sending audio recordings/uploads to Groq for speech-to-text."
              />
              <CheckRow
                checked={sum}
                onToggle={() => setSum((v) => !v)}
                title="Action Plan AI Summary (Groq / Gemini)"
                sub="Allow sending PII-redacted complaint text for tailored triage steps."
              />
              <CheckRow
                checked={forRev}
                onToggle={() => setForRev((v) => !v)}
                title="Document Forensic AI Review (Groq)"
                sub="Allow sending up to 3,000 chars of PII-redacted extracted document text to check for forgery clues."
              />
            </View>

            <View className="mt-5 gap-2.5 pb-4">
              <Pressable
                onPress={() =>
                  void acceptTermsAndChoices({
                    consentTranscription: tx,
                    consentSummary: sum,
                    consentForensic: forRev,
                  })
                }
                className="h-[48px] items-center justify-center rounded-xl2 bg-navy"
                accessibilityRole="button"
              >
                <Text className="text-sm font-semibold text-white">
                  {tx || sum || forRev ? 'Accept & Continue with Selected Options' : 'Continue in Local-Only Guest Mode'}
                </Text>
              </Pressable>
              <Text className="text-center text-[11px] text-inkSoft">
                You can change or revoke any AI consent anytime in the Privacy tab.
              </Text>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

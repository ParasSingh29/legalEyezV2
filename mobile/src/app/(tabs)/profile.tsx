import { useCallback, useEffect, useState } from 'react';
import { Linking, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import { PageHeader } from '@/components/page-header';
import { WebFrame } from '@/components/web-frame';
import { ErrorBanner } from '@/components/error-banner';
import { SwitchRow } from '@/components/switch-row';
import {
  api,
  PROJECT_SUPPORT_EMAIL,
  PROJECT_SUPPORT_PHONE,
  PROJECT_SUPPORT_PHONE_DISPLAY,
  type VaultItem,
  type VaultRecordDetail,
} from '@/lib/api';
import { errorMessage, useAuth } from '@/lib/auth';
import { CONSENT_VERSION, useConsent } from '@/lib/consent';

const serif = Platform.OS === 'web' ? { fontFamily: 'Georgia, ui-serif, serif' } : undefined;

export default function ProfileScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { token, user, signedIn, signIn, signUp, signOut } = useAuth();
  const { consent, updateConsent, revokeAll } = useConsent();

  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Optional Login / Register modal state
  const [authModal, setAuthModal] = useState<'login' | 'register' | null>(null);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [dpdpCheck, setDpdpCheck] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  // Encrypted Vault list & viewer modal
  const [vaultItems, setVaultItems] = useState<VaultItem[]>([]);
  const [vaultBusy, setVaultBusy] = useState(false);
  const [viewingRecord, setViewingRecord] = useState<VaultRecordDetail | null>(null);
  const [viewBusyId, setViewBusyId] = useState<number | null>(null);

  const loadVault = useCallback(async () => {
    if (!token) {
      setVaultItems([]);
      return;
    }
    setVaultBusy(true);
    try {
      const res = await api.vaultList(token);
      setVaultItems(res.items);
    } catch {
      // ignore when vault unavailable
    } finally {
      setVaultBusy(false);
    }
  }, [token]);

  useEffect(() => {
    if (signedIn) {
      void loadVault();
    } else {
      setVaultItems([]);
    }
  }, [signedIn, loadVault]);

  async function handleRevokeAll() {
    setErr(null);
    await revokeAll();
    setMsg('All external AI consents revoked immediately. Local-only mode is active.');
  }

  async function handleAuthSubmit() {
    setErr(null);
    setMsg(null);
    setAuthBusy(true);
    try {
      const isEmail = emailInput.includes('@');
      if (authModal === 'register') {
        await signUp({
          email: isEmail ? emailInput.trim() : undefined,
          phone: !isEmail ? emailInput.trim() : undefined,
          password: passwordInput,
          dpdp_consent: dpdpCheck,
        });
        setMsg('Account created. Optional encrypted vault is now available.');
      } else {
        await signIn({
          email: isEmail ? emailInput.trim() : undefined,
          phone: !isEmail ? emailInput.trim() : undefined,
          password: passwordInput,
        });
        setMsg('Signed in successfully.');
      }
      setAuthModal(null);
      setEmailInput('');
      setPasswordInput('');
      setDpdpCheck(false);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleViewVaultItem(id: number) {
    if (!token) return;
    setErr(null);
    setViewBusyId(id);
    try {
      const detail = await api.vaultGet(token, id);
      setViewingRecord(detail);
    } catch (e) {
      setErr(errorMessage(e));
    } finally {
      setViewBusyId(null);
    }
  }

  async function handleDeleteVaultItem(id: number) {
    if (!token) return;
    setErr(null);
    try {
      await api.vaultDelete(token, id);
      setVaultItems((prev) => prev.filter((item) => item.id !== id));
      if (viewingRecord?.id === id) setViewingRecord(null);
      setMsg('Encrypted record permanently deleted.');
    } catch (e) {
      setErr(errorMessage(e));
    }
  }

  return (
    <WebFrame>
      <ScrollView
        className="flex-1 bg-canvas"
        contentContainerStyle={{ padding: 20, paddingTop: 16 + insets.top, paddingBottom: 28 + insets.bottom }}
      >
        <PageHeader withToggle />

        <Text className="mt-6 text-3xl text-navy" style={serif}>
          {t('profile.title')}
        </Text>
        <Text className="mt-2 text-sm leading-6 text-inkSoft">
          Granular DPDP-style consent controls, optional encrypted vault, and project support.
        </Text>

        <ErrorBanner message={err ?? ''} onDismiss={() => setErr(null)} />
        {msg ? (
          <View className="mt-3 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3">
            <Text className="text-xs font-medium text-[#15803D]">{msg}</Text>
          </View>
        ) : null}

        {/* Granular DPDP Consent Controls */}
        <View className="mt-5 rounded-xl2 border border-border bg-card p-4 shadow-card">
          <Text className="text-sm font-bold text-navy">External AI Consent (DPDP Controls)</Text>
          <Text className="mt-1 text-[11px] leading-4 text-inkSoft">
            All toggles default to OFF (local-only mode). Version: {consent.consentVersion ?? CONSENT_VERSION}
            {consent.updatedAt ? ` · Updated ${consent.updatedAt.slice(0, 19).replace('T', ' ')}` : ''}
          </Text>

          <View className="mt-4">
            <SwitchRow
              label="Voice Transcription (Groq Whisper)"
              subtitle="Send audio recordings/uploads to Groq for speech-to-text."
              value={consent.consentTranscription}
              onValueChange={(v) => void updateConsent({ consentTranscription: v })}
            />
            <View className="my-3 h-px bg-border" />
            <SwitchRow
              label="Action Plan AI Summary (Groq / Gemini)"
              subtitle="Send PII-redacted complaint text for tailored triage steps."
              value={consent.consentSummary}
              onValueChange={(v) => void updateConsent({ consentSummary: v })}
            />
            <View className="my-3 h-px bg-border" />
            <SwitchRow
              label="Document Forensic AI Review (Groq)"
              subtitle="Send up to 3,000 chars of PII-redacted extracted text to flag forgery clues."
              value={consent.consentForensic}
              onValueChange={(v) => void updateConsent({ consentForensic: v })}
            />
          </View>

          <Pressable
            onPress={() => void handleRevokeAll()}
            className="mt-4 min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl border border-unsafe/40 bg-[#FEF2F2] px-4"
            accessibilityRole="button"
          >
            <MaterialCommunityIcons name="shield-off-outline" size={16} color="#B91C1C" />
            <Text className="text-xs font-bold text-unsafe">Revoke All External AI Consent</Text>
          </Pressable>
        </View>

        {/* Optional Account & Encrypted Vault */}
        <View className="mt-4 rounded-xl2 border border-border bg-card p-4 shadow-card">
          <Text className="text-sm font-bold text-navy">Optional Account & Encrypted Vault</Text>
          {signedIn && user ? (
            <>
              <View className="mt-3 gap-1.5 rounded-lg bg-canvas p-3">
                <Text className="text-xs text-inkSoft">Account (masked): {user.email !== '****' ? user.email : user.phone}</Text>
                <Text className="text-xs text-inkSoft">Member since: {user.created_at?.slice(0, 10) ?? '—'}</Text>
              </View>

              <View className="mt-3">
                <SwitchRow
                  label="Save encrypted copy (opt-in)"
                  subtitle="AES-256-GCM envelope-encrypted records strictly scoped to your account."
                  value={consent.saveEncryptedCopy}
                  onValueChange={(v) => void updateConsent({ saveEncryptedCopy: v })}
                />
              </View>

              <View className="mt-4">
                <View className="flex-row items-center justify-between">
                  <Text className="text-xs font-bold uppercase tracking-wider text-inkSoft">
                    Your Encrypted Records ({vaultItems.length})
                  </Text>
                  <Pressable onPress={() => void loadVault()}>
                    <Text className="text-xs font-semibold text-teal">{vaultBusy ? 'Loading…' : 'Refresh'}</Text>
                  </Pressable>
                </View>

                {vaultItems.length === 0 ? (
                  <Text className="mt-2 text-xs text-inkSoft">No encrypted copies saved yet.</Text>
                ) : (
                  <View className="mt-2 gap-2">
                    {vaultItems.map((item) => (
                      <View
                        key={item.id}
                        className="flex-row items-center justify-between rounded-lg border border-border bg-canvas px-3 py-2"
                      >
                        <View className="flex-1 pr-2">
                          <Text className="text-xs font-semibold text-navy" numberOfLines={1}>
                            {item.label}
                          </Text>
                          <Text className="text-[11px] text-inkSoft">
                            {item.service} · {item.created_at.slice(0, 10)}
                          </Text>
                        </View>
                        <View className="flex-row items-center gap-1.5">
                          <Pressable
                            onPress={() => void handleViewVaultItem(item.id)}
                            disabled={viewBusyId === item.id}
                            className="rounded-lg border border-teal/40 bg-white px-2.5 py-1"
                            accessibilityRole="button"
                          >
                            <Text className="text-[11px] font-bold text-teal">
                              {viewBusyId === item.id ? '…' : 'View'}
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() => void handleDeleteVaultItem(item.id)}
                            className="rounded-lg border border-unsafe/40 bg-white px-2.5 py-1"
                            accessibilityRole="button"
                          >
                            <Text className="text-[11px] font-bold text-unsafe">Delete</Text>
                          </Pressable>
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </View>

              <Pressable
                onPress={() => void signOut()}
                className="mt-4 min-h-[44px] flex-row items-center justify-center gap-2 rounded-xl border border-border bg-canvas px-4"
              >
                <MaterialCommunityIcons name="logout" size={16} color="#0F2942" />
                <Text className="text-xs font-semibold text-navy">{t('profile.signOut')}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text className="mt-1.5 text-xs leading-5 text-inkSoft">
                You are using Guest Mode (no login required). Sign in only if you want an opt-in AES-256-GCM encrypted vault for saving copies of results.
              </Text>
              <View className="mt-3 flex-row gap-2">
                <Pressable
                  onPress={() => setAuthModal('login')}
                  className="flex-1 min-h-[44px] items-center justify-center rounded-xl bg-navy"
                >
                  <Text className="text-xs font-semibold text-white">Sign In</Text>
                </Pressable>
                <Pressable
                  onPress={() => setAuthModal('register')}
                  className="flex-1 min-h-[44px] items-center justify-center rounded-xl border border-border bg-canvas"
                >
                  <Text className="text-xs font-semibold text-navy">Create Account</Text>
                </Pressable>
              </View>
            </>
          )}
        </View>

        {/* Contact & Support (clickable tel: and mailto:) */}
        <View className="mt-4 rounded-xl2 border border-border bg-card p-4 shadow-card">
          <Text className="text-sm font-bold text-navy">Support & Project Contact</Text>
          <View className="mt-3 gap-2">
            <Pressable
              onPress={() => void Linking.openURL(`tel:${PROJECT_SUPPORT_PHONE}`).catch(() => {})}
              className="flex-row items-center gap-2 rounded-lg border border-border bg-canvas px-3 py-2.5"
            >
              <MaterialCommunityIcons name="phone" size={16} color="#0E7490" />
              <Text className="text-xs font-semibold text-navy">{PROJECT_SUPPORT_PHONE_DISPLAY}</Text>
            </Pressable>
            <Pressable
              onPress={() => void Linking.openURL(`mailto:${PROJECT_SUPPORT_EMAIL}`).catch(() => {})}
              className="flex-row items-center gap-2 rounded-lg border border-border bg-canvas px-3 py-2.5"
            >
              <MaterialCommunityIcons name="email-outline" size={16} color="#0E7490" />
              <Text className="text-xs font-semibold text-navy">{PROJECT_SUPPORT_EMAIL}</Text>
            </Pressable>
          </View>
        </View>

        <Text className="mt-6 text-center text-[11px] leading-5 text-inkSoft">
          © {new Date().getFullYear()} LegalEYEZ · Information & triage only, not legal advice.
        </Text>
      </ScrollView>

      {/* Decrypted Vault Record Viewer Modal */}
      <Modal
        visible={viewingRecord !== null}
        animationType="slide"
        transparent
        onRequestClose={() => setViewingRecord(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/40 p-4">
          <View className="w-full max-w-[440px] max-h-[85%] overflow-hidden rounded-2xl border border-border bg-white p-5">
            <View className="flex-row items-center justify-between border-b border-border pb-3">
              <View className="flex-1 pr-3">
                <Text className="text-base font-semibold text-navy" numberOfLines={1} style={serif}>
                  {viewingRecord?.label ?? 'Saved Record'}
                </Text>
                <Text className="mt-0.5 text-[11px] text-inkSoft">
                  {viewingRecord?.service === 'service1' ? 'Service 1 · Emergency Triage' : 'Service 2 · Document Verification'}
                  {viewingRecord?.created_at ? ` · ${viewingRecord.created_at.slice(0, 19).replace('T', ' ')}` : ''}
                </Text>
              </View>
              <Pressable onPress={() => setViewingRecord(null)} accessibilityRole="button">
                <Text className="text-base font-bold text-navy">✕</Text>
              </Pressable>
            </View>

            {viewingRecord ? (
              <ScrollView className="mt-3" contentContainerStyle={{ paddingBottom: 12 }}>
                {viewingRecord.service === 'service1' ? (
                  <View className="gap-3">
                    {viewingRecord.metadata?.prompt ? (
                      <View className="rounded-xl border border-border bg-canvas p-3">
                        <Text className="text-[11px] font-bold uppercase tracking-wider text-inkSoft">Your Query</Text>
                        <Text className="mt-1 text-xs leading-5 text-ink">{String(viewingRecord.metadata.prompt)}</Text>
                      </View>
                    ) : null}

                    {viewingRecord.metadata?.summary ? (
                      <View className="rounded-xl border border-border bg-canvas p-3">
                        <Text className="text-[11px] font-bold uppercase tracking-wider text-inkSoft">Summary</Text>
                        <Text className="mt-1 text-xs leading-5 text-ink">{String(viewingRecord.metadata.summary)}</Text>
                      </View>
                    ) : null}

                    {Array.isArray(viewingRecord.metadata?.aspects) && viewingRecord.metadata.aspects.length > 0 ? (
                      <View className="rounded-xl border border-border bg-canvas p-3">
                        <Text className="text-[11px] font-bold uppercase tracking-wider text-inkSoft">Legal Aspects</Text>
                        <View className="mt-1 gap-1">
                          {viewingRecord.metadata.aspects.map((a: unknown, idx: number) => (
                            <Text key={idx} className="text-xs leading-5 text-inkSoft">• {String(a)}</Text>
                          ))}
                        </View>
                      </View>
                    ) : null}

                    {Array.isArray(viewingRecord.metadata?.steps) && viewingRecord.metadata.steps.length > 0 ? (
                      <View className="rounded-xl border border-border bg-canvas p-3">
                        <Text className="text-[11px] font-bold uppercase tracking-wider text-inkSoft">Action Steps</Text>
                        <View className="mt-1 gap-1">
                          {viewingRecord.metadata.steps.map((s: unknown, idx: number) => (
                            <Text key={idx} className="text-xs leading-5 text-ink">{idx + 1}. {String(s)}</Text>
                          ))}
                        </View>
                      </View>
                    ) : null}
                  </View>
                ) : (
                  <View className="gap-3">
                    <View className="rounded-xl border border-border bg-canvas p-3">
                      <Text className="text-[11px] font-bold uppercase tracking-wider text-inkSoft">Saved Verdict</Text>
                      <Text className="mt-1 text-sm font-bold text-navy">
                        {String(viewingRecord.metadata?.verdict_subtype ?? viewingRecord.metadata?.verdict_level ?? '—')}
                      </Text>
                      <Text className="mt-1 text-xs text-inkSoft">
                        Authenticity Score: {viewingRecord.metadata?.score ?? '—'}/100 · Scam Intent: {viewingRecord.metadata?.scam_intent_score ?? '—'}%
                      </Text>
                    </View>
                    {viewingRecord.has_blob ? (
                      <View className="rounded-xl border border-[#99F6E4] bg-[#F0FDFA] p-3">
                        <Text className="text-xs font-medium text-[#0E7490]">
                          Encrypted original file blob is stored with this record ({viewingRecord.content_type}).
                        </Text>
                      </View>
                    ) : null}
                  </View>
                )}

                <Pressable
                  onPress={() => setViewingRecord(null)}
                  className="mt-4 h-[44px] items-center justify-center rounded-xl bg-navy"
                >
                  <Text className="text-xs font-semibold text-white">Close</Text>
                </Pressable>
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Optional Login / Register Modal */}
      <Modal visible={authModal !== null} animationType="slide" transparent onRequestClose={() => setAuthModal(null)}>
        <View className="flex-1 items-center justify-center bg-black/40 p-4">
          <View className="w-full max-w-[400px] rounded-2xl border border-border bg-white p-5">
            <View className="flex-row items-center justify-between">
              <Text className="text-lg font-semibold text-navy" style={serif}>
                {authModal === 'register' ? 'Create Account' : 'Sign In'}
              </Text>
              <Pressable onPress={() => setAuthModal(null)}>
                <Text className="text-base font-bold text-navy">✕</Text>
              </Pressable>
            </View>

            <TextInput
              value={emailInput}
              onChangeText={setEmailInput}
              placeholder="Email or phone number"
              placeholderTextColor="#94A3B8"
              autoCapitalize="none"
              className="mt-4 rounded-xl border border-border bg-canvas px-3 py-2.5 text-sm text-ink"
            />
            <TextInput
              value={passwordInput}
              onChangeText={setPasswordInput}
              placeholder="Password (min 8 characters)"
              placeholderTextColor="#94A3B8"
              secureTextEntry
              className="mt-3 rounded-xl border border-border bg-canvas px-3 py-2.5 text-sm text-ink"
            />

            {authModal === 'register' ? (
              <Pressable
                onPress={() => setDpdpCheck((v) => !v)}
                className="mt-3 flex-row items-start gap-2"
              >
                <View
                  className={`mt-0.5 h-4 w-4 items-center justify-center rounded border ${
                    dpdpCheck ? 'border-navy bg-navy' : 'border-border bg-white'
                  }`}
                >
                  {dpdpCheck ? <MaterialCommunityIcons name="check" size={12} color="#FFFFFF" /> : null}
                </View>
                <Text className="flex-1 text-[11px] leading-4 text-inkSoft">
                  I agree to the DPDP account consent notice for optional encrypted history storage.
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={() => void handleAuthSubmit()}
              disabled={authBusy || !emailInput.trim() || passwordInput.length < 8 || (authModal === 'register' && !dpdpCheck)}
              className={`mt-4 h-[46px] items-center justify-center rounded-xl ${
                authBusy || !emailInput.trim() || passwordInput.length < 8 || (authModal === 'register' && !dpdpCheck)
                  ? 'bg-navy/40'
                  : 'bg-navy'
              }`}
            >
              <Text className="text-sm font-semibold text-white">
                {authBusy ? 'Please wait…' : authModal === 'register' ? 'Register' : 'Sign In'}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </WebFrame>
  );
}

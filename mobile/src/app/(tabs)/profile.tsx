import { useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { PageHeader } from '@/components/page-header';
import { WebFrame } from '@/components/web-frame';
import { ErrorBanner } from '@/components/error-banner';
import { LanguageToggle } from '@/components/language-toggle';
import { SwitchRow } from '@/components/switch-row';
import { errorMessage, useAuth } from '@/lib/auth';

import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

const serif = Platform.OS === 'web' ? { fontFamily: 'Georgia, ui-serif, serif' } : undefined;

/** Methodology block (light blue eyebrow + body, arrow connector below). */
function Block({ title, body, last }: { title: string; body: string; last?: boolean }) {
  return (
    <View>
      <Text className="text-xs font-bold uppercase tracking-wider text-skyText">{title}</Text>
      <Text className="mt-1.5 text-[13px] leading-6 text-inkSoft">{body}</Text>
      {!last ? (
        <View className="my-4 items-center">
          <MaterialCommunityIcons name="arrow-down" size={18} color="#64748B" />
        </View>
      ) : null}
    </View>
  );
}

export default function ProfileScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { user, signOut, updatePreferences } = useAuth();

  const [localOnly, setLocalOnly] = useState(user?.local_only ?? true);
  const [aiSharing, setAiSharing] = useState(user?.ai_sharing_opt_in ?? false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function onSignOut() {
    await signOut();
    // the root layout's Stack.Protected guard then redirects to /login
  }

  async function savePreferences() {
    setErr(null);
    setMsg(null);
    setBusy(true);
    try {
      await updatePreferences({ local_only: localOnly, ai_sharing_opt_in: aiSharing });
      setMsg(t('common.saved'));
    } catch (e) {
      setErr(errorMessage(e));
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
        <View className="flex-row items-center justify-between">
          <PageHeader />
          <LanguageToggle />
        </View>

        <Text className="mt-6 text-4xl text-navy" style={serif}>{t('profile.title')}</Text>
        <Text className="mt-2 text-[15px] leading-6 text-inkSoft">{t('profile.subtitle')}</Text>

        <Text className="mt-6 text-base font-bold text-navy">{t('profile.pipelineTitle')}</Text>

        <View className="mt-3 rounded-xl2 border border-border bg-card p-5 shadow-card">
          <Block title={t('profile.block1Title')} body={t('profile.block1Sub')} />
          <Block title={t('profile.block2Title')} body={t('profile.block2Sub')} />
          <Block title={t('profile.block3Title')} body={t('profile.block3Sub')} />
          <View className="rounded-xl2 bg-skyBg p-4">
            <Block title={t('profile.block4Title')} body={t('profile.block4Sub')} last />
          </View>
        </View>

        {/* Account (masked IDs, privacy rule) */}
        <View className="mt-4 rounded-xl2 border border-border bg-card p-4 shadow-card">
          <Text className="text-sm font-semibold text-navy">{t('profile.account')}</Text>
          <View className="mt-3 gap-2">
            <View className="flex-row justify-between">
              <Text className="text-sm text-inkSoft">{t('profile.email')}</Text>
              <Text className="text-sm text-ink">{user?.email ?? '—'}</Text>
            </View>
            <View className="flex-row justify-between">
              <Text className="text-sm text-inkSoft">{t('profile.memberSince')}</Text>
              <Text className="text-sm text-ink">{user?.created_at ? user.created_at.slice(0, 10) : '—'}</Text>
            </View>
          </View>
        </View>

        {/* Preferences — Local-Only + AI opt-in (AI OFF by default) */}
        <View className="mt-4 rounded-xl2 border border-border bg-card p-4 shadow-card">
          <SwitchRow label={t('profile.localOnly')} subtitle={t('profile.localOnlySub')} value={localOnly} onValueChange={setLocalOnly} />
          <View className="my-3 h-px bg-border" />
          <SwitchRow label={t('profile.aiSharing')} subtitle={t('profile.aiSharingSub')} value={aiSharing} onValueChange={setAiSharing} />
          <ErrorBanner message={err ?? ''} onDismiss={() => setErr(null)} />
          {msg ? (
            <View className="rounded-xl bg-verified/10 p-3">
              <Text className="text-sm font-medium text-verified">{msg}</Text>
            </View>
          ) : null}
          <Pressable onPress={savePreferences} className="mt-3 h-[48px] items-center justify-center rounded-xl2 bg-navy" disabled={busy}>
            <Text className="text-sm font-semibold text-white">{busy ? t('common.loading') : t('common.save')}</Text>
          </Pressable>
        </View>

        {/* Sign out */}
        <Pressable
          onPress={onSignOut}
          className="mt-6 min-h-[48px] items-center justify-center gap-2 rounded-xl2 border border-unsafe/40 bg-card px-4"
        >
          <MaterialCommunityIcons name="logout" size={16} color="#B91C1C" />
          <Text className="text-sm font-semibold text-unsafe">{t('profile.signOut')}</Text>
        </Pressable>
      </ScrollView>
    </WebFrame>
  );
}

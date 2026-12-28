import { useState } from 'react';
import { Link, useRouter } from 'expo-router';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { errorMessage, useAuth } from '@/lib/auth';
import { ErrorBanner } from '@/components/error-banner';
import { Field } from '@/components/field';
import { PageHeader } from '@/components/page-header';
import { PrimaryButton } from '@/components/buttons';
import { WebFrame } from '@/components/web-frame';

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const serif = Platform.OS === 'web' ? { fontFamily: 'Georgia, ui-serif, serif' } : undefined;

function splitIdentifier(value: string) {
  const v = value.trim();
  if (!v) return { email: undefined, phone: undefined };
  if (EMAIL_RE.test(v)) return { email: v, phone: undefined };
  return { email: undefined, phone: v };
}

function ConsentRow({
  checked,
  onToggle,
  label,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
}) {
  return (
    <Pressable
      onPress={onToggle}
      className="flex-row items-start gap-3 py-1"
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
    >
      <View
        className={`mt-0.5 h-5 w-5 items-center justify-center rounded border ${
          checked ? 'border-navy bg-navy' : 'border-border bg-card'
        }`}
      >
        {checked ? <Text className="text-xs font-bold text-white">✓</Text> : null}
      </View>
      <Text className="flex-1 text-xs leading-4 text-inkSoft">{label}</Text>
    </Pressable>
  );
}

export default function RegisterScreen() {
  const { t } = useTranslation();
  const { signUp } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [dpdpConsent, setDpdpConsent] = useState(false);
  const [aiSharing, setAiSharing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function onSubmit() {
    setFormError(null);
    setBusy(true);
    try {
      await signUp({
        ...splitIdentifier(identifier),
        password,
        dpdp_consent: dpdpConsent,
      });
      router.replace('/(tabs)' as any);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <WebFrame>
      <ScrollView
        className="flex-1 bg-canvas"
        contentContainerClassName="px-4 pb-10"
        contentContainerStyle={{ paddingTop: Math.max(insets.top + 8, 18) }}
        keyboardShouldPersistTaps="handled"
      >
        <PageHeader withToggle />

        <Text className="mt-6 text-[28px] leading-[34px] text-navy" style={serif}>
          {t('auth.getStarted')}
        </Text>
        <Text className="mt-1.5 text-sm leading-5 text-inkSoft">
          {t('brand.tagline')}
        </Text>

        <View className="mt-5 gap-4 rounded-2xl border border-border bg-card p-5 shadow-card">
          <ErrorBanner message={formError ?? ''} onDismiss={() => setFormError(null)} />

          <Field
            label={t('auth.identifierPlaceholder')}
            value={identifier}
            onChangeText={setIdentifier}
            placeholder="you@example.com  |  +91 98765 43210"
            autoCapitalize="none"
          />

          <Field
            label={t('auth.password')}
            value={password}
            onChangeText={setPassword}
            secure
            placeholder="At least 8 characters"
            textContentType="password"
          />

          {/* DPDP consent — required */}
          <ConsentRow
            checked={dpdpConsent}
            onToggle={() => setDpdpConsent((v) => !v)}
            label={t('auth.dpdpNotice')}
          />

          {/* AI sharing — optional, unchecked by default */}
          <ConsentRow
            checked={aiSharing}
            onToggle={() => setAiSharing((v) => !v)}
            label={t('auth.aiSharing')}
          />

          <PrimaryButton
            label={t('auth.createAccount')}
            loading={busy}
            disabled={!identifier.trim() || password.length < 8 || !dpdpConsent}
            onPress={onSubmit}
          />
        </View>

        <View className="mt-6 items-center">
          <Text className="text-xs text-inkSoft">{t('already.registered')}</Text>
          <Link href="/(auth)/login" asChild>
            <Pressable
              className="mt-1 h-[44px] items-center justify-center px-3"
              accessibilityRole="link"
            >
              <Text className="text-sm font-semibold text-teal">{t('auth.signIn')}</Text>
            </Pressable>
          </Link>
        </View>
      </ScrollView>
    </WebFrame>
  );
}

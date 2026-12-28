import { Link } from 'expo-router';
import { Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '@/hooks/use-i18n-text';

import {
  EMERGENCY_NUMBERS,
  PROJECT_SUPPORT_EMAIL,
  PROJECT_SUPPORT_PHONE,
  PROJECT_SUPPORT_PHONE_DISPLAY,
} from '@/lib/api';
import { PageHeader } from '@/components/page-header';
import { WebFrame } from '@/components/web-frame';

import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

const serif = Platform.OS === 'web' ? { fontFamily: 'Georgia, ui-serif, serif' } : undefined;

/** Pill eyebrow badge above the headline. */
function Eyebrow({ label }: { label: string }) {
  return (
    <View className="self-start rounded-full border border-border bg-card px-3 py-1.5 shadow-card">
      <View className="flex-row items-center gap-1.5">
        <MaterialCommunityIcons name="clock" size={12} color="#0E7490" />
        <Text className="text-[11px] font-semibold uppercase tracking-widest text-inkSoft">{label}</Text>
      </View>
    </View>
  );
}

/** 3-column emergency call tile. */
function EmergencyTile({ label, number }: { label: string; number: string }) {
  return (
    <Pressable
      onPress={() => {
        import('expo-linking').then(({ default: L }) => L.openURL(`tel:${number}`)).catch(() => {});
      }}
      className="flex-1 items-center justify-center rounded-xl border border-border bg-card p-2 shadow-card"
      accessibilityRole="button"
      accessibilityLabel={`${label} ${number}`}
    >
      <MaterialCommunityIcons name="cellphone" size={18} color="#0E7490" />
      <Text className="mt-1 text-sm font-bold text-navy">{number}</Text>
      <Text className="text-[10px] text-inkSoft">{label}</Text>
    </Pressable>
  );
}

/** A full-width tappable service card (navy primary or white secondary). */
function ServiceCard({
  icon,
  title,
  subtitle,
  href,
  variant,
}: {
  icon: 'lightning-bolt' | 'shield-check';
  title: string;
  subtitle: string;
  href: string;
  variant: 'navy' | 'light';
}) {
  const navy = variant === 'navy';
  return (
    <Link href={href as any} asChild>
      <Pressable
        accessibilityRole="button"
        className={`flex-row items-center gap-3 rounded-xl2 p-4 ${
          navy ? 'bg-navy shadow-soft' : 'border border-border bg-card shadow-card'
        }`}
      >
        <View
          className={`h-12 w-12 items-center justify-center rounded-xl ${
            navy ? 'bg-white/10' : 'bg-skyBg'
          }`}
        >
          <MaterialCommunityIcons name={icon} size={22} color={navy ? '#FFFFFF' : '#0E7490'} />
        </View>
        <View className="flex-1">
          <Text className="text-lg font-bold" style={{ color: navy ? '#FFFFFF' : '#0F2942' }}>
            {title}
          </Text>
          <Text className="mt-0.5 text-sm" style={{ color: navy ? 'rgba(255,255,255,0.7)' : '#475569' }}>
            {subtitle}
          </Text>
        </View>
        <MaterialCommunityIcons name="chevron-right" size={22} color={navy ? '#FFFFFF' : '#0F2942'} />
      </Pressable>
    </Link>
  );
}

/** Numbered architecture row (01 / 02 / 03). */
function ArchitectureRow({ num, title, sub }: { num: string; title: string; sub: string }) {
  return (
    <View className="flex-row items-start gap-3">
      <View className="h-9 w-9 items-center justify-center rounded-lg bg-skyBg">
        <Text className="text-base font-bold text-skyText" style={serif}>{num}</Text>
      </View>
      <View className="flex-1">
        <Text className="text-base font-semibold text-navy">{title}</Text>
        <Text className="mt-0.5 text-[13px] leading-5 text-inkSoft">{sub}</Text>
      </View>
    </View>
  );
}

export default function HomeScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();

  return (
    <WebFrame>
      <ScrollView
        className="flex-1 bg-canvas"
        contentContainerStyle={{ padding: 20, paddingTop: 16 + insets.top, paddingBottom: 24 + insets.bottom }}
      >
        <PageHeader />

        <View className="mt-6">
          <Eyebrow label={t('home.greeting')} />
          <Text className="mt-4 text-[34px] leading-[1.1] text-navy" style={serif}>
            {t('home.title')}
          </Text>
          <Text className="mt-3 text-[15px] leading-6 text-inkSoft">{t('home.subtitle')}</Text>
        </View>

        {/* Service cards — navy primary + white secondary, full width */}
        <View className="mt-5 flex-1 gap-4">
          <ServiceCard
            variant="navy"
            icon="lightning-bolt"
            title={t('home.startTriage')}
            subtitle={t('home.startTriageSub')}
            href="/(tabs)/service1"
          />
          <ServiceCard
            variant="light"
            icon="shield-check"
            title={t('home.verifyDocument')}
            subtitle={t('home.verifyDocumentSub')}
            href="/(tabs)/service2"
          />
        </View>

        {/* Emergency contacts — 3 tiles */}
        <View className="mt-5 flex-row gap-3">
          <EmergencyTile label={t('home.police')} number={EMERGENCY_NUMBERS[0].number} />
          <EmergencyTile label={t('home.womenHelpline')} number={EMERGENCY_NUMBERS[1].number} />
          <EmergencyTile label={t('home.childLine')} number={EMERGENCY_NUMBERS[2].number} />
        </View>

        {/* Architecture — numbered 01/02/03 */}
        <View className="mt-5 rounded-xl2 border border-border bg-card p-5 shadow-card">
          <Text className="text-sm font-bold uppercase tracking-wider text-skyText">
            {t('home.architecture')}
          </Text>
          <View className="mt-4 gap-5">
            <ArchitectureRow num="01" title={t('home.step1Title')} sub={t('home.step1Sub')} />
            <ArchitectureRow num="02" title={t('home.step2Title')} sub={t('home.step2Sub')} />
            <ArchitectureRow num="03" title={t('home.step3Title')} sub={t('home.step3Sub')} />
          </View>
        </View>

        {/* Clickable contact & legal footer */}
        <View className="mt-6 items-center gap-2 border-t border-border pt-4">
          <View className="flex-row flex-wrap items-center justify-center gap-3">
            <Pressable onPress={() => void Linking.openURL(`tel:${PROJECT_SUPPORT_PHONE}`).catch(() => {})}>
              <Text className="text-[11px] font-semibold text-teal">{PROJECT_SUPPORT_PHONE_DISPLAY}</Text>
            </Pressable>
            <Pressable onPress={() => void Linking.openURL(`mailto:${PROJECT_SUPPORT_EMAIL}`).catch(() => {})}>
              <Text className="text-[11px] font-semibold text-teal">{PROJECT_SUPPORT_EMAIL}</Text>
            </Pressable>
          </View>
          <Text className="px-2 text-center text-[11px] leading-5 text-inkSoft">
            © {new Date().getFullYear()} LegalEYEZ · {t('home.disclaimer')}
          </Text>
        </View>
      </ScrollView>
    </WebFrame>
  );
}

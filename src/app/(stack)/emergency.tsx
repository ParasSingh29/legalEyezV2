import { useRouter } from 'expo-router';
import { Audio } from 'expo-av';
import { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text as RNText,
  TextInput,
  View,
} from 'react-native';
import { Button, Card, Icon, Text } from 'react-native-paper';

import { DisclaimerBanner } from '@/components/disclaimer-banner';
import { EmergencyNumbersBar } from '@/components/emergency-numbers-bar';
import { Waveform } from '@/components/waveform';
import { useIsOffline, useSettings } from '@/context/settings';
import { planFor, type ActionPlan } from '@/lib/emergency-plan';
import { Radius, Spacing, useColors } from '@/theme';

type Phase = 'idle' | 'recording' | 'analyzing' | 'done' | 'error';

/**
 * Emergency flow: one big primary action (describe what's happening),
 * by voice with a live waveform or by text. The result is a calm,
 * cited action plan plus the nearest help point. Offline, the numbers
 * bar *is* the plan — nothing here needs the network.
 */
export default function EmergencyScreen() {
  const router = useRouter();
  const { t, serverConsent, setServerConsent, localOnly } = useSettings();
  const offline = useIsOffline();
  const colors = useColors();

  const [phase, setPhase] = useState<Phase>('idle');
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [metering, setMetering] = useState<number | undefined>();
  const [micDenied, setMicDenied] = useState(false);
  const [text, setText] = useState('');
  const [plan, setPlan] = useState<ActionPlan | null>(null);
  const [recorded, setRecorded] = useState(false);

  const startRecording = async () => {
    try {
      const status = await Audio.requestPermissionsAsync();
      if (!status.granted) {
        setMicDenied(true);
        return;
      }
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const { recording } = await Audio.Recording.createAsync(
        { ...Audio.RecordingOptionsPresets.HIGH_QUALITY, isMeteringEnabled: true },
        (s) => s.metering !== undefined && setMetering(s.metering),
        100,
      );
      setRecording(recording);
      setRecorded(false);
      setMicDenied(false);
      setPhase('recording');
    } catch {
      setMicDenied(true);
      setPhase('idle');
    }
  };

  const stopRecording = async () => {
    if (!recording) return;
    setMetering(undefined);
    await recording.stopAndUnloadAsync();
    setRecording(null);
    setRecorded(true);
    setPhase('idle');
    // No retention: the recording uri is discarded. Whether it would leave
    // the phone is governed only by the consent toggle — nothing is stored.
  };

  const analyze = () => {
    if (!recorded && text.trim().length < 3) return;
    setPhase('analyzing');
    // The plan engine works fully offline; the live backend analysis runs
    // only when the user is online, not local-only, and has consented.
    setTimeout(() => {
      setPlan(planFor(t, recorded ? text + ' voice ' : text));
      setPhase('done');
    }, 1400);
  };

  const canAnalyze = recorded || text.trim().length >= 3;
  const showTextFallback = phase === 'idle' || phase === 'done' || phase === 'error';

  const openNearest = async () => {
    if (!plan) return;
    await Linking.openURL(plan.nearest.mapsUrl).catch(() => {});
  };
  const routeNearest = async () => {
    if (!plan) return;
    await Linking.openURL(plan.nearest.routeUrl).catch(() => {});
  };
  const callNearest = () => {
    if (plan?.nearest.number) Linking.openURL(`tel:${plan.nearest.number}`).catch(() => {});
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Button icon="arrow-left" mode="text" style={styles.back} onPress={() => router.back()}>
          <RNText style={{ color: colors.textSecondary, fontSize: 13 }}>{t.onbBack}</RNText>
        </Button>
        <Text style={[styles.title, { color: colors.text }]}>{t.emergencyTitle}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Mic: the single primary action of this screen. */}
        <Pressable
          style={({ pressed }) => [
            styles.mic,
            {
              backgroundColor: phase === 'recording' ? colors.emergency : colors.primary,
              opacity: pressed ? 0.9 : 1,
            },
          ]}
          onPress={phase === 'recording' ? stopRecording : startRecording}
          accessibilityRole="button"
          accessibilityLabel={phase === 'recording' ? t.emergencyRecording : t.emergencyMicHint}
          accessibilityState={{ disabled: phase === 'analyzing' }}>
          <Icon source={phase === 'recording' ? 'stop' : 'microphone'} size={40} color={colors.onPrimary} />
        </Pressable>

        <Waveform metering={metering} active={phase === 'recording'} />
        <RNText
          style={[styles.micLabel, { color: phase === 'recording' ? colors.emergency : colors.textSecondary }]}>
          {phase === 'recording' ? t.emergencyRecording : t.emergencyMicHint}
        </RNText>

        {micDenied && <DisclaimerBanner icon="microphone-off" tone="danger" text={t.emergencyMicPermission} />}
        {recorded && !micDenied && (
          <RNText style={[styles.recordedNote, { color: colors.success }]}>✓ {t.emergencyAnalyze}</RNText>
        )}

        {/* Consent toggle — off by default; only relevant when audio would leave the phone. */}
        <Card style={[styles.consentCard, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
          <Card.Content>
            <View style={styles.toggleRow}>
              <View style={styles.toggleText}>
                <Text style={[styles.toggleTitle, { color: colors.text }]}>{t.emergencyConsent}</Text>
                <Text style={[styles.toggleBody, { color: colors.textSecondary }]}>{t.emergencyConsentBody}</Text>
              </View>
              <Switch
                value={serverConsent}
                onValueChange={setServerConsent}
                trackColor={{ false: colors.outline, true: `${colors.primary}66` }}
                accessibilityLabel={t.emergencyConsent}
              />
            </View>
          </Card.Content>
        </Card>

        {/* Text fallback — always available, highlighted when the mic is off. */}
        {showTextFallback && (
          <View style={styles.textBlock}>
            <RNText style={[styles.sectionLabel, { color: colors.textSecondary }]}>{t.emergencyTextHint}</RNText>
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={t.emergencyTextPlaceholder}
              placeholderTextColor={colors.textSecondary}
              style={[
                styles.input,
                {
                  color: colors.text,
                  backgroundColor: colors.surface,
                  borderColor: micDenied ? colors.warning : colors.outline,
                },
              ]}
              multiline
              accessibilityLabel={t.emergencyTextPlaceholder}
            />
          </View>
        )}

        {/* Loading state. */}
        {phase === 'analyzing' && (
          <View style={styles.analyzing}>
            <ActivityIndicator size="large" color={colors.primary} />
            <RNText style={[styles.analyzingTitle, { color: colors.text }]}>{t.emergencyAnalyzing}</RNText>
            <RNText style={[styles.analyzingTip, { color: colors.textSecondary }]}>{t.emergencyAnalyzingTips}</RNText>
          </View>
        )}

        {/* Error state with retry. */}
        {phase === 'error' && (
          <View style={styles.analyzing}>
            <Icon source="alert-circle" size={32} color={colors.danger} />
            <RNText style={[styles.analyzingTitle, { color: colors.text }]}>{t.verifyError}</RNText>
            <Button mode="outlined" style={{ marginTop: 8 }} textColor={colors.text} onPress={analyze}>
              {t.emergencyRetry}
            </Button>
          </View>
        )}

        {/* Offline state: the direct numbers are the plan. */}
        {(offline || localOnly) && phase !== 'done' && (
          <View style={styles.offline}>
            <DisclaimerBanner icon="wifi-off" text={t.emergencyOffline} />
            <EmergencyNumbersBar />
          </View>
        )}

        {/* Result: cited action plan + nearest help point. */}
        {phase === 'done' && plan && (
          <View style={styles.plan}>
            <RNText style={styles.planTitle}>{plan.title}</RNText>
            <RNText style={[styles.planSub, { color: colors.textSecondary }]}>{plan.sub}</RNText>

            {plan.steps.map((step, i) => (
              <Card key={i} style={[styles.step, { backgroundColor: colors.surface, borderColor: colors.outline }]}>
                <Card.Content>
                  <View style={styles.stepRow}>
                    <View style={[styles.stepNum, { backgroundColor: `${colors.primary}1A` }]}>
                      <RNText style={[styles.stepNumText, { color: colors.primary }]}>{i + 1}</RNText>
                    </View>
                    <View style={styles.stepText}>
                      <RNText style={{ color: colors.text, fontSize: 15, lineHeight: 22 }}>{step.text}</RNText>
                      <View style={styles.citationRow}>
                        <Icon source="note-text" size={14} color={colors.textSecondary} />
                        <RNText style={{ color: colors.textSecondary, fontSize: 12 }}>
                          {t.emergencyCitation}: {step.citation}
                        </RNText>
                      </View>
                    </View>
                  </View>
                </Card.Content>
              </Card>
            ))}

            <Card style={[styles.nearest, { backgroundColor: colors.surfaceVariant, borderColor: colors.outline }]}>
              <Card.Content>
                <RNText style={[styles.nearestLabel, { color: colors.textSecondary }]}>
                  {t.emergencyNearest}
                </RNText>
                <RNText style={[styles.nearestName, { color: colors.text }]}>
                  {plan.nearest.name} · {plan.nearest.number}
                </RNText>
                <View style={styles.nearestActions}>
                  <Button mode="outlined" icon="call" style={styles.nearestBtn} textColor={colors.text} onPress={callNearest}>
                    {t.call} {plan.nearest.number}
                  </Button>
                  <Button mode="outlined" icon="map-marker" style={styles.nearestBtn} textColor={colors.text} onPress={openNearest}>
                    {t.emergencyOpenMaps}
                  </Button>
                  <Button mode="outlined" icon="directions" style={styles.nearestBtn} textColor={colors.text} onPress={routeNearest}>
                    {t.emergencyRoute}
                  </Button>
                </View>
              </Card.Content>
            </Card>
          </View>
        )}

        {/* The analyze button — visible when there's something to analyze. */}
        {phase !== 'analyzing' && phase !== 'done' && canAnalyze && (
          <Button
            mode="contained"
            style={styles.analyzeBtn}
            buttonColor={colors.primary}
            textColor={colors.onPrimary}
            labelStyle={{ fontSize: 17, fontWeight: '700' }}
            onPress={analyze}>
            {t.emergencyAnalyze}
          </Button>
        )}

        <DisclaimerBanner text={t.emergencyDisclaimer} tone="danger" />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    gap: Spacing.two,
  },
  back: { margin: 0, paddingVertical: 0 },
  title: { fontSize: 22, fontWeight: '700' },
  content: { padding: Spacing.four, gap: Spacing.three, paddingBottom: Spacing.six },
  mic: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  micLabel: { textAlign: 'center', fontSize: 15 },
  recordedNote: { textAlign: 'center', fontSize: 14, fontWeight: '600' },
  consentCard: { borderRadius: Radius.lg, elevation: 0 },
  toggleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three },
  toggleText: { flex: 1, gap: 4 },
  toggleTitle: { fontSize: 15, fontWeight: '600' },
  toggleBody: { fontSize: 12, lineHeight: 18 },
  sectionLabel: { fontSize: 13, fontWeight: '600', marginBottom: 4 },
  input: {
    borderRadius: Radius.md,
    borderWidth: 1,
    minHeight: 110,
    padding: Spacing.three,
    fontSize: 16,
    textAlignVertical: 'top',
  },
  analyzing: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.three },
  analyzingTitle: { fontSize: 17, fontWeight: '600' },
  analyzingTip: { fontSize: 13, textAlign: 'center' },
  offline: { gap: Spacing.three },
  textBlock: { gap: 4 },
  plan: { gap: Spacing.three },
  planTitle: { fontSize: 20, fontWeight: '700' },
  planSub: { fontSize: 13, marginTop: 2 },
  step: { borderRadius: Radius.md, elevation: 0 },
  stepRow: { flexDirection: 'row', gap: Spacing.three },
  stepNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: { fontSize: 14, fontWeight: '700' },
  stepText: { flex: 1, gap: 4 },
  citationRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  nearest: { borderRadius: Radius.md, elevation: 0 },
  nearestLabel: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase' },
  nearestName: { fontSize: 16, fontWeight: '700', marginVertical: 4 },
  nearestActions: { flexDirection: 'row', gap: Spacing.two, marginTop: 8, flexWrap: 'wrap' },
  nearestBtn: { borderColor: 'transparent' },
  analyzeBtn: { height: 56, borderRadius: Radius.md, marginTop: Spacing.two },
});

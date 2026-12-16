import { useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import { useState, useRef } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Button, Card, Icon, Text } from 'react-native-paper';

import { DisclaimerBanner } from '@/components/disclaimer-banner';
import ResultMeter from '@/components/result-meter';
import { useSettings } from '@/context/settings';
import {
  analyzeDocument,
  stubResult,
  type VerificationResult,
} from '@/lib/verify-result';
import { Radius, Spacing, useColors } from '@/theme';

type Phase = 'pick' | 'progress' | 'result' | 'error';

/**
 * Verify flow: scan (camera + edge-detection frame) or pick a file,
 * watch progress, then read two meters, a tier badge, the expandable
 * "why" list and confirm-with-issuer advice. Nothing is retained.
 */
export default function VerifyScreen() {
  const router = useRouter();
  const { t, serverConsent, localOnly } = useSettings();
  const colors = useColors();
  const cameraRef = useRef<CameraView>(null);

  const [permission, requestPermission] = useCameraPermissions();
  const [cameraOn, setCameraOn] = useState(false);
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState<Phase>('pick');
  const [photo, setPhoto] = useState<string | null>(null);
  const [pickedName, setPickedName] = useState<string | null>(null);
  const [result, setResult] = useState<VerificationResult | null>(null);

  const runAnalysis = async (uri: string) => {
    setPhase('progress');
    const res = await analyzeDocument(uri, { online: !localOnly, consent: serverConsent });
    setResult(res);
    setPhase('result');
  };

  const pickFile = async () => {
    const doc = await DocumentPicker.getDocumentAsync({ type: '*/*' });
    if (doc.canceled || !doc.assets?.length) return;
    setPickedName(doc.assets[0].name ?? null);
    setPhoto(null);
    void runAnalysis(doc.assets[0].uri);
  };

  const capture = async () => {
    const camera = cameraRef.current;
    if (!camera) return;
    const captured = await camera.takePictureAsync({ quality: 0.9 });
    if (!captured.uri) return;
    setCameraOn(false);
    setReady(false);
    setPickedName(null);
    setPhoto(captured.uri);
    void runAnalysis(captured.uri);
  };

  const tierColor = (tier: VerificationResult['tier']) =>
    tier === 'high' ? colors.danger : tier === 'medium' ? colors.warning : colors.success;
  const tierLabel = (tier: VerificationResult['tier']) =>
    tier === 'high' ? t.tierHigh : tier === 'medium' ? t.tierMedium : t.tierLow;
  const tierIcon = (tier: VerificationResult['tier']) =>
    tier === 'high' ? 'alert' : tier === 'medium' ? 'exclamation' : 'check-decagram';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Button icon="arrow-left" mode="text" style={styles.back} onPress={() => router.back()}>
          <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{t.onbBack}</Text>
        </Button>
        <Text style={[styles.title, { color: colors.text }]}>{t.verifyTitle}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {phase === 'pick' && (
          <View style={styles.pickGrid}>
            <Text style={[styles.sub, { color: colors.textSecondary }]}>{t.verifySub}</Text>

            {cameraOn ? (
              <View style={styles.cameraWrap}>
                <CameraView
                  ref={(c) => {
                    cameraRef.current = c;
                  }}
                  style={StyleSheet.absoluteFill}
                  facing="back"
                  onCameraReady={() => setReady(true)}
                />
                <EdgeDetectFrame color={colors.primary} />
                <Button
                  mode="contained"
                  style={styles.captureBtn}
                  buttonColor={colors.primary}
                  textColor={colors.onPrimary}
                  disabled={!ready}
                  icon="camera"
                  onPress={capture}>
                  {t.verifyCapture}
                </Button>
                <Button
                  mode="text"
                  style={styles.closeCamBtn}
                  textColor={colors.text}
                  icon="close"
                  onPress={() => {
                    setCameraOn(false);
                    setReady(false);
                  }}>
                  {t.onbBack}
                </Button>
              </View>
            ) : (
              <View style={styles.pickCards}>
                <Card style={styles.pickCardBg}>
                  <Card.Content>
                    <Button
                      mode="outlined"
                      icon="camera-flip"
                      style={styles.pickBtn}
                      textColor={colors.text}
                      onPress={() => {
                        setCameraOn(true);
                        void requestPermission();
                      }}>
                      {t.verifyCamera}
                    </Button>
                    {permission === null && (
                      <Text style={[styles.muted, { color: colors.textSecondary }]}>
                        {t.verifyNoCamera}
                      </Text>
                    )}
                  </Card.Content>
                </Card>
                <Card style={styles.pickCardBg}>
                  <Card.Content>
                    <Button
                      mode="outlined"
                      icon="folder-open"
                      style={styles.pickBtn}
                      textColor={colors.text}
                      onPress={pickFile}>
                      {t.verifyPickFile}
                    </Button>
                  </Card.Content>
                </Card>
              </View>
            )}

            {(photo || pickedName) && (
              <View style={[styles.preview, { borderColor: colors.outline, backgroundColor: colors.surface }]}>
                {photo && <Image source={photo} style={styles.previewImg} contentFit="contain" transition={200} />}
                <View style={styles.previewMeta}>
                  <Icon source="file-image" size={18} color={colors.primary} />
                  <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                    {pickedName ?? 'camera-capture'}
                  </Text>
                </View>
              </View>
            )}

            <DisclaimerBanner text={t.verifyScanHint} />
          </View>
        )}

        {phase === 'progress' && (
          <View style={styles.progressCard}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={[styles.progressTitle, { color: colors.text }]}>{t.verifyAnalyzing}</Text>
            <Text style={[styles.muted, { color: colors.textSecondary }]}>{t.verifyAnalyzingSub}</Text>
          </View>
        )}

        {phase === 'result' && result && (
          <View style={styles.result}>
            <View style={[styles.tierRow, { backgroundColor: `${tierColor(result.tier)}1A` }]}>
              <Icon source={tierIcon(result.tier)} size={24} color={tierColor(result.tier)} />
              <Text style={[styles.tierText, { color: tierColor(result.tier) }]}>
                {tierLabel(result.tier)}
              </Text>
            </View>

            <ResultMeter label={t.meterAuthenticity} score={result.authenticity} tone="success" reasons={result.reasons} />
            <ResultMeter label={t.meterScam} score={result.scamIntent} tone="danger" reasons={[]} />

            <Card style={styles.issuerCardBg}>
              <Card.Content>
                <Text style={[styles.issuerTitle, { color: colors.text }]}>{t.confirmIssuer}</Text>
                <Text style={[styles.issuerBody, { color: colors.textSecondary }]}>
                  {result.issuer ? `${result.issuer}. ` : ''}
                  {t.confirmIssuerBody}
                </Text>
                <Button
                  mode="outlined"
                  icon="phone"
                  style={{ borderColor: colors.outline, marginTop: 8 }}
                  textColor={colors.text}
                  onPress={() => Linking.openURL('https://nalsa.gov.in').catch(() => {})}>
                  NALSA · 15100
                </Button>
              </Card.Content>
            </Card>

            <Button
              mode="text"
              style={styles.tryAgain}
              textColor={colors.textSecondary}
              icon="refresh"
              onPress={() => {
                setPhoto(null);
                setPickedName(null);
                setResult(null);
                setPhase('pick');
              }}>
              {t.verifyTryAgain}
            </Button>

            <DisclaimerBanner text={t.verifyDisclaimer} />
          </View>
        )}

        {phase === 'error' && (
          <View style={styles.progressCard}>
            <Icon source="alert-circle" size={40} color={colors.danger} />
            <Text style={[styles.progressTitle, { color: colors.text }]}>{t.verifyError}</Text>
            <Button
              mode="outlined"
              style={{ marginTop: 8 }}
              textColor={colors.text}
              onPress={() => setPhase('pick')}>
              {t.verifyTryAgain}
            </Button>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

// ---- helpers ----

function EdgeDetectFrame({ color }: { color: string }) {
  const c = {
    position: 'absolute' as const,
    width: 28,
    height: 28,
    borderColor: color,
    borderWidth: 3,
  };
  return (
    <View style={styles.frameOverlay} pointerEvents="none" accessibilityElementsHidden>
      <View style={[c, { top: 16, left: 16, borderRightWidth: 0, borderBottomWidth: 0 }]} />
      <View style={[c, { top: 16, right: 16, borderLeftWidth: 0, borderBottomWidth: 0 }]} />
      <View style={[c, { bottom: 16, left: 16, borderRightWidth: 0, borderTopWidth: 0 }]} />
      <View style={[c, { bottom: 16, right: 16, borderLeftWidth: 0, borderTopWidth: 0 }]} />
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
  sub: { fontSize: 14, lineHeight: 20 },
  pickGrid: { gap: Spacing.three },
  cameraWrap: {
    position: 'relative',
    height: 300,
    borderRadius: Radius.lg,
    overflow: 'hidden',
    backgroundColor: '#000',
  },
  frameOverlay: StyleSheet.absoluteFill,
  captureBtn: { position: 'absolute', bottom: 16, alignSelf: 'center' },
  closeCamBtn: { position: 'absolute', top: 8, right: 8 },
  pickCards: { gap: Spacing.three },
  pickCardBg: { borderRadius: Radius.md, elevation: 0, backgroundColor: 'transparent' },
  pickBtn: { width: '100%', borderRadius: Radius.sm },
  muted: { fontSize: 13, marginTop: 6 },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: 12,
  },
  previewImg: { width: 64, height: 64, borderRadius: Radius.sm },
  previewMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  progressCard: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.six },
  progressTitle: { fontSize: 17, fontWeight: '600' },
  result: { gap: Spacing.three },
  tierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: Radius.md,
    padding: 16,
  },
  tierText: { fontSize: 20, fontWeight: '700' },
  issuerCardBg: { borderRadius: Radius.md, elevation: 0 },
  issuerTitle: { fontSize: 16, fontWeight: '700' },
  issuerBody: { fontSize: 14, lineHeight: 20, marginTop: 6 },
  tryAgain: { alignSelf: 'center', marginTop: -4 },
});

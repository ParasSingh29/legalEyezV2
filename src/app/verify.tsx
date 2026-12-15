import { useState } from 'react';
import { StyleSheet, View, Pressable } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Colors, Spacing } from '@/constants/theme';
import { ThemedText } from '@/components/themed-text';
import ResultMeter from '@/components/result-meter';

export default function VerifyScreen() {
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const pickDocument = async () => {
    try {
      const doc = await DocumentPicker.getDocumentAsync({});
      if (doc.canceled) return;

      setLoading(true);
      // Stub: in production, this would call the FastAPI backend:
      // const formData = new FormData();
      // formData.append('file', { uri: doc.assets[0].uri, ... });
      // const res = await fetch(`${API_BASE}/api/verify/`, { method: 'POST', body: formData });

      // Simulate backend response
      setTimeout(() => {
        setResult({
          tier: 'Likely genuine',
          S: 65.5,
          authenticity_meter: 75.0,
          scam_intent_meter: 15.0,
          reasons: [
            'Signature present, quality good',
            'No suspicious editing software detected in PDF metadata'
          ],
        });
        setLoading(false);
      }, 1500);
    } catch (e) {
      console.error(e);
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <ThemedText style={styles.title}>Document Verification</ThemedText>
      <Pressable style={styles.button} onPress={pickDocument} disabled={loading}>
        <ThemedText style={styles.buttonText}>
          {loading ? 'Analyzing...' : 'Upload/Scan Document'}
        </ThemedText>
      </Pressable>

      {result && (
        <View style={styles.resultContainer}>
          <ThemedText style={styles.tier}>Tier: {result.tier}</ThemedText>
          <ResultMeter
            label="Authenticity"
            score={result.authenticity_meter}
            color="#22c55e"
            reasons={result.reasons}
          />
          <ResultMeter
            label="Scam Intent"
            score={result.scam_intent_meter}
            color="#ef4444"
            reasons={['Pressure cues detected (stub)']}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: Spacing.three },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: Spacing.two },
  button: {
    backgroundColor: Colors.light.text,
    padding: Spacing.three,
    borderRadius: Spacing.two,
    alignItems: 'center'
  },
  buttonText: { color: Colors.light.background, fontWeight: 'bold' },
  resultContainer: { marginTop: Spacing.four },
  tier: { fontSize: 18, fontWeight: 'bold', marginBottom: Spacing.two }
});

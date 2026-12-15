import { useState } from 'react';
import { StyleSheet, View, Pressable, Alert } from 'react-native';
import { Audio } from 'expo-av';
import { Colors, Spacing } from '@/constants/theme';
import { ThemedText } from '@/components/themed-text';

export default function TriageScreen() {
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  const startRecording = async () => {
    try {
      await Audio.requestPermissionsAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      setRecording(recording);
      setIsRecording(true);
    } catch (err) {
      console.error(err);
      Alert.alert('Error', 'Failed to start recording');
    }
  };

  const stopRecording = async () => {
    if (!recording) return;
    setIsRecording(false);
    await recording.stopAndUnloadAsync();
    const uri = recording.getURI();
    setRecording(null);
    console.log('Recording stopped at:', uri);
    // TODO: Send to backend /api/triage/process
  };

  return (
    <View style={styles.container}>
      <ThemedText style={styles.title}>Emergency Triage</ThemedText>
      <Pressable
        style={[styles.button, isRecording && styles.recordingButton]}
        onPress={isRecording ? stopRecording : startRecording}
      >
        <ThemedText style={styles.buttonText}>
          {isRecording ? 'Stop Recording' : 'Hold to Record Voice'}
        </ThemedText>
      </Pressable>
      <ThemedText style={styles.disclaimer}>
        This is for information only. Call 112 for immediate emergencies.
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: Spacing.three },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: Spacing.two },
  button: { backgroundColor: Colors.light.text, padding: Spacing.three, borderRadius: Spacing.two, alignItems: 'center' },
  recordingButton: { backgroundColor: '#ef4444' },
  buttonText: { color: Colors.light.background, fontWeight: 'bold' },
  disclaimer: { marginTop: Spacing.two, color: Colors.light.textSecondary, textAlign: 'center' }
});

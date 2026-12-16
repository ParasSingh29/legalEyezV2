import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { useColors } from '@/theme';

type WaveformProps = {
  /** Latest level reading, -160 dBFS (silence) to 0 dBFS (loudest). */
  metering?: number;
  active: boolean;
};

const BAR_COUNT = 48;

/**
 * Calm animated waveform. Bars are driven by the real mic level when a
 * recording is active; otherwise a gentle idle pulse. Accessibility:
 * it's decorative — the mic button carries the real state.
 */
export function Waveform({ metering, active }: WaveformProps) {
  const colors = useColors();

  const peaks = useMemo(() => {
    // A fixed, smooth curve of pseudo-random peaks so it never looks chaotic.
    return Array.from({ length: BAR_COUNT }, (_, i) => {
      const x = i / BAR_COUNT;
      // Base shape: two gentle humps
      const base = 0.25 + 0.5 * Math.sin(x * Math.PI * 2) ** 2 + 0.15 * Math.sin(x * Math.PI * 5);
      return base;
    });
  }, []);

  // Normalise metering (-160..0 dBFS) to a 0..1 activity factor.
  const level = active ? Math.max(0, Math.min(1, ((metering ?? -60) + 60) / 60)) : 0;

  return (
    <View
      style={styles.wrap}
      accessibilityElementsHidden
      aria-hidden
      onLayout={() => undefined}>
      {peaks.map((p, i) => {
        const h = active ? 6 + p * 26 * (0.5 + level) : 4 + p * 8;
        return (
          <View
            key={i}
            style={[
              styles.bar,
              {
                height: h,
                backgroundColor: active ? colors.primary : colors.outline,
                opacity: active ? 0.9 : 0.5,
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 48,
    justifyContent: 'center',
  },
  bar: {
    width: 3,
    borderRadius: 2,
  },
});

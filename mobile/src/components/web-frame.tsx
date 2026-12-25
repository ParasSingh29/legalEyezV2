import { ReactNode } from 'react';
import { Platform, View } from 'react-native';

/**
 * On web, centers the app in a phone-width frame with a soft outer border
 * over a soft off-white canvas. On native, renders children directly.
 */
export function WebFrame({ children, pad = 0 }: { children: ReactNode; pad?: number }) {
  if (Platform.OS !== 'web') {
    return <View style={{ flex: 1, backgroundColor: '#F8FAFC' }}>{children}</View>;
  }
  return (
    <View className="flex-1 items-center justify-center bg-[#F5F6F8] px-3 pt-4">
      <View
        className="w-full max-w-[480px] flex-1 overflow-hidden rounded-t-[24px] border border-b-0 border-border bg-canvas"
        style={{ boxShadow: '0 12px 40px rgba(15,41,66,0.12)' } as any}
      >
        <View style={{ flex: 1, padding: pad, backgroundColor: '#F8FAFC' }}>{children}</View>
      </View>
    </View>
  );
}

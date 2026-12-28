import { Link } from 'expo-router';
import { Platform, Text, View, Pressable } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import { WebFrame } from '@/components/web-frame';

const serif = Platform.OS === 'web' ? { fontFamily: 'Georgia, ui-serif, serif' } : undefined;

export default function NotFoundScreen() {
  return (
    <WebFrame>
      <View className="flex-1 items-center justify-center bg-canvas px-6">
        <View className="h-14 w-14 items-center justify-center rounded-2xl bg-navy">
          <MaterialCommunityIcons name="scale-balance" size={28} color="#FFFFFF" />
        </View>
        <Text className="mt-5 text-3xl text-navy" style={serif}>
          404 — Page Not Found
        </Text>
        <Text className="mt-2 text-center text-sm leading-6 text-inkSoft">
          The page you are looking for does not exist or has been moved.
        </Text>
        <Link href="/(tabs)" asChild>
          <Pressable className="mt-6 h-[48px] items-center justify-center rounded-xl2 bg-navy px-6">
            <Text className="text-sm font-semibold text-white">Return Home</Text>
          </Pressable>
        </Link>
      </View>
    </WebFrame>
  );
}

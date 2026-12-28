import { useState } from 'react';
import { Link, useRouter } from 'expo-router';
import { Modal, Platform, Pressable, Text, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

import { useAuth } from '@/lib/auth';
import { LanguageToggle } from './language-toggle';

/**
 * Top brand chrome: clickable dark-navy scales-of-justice badge + "LegalEYEZ"
 * serif wordmark (navigates Home), compact mobile quick menu (with Log Out /
 * Sign In -> Login page), and EN/HI pill.
 */
export function PageHeader({ withToggle }: { withToggle?: boolean }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { signedIn, signOut } = useAuth();
  const router = useRouter();

  async function handleLogOut() {
    setMenuOpen(false);
    await signOut();
    router.replace('/(auth)/login' as any);
  }

  function handleGoLogin() {
    setMenuOpen(false);
    router.push('/(auth)/login' as any);
  }

  return (
    <View className="flex-row items-center justify-between">
      <Link href="/(tabs)" asChild>
        <Pressable className="flex-row items-center gap-3" accessibilityRole="link" accessibilityLabel="LegalEYEZ Home">
          <View className="h-11 w-11 items-center justify-center rounded-xl bg-navy shadow-card">
            <MaterialCommunityIcons name="scale-balance" size={22} color="#FFFFFF" />
          </View>
          <Text
            className="text-2xl font-semibold text-navy"
            style={
              Platform.OS === 'web'
                ? { fontFamily: 'Georgia, ui-serif, serif' }
                : undefined
            }
          >
            LegalEYEZ
          </Text>
        </Pressable>
      </Link>

      <View className="flex-row items-center gap-2">
        {withToggle ? <LanguageToggle /> : null}
        <Pressable
          onPress={() => setMenuOpen(true)}
          className="h-10 w-10 items-center justify-center rounded-xl border border-border bg-card"
          accessibilityRole="button"
          accessibilityLabel="Open navigation menu"
        >
          <MaterialCommunityIcons name="menu" size={20} color="#0F2942" />
        </Pressable>
      </View>

      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <Pressable className="flex-1 items-end justify-start bg-black/30 p-4 pt-16" onPress={() => setMenuOpen(false)}>
          <View className="w-56 rounded-2xl border border-border bg-white p-2 shadow-soft">
            {[
              { href: '/(tabs)', label: 'Home', icon: 'home-outline' as const },
              { href: '/(tabs)/service1', label: 'Help (Emergency Triage)', icon: 'lightning-bolt-outline' as const },
              { href: '/(tabs)/service2', label: 'Verify Document', icon: 'shield-check-outline' as const },
              { href: '/(tabs)/profile', label: 'Privacy & Vault', icon: 'lock-outline' as const },
            ].map((item) => (
              <Link key={item.href} href={item.href as any} asChild>
                <Pressable
                  onPress={() => setMenuOpen(false)}
                  className="flex-row items-center gap-2.5 rounded-xl px-3 py-2.5"
                >
                  <MaterialCommunityIcons name={item.icon} size={18} color="#0F2942" />
                  <Text className="text-sm font-medium text-navy">{item.label}</Text>
                </Pressable>
              </Link>
            ))}

            <View className="my-1.5 h-px bg-border" />
            {signedIn ? (
              <Pressable
                onPress={() => void handleLogOut()}
                className="flex-row items-center gap-2.5 rounded-xl px-3 py-2.5"
                accessibilityRole="button"
              >
                <MaterialCommunityIcons name="logout" size={18} color="#B91C1C" />
                <Text className="text-sm font-semibold text-unsafe">Log Out</Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={handleGoLogin}
                className="flex-row items-center gap-2.5 rounded-xl px-3 py-2.5"
                accessibilityRole="button"
              >
                <MaterialCommunityIcons name="login" size={18} color="#0E7490" />
                <Text className="text-sm font-semibold text-teal">Sign In / Register</Text>
              </Pressable>
            )}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

import { Tabs, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

const NAVY = '#0F2942';
const MUTED = '#64748B';

const TABS: { name: string; icon: 'home' | 'lightning-bolt' | 'shield-check' | 'lock'; labelKey: string }[] = [
  { name: 'index', icon: 'home', labelKey: 'tabs.home' },
  { name: 'service1', icon: 'lightning-bolt', labelKey: 'tabs.service1' },
  { name: 'service2', icon: 'shield-check', labelKey: 'tabs.service2' },
  { name: 'profile', icon: 'lock', labelKey: 'tabs.profile' },
];

export default function WebTabsLayout() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={({ state }) => (
        <View className="w-full items-center bg-[#F5F6F8] pb-3">
          <View
            className="w-full max-w-[480px] flex-row items-center justify-around rounded-b-[24px] border-t border-border bg-white px-2 py-2"
            style={{ boxShadow: '0 -2px 12px rgba(15,41,66,0.06)' } as any}
          >
            {state.routes.map((route, index) => {
              const tab = TABS.find((item) => item.name === route.name);
              if (!tab) return null;
              const focused = state.index === index;

              return (
                <Pressable
                  key={route.key}
                  onPress={() => router.navigate(`/(tabs)/${route.name === 'index' ? '' : route.name}` as any)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: focused }}
                  className={`flex-1 items-center justify-center rounded-2xl py-2 ${
                    focused ? 'bg-navy' : 'bg-transparent'
                  }`}
                >
                  <MaterialCommunityIcons
                    name={tab.icon}
                    size={20}
                    color={focused ? '#FFFFFF' : MUTED}
                  />
                  <Text
                    className={`mt-0.5 text-[11px] font-semibold ${
                      focused ? 'text-white' : 'text-slate'
                    }`}
                  >
                    {t(tab.labelKey)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    >
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} />
      ))}
    </Tabs>
  );
}

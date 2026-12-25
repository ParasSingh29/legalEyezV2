import { NativeTabs } from 'expo-router/native-tabs';
import { useTranslation } from 'react-i18next';

import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';

const NAVY = '#0F2942';
const MUTED = '#64748B';

const TABS: { name: string; icon: string; labelKey: string }[] = [
  { name: 'index', icon: 'home', labelKey: 'tabs.home' },
  { name: 'service1', icon: 'lightning-bolt', labelKey: 'tabs.service1' },
  { name: 'service2', icon: 'shield-check', labelKey: 'tabs.service2' },
  { name: 'profile', icon: 'lock', labelKey: 'tabs.profile' },
];

export default function TabsLayout() {
  const { t } = useTranslation();

  return (
    <NativeTabs
      backgroundColor="#FFFFFF"
      indicatorColor={NAVY}
      tintColor="#FFFFFF"
      iconColor={{ default: MUTED, selected: '#FFFFFF' }}
      labelStyle={{ default: { color: MUTED }, selected: { color: '#FFFFFF' } }}
    >
      {TABS.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Icon
            src={{
              default: (
                <NativeTabs.Trigger.VectorIcon
                  family={MaterialCommunityIcons}
                  name={tab.icon as unknown as 'home'}
                />
              ),
              selected: (
                <NativeTabs.Trigger.VectorIcon
                  family={MaterialCommunityIcons}
                  name={tab.icon as unknown as 'home'}
                />
              ),
            }}
          />
          <NativeTabs.Trigger.Label>{t(tab.labelKey)}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}

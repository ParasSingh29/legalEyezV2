import { ReactNode } from 'react';
import { Text, View } from 'react-native';

/**
 * Elevated white surface card: 1px #E2E8F0 border, 16px radius, soft shadow.
 * Used across Home / Service 1 / Service 2 / Profile (M8 editorial restyle).
 */
export function SectionCard({
  title,
  subtitle,
  tone = 'light',
  className,
  children,
}: {
  title?: string;
  subtitle?: string;
  /** 'light' = white card; 'navy' = dark navy card (Privacy & Statutes). */
  tone?: 'light' | 'navy';
  className?: string;
  children?: ReactNode;
}) {
  const cardCls =
    tone === 'navy'
      ? 'rounded-xl2 border border-navyDeep bg-navy p-5 shadow-card'
      : 'rounded-xl2 border border-border bg-card p-5 shadow-card';
  const titleCls = tone === 'navy' ? 'text-xl font-semibold text-white' : 'text-lg font-semibold text-navy';
  const subCls = tone === 'navy' ? 'text-sm text-white/70' : 'text-sm text-inkSoft';
  return (
    <View className={cardCls + (className ? ` ${className}` : '')}>
      {title ? <Text className={titleCls}>{title}</Text> : null}
      {subtitle ? <Text className={`mt-1 ${subCls}`}>{subtitle}</Text> : null}
      {children ? <View className="mt-3 gap-3">{children}</View> : null}
    </View>
  );
}

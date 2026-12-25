import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

/**
 * Labeled input field. Use `secure` for passwords — a built-in
 * show/hide toggle appears inside the field (auth spec, page-controls.md).
 */
export function Field({
  label,
  value,
  onChangeText,
  secure,
  placeholder,
  keyboardType,
  textContentType,
  autoCapitalize = 'none',
  autoCorrect = false,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  secure?: boolean;
  placeholder?: string;
  keyboardType?: 'default' | 'email-address' | 'phone-pad';
  textContentType?:
    | 'username'
    | 'password'
    | 'oneTimeCode'
    | 'telephoneNumber'
    | 'emailAddress';
  autoCapitalize?: 'none' | 'sentences' | 'characters';
  autoCorrect?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const isSecure = Boolean(secure);

  return (
    <View className="gap-1">
      <Text className="text-sm font-medium text-inkSoft">{label}</Text>
      <View className="flex-row items-center rounded-card border border-border bg-card">
        <TextInput
          className="min-h-[48px] flex-1 px-4 text-base text-ink"
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={isSecure && !visible}
          placeholder={placeholder}
          placeholderTextColor="#475569"
          keyboardType={keyboardType}
          textContentType={textContentType}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
        />
        {isSecure && (
          <Pressable
            onPress={() => setVisible((v) => !v)}
            className="min-h-[48px] min-w-[48px] items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Hide password' : 'Show password'}
          >
            <Text className="text-xs font-semibold text-teal">
              {visible ? 'HIDE' : 'SHOW'}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

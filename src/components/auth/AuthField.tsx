import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type KeyboardTypeOptions, type ReturnKeyTypeOptions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { radius, useTheme } from '../../theme';

interface AuthFieldProps {
  /** Leading Ionicons name (person / mail / lock — reference design). */
  icon: keyof typeof Ionicons.glyphMap;
  /** Screen-reader name — placeholders vanish while typing, labels must not. */
  accessibilityLabel: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  testID?: string;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  autoComplete?: 'off' | 'email' | 'password' | 'new-password' | 'name' | 'username';
  /** Password mode: masks input + shows the eye visibility toggle. */
  secureTextEntry?: boolean;
  editable?: boolean;
  onSubmitEditing?: () => void;
  returnKeyType?: ReturnKeyTypeOptions;
}

/**
 * Icon-leading rounded field (reference design). Theme-aware surface with a
 * visible focus ring (WCAG focus visibility) and an eye toggle for passwords.
 */
export function AuthField({
  icon,
  accessibilityLabel,
  value,
  onChangeText,
  placeholder,
  testID,
  keyboardType,
  autoCapitalize = 'none',
  autoComplete,
  secureTextEntry = false,
  editable = true,
  onSubmitEditing,
  returnKeyType,
}: AuthFieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);

  return (
    <View
      style={[
        styles.row,
        {
          backgroundColor: colors.inputBg,
          borderColor: focused ? colors.accent : colors.glassBorder,
          borderWidth: focused ? 1.5 : 1,
        },
      ]}
    >
      <Ionicons
        name={icon}
        size={18}
        color={focused ? colors.accent : colors.textMuted}
        style={styles.icon}
      />
      <TextInput
        testID={testID}
        style={[styles.input, { color: colors.textPrimary }]}
        accessibilityLabel={accessibilityLabel}
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        autoComplete={autoComplete}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        secureTextEntry={secureTextEntry && !revealed}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onSubmitEditing={onSubmitEditing}
        returnKeyType={returnKeyType}
      />
      {secureTextEntry ? (
        <Pressable
          testID={testID ? `${testID}-toggle` : undefined}
          onPress={() => setRevealed((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
          accessibilityState={{ selected: revealed }}
          hitSlop={8}
          style={styles.eyeButton}
        >
          <Ionicons name={revealed ? 'eye-off' : 'eye'} size={19} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 54,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: { marginRight: 10 },
  input: { flex: 1, fontSize: 15, minHeight: 52 },
  eyeButton: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -6 },
});

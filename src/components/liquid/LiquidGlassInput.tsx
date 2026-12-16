import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../../theme';

interface LiquidGlassInputProps extends Omit<TextInputProps, 'style' | 'value' | 'onChangeText'> {
  value: string;
  onChangeText: (value: string) => void;
  label?: string;
  helperText?: string;
  error?: string;
  leadingIcon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
}

/** Theme-aware glass field shared by report and account forms. */
export function LiquidGlassInput({
  value,
  onChangeText,
  label,
  helperText,
  error,
  leadingIcon,
  style,
  inputStyle,
  accessibilityLabel,
  multiline = false,
  placeholderTextColor,
  textAlignVertical,
  ...inputProps
}: LiquidGlassInputProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={style}>
      {label ? <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text> : null}
      <View
        style={[
          styles.field,
          multiline && styles.multilineField,
          {
            backgroundColor: colors.inputBg,
            borderColor: focused ? colors.accent : colors.glassBorder,
          },
          focused && styles.focused,
        ]}
      >
        {leadingIcon ? (
          <Ionicons
            name={leadingIcon}
            size={18}
            color={focused ? colors.accent : colors.textMuted}
            style={styles.icon}
          />
        ) : null}
        <TextInput
          {...inputProps}
          value={value}
          onChangeText={onChangeText}
          multiline={multiline}
          accessibilityLabel={accessibilityLabel ?? label}
          placeholderTextColor={placeholderTextColor ?? colors.textMuted}
          selectionColor={colors.accent}
          textAlignVertical={textAlignVertical ?? (multiline ? 'top' : 'center')}
          onFocus={(event) => {
            setFocused(true);
            inputProps.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            inputProps.onBlur?.(event);
          }}
          style={[styles.input, multiline && styles.multilineInput, { color: colors.textPrimary }, inputStyle]}
        />
      </View>
      {error || helperText ? (
        <Text style={[styles.helper, { color: error ? colors.danger : colors.textMuted }]}>
          {error ?? helperText}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 7 },
  field: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  multilineField: { alignItems: 'stretch', paddingVertical: 11 },
  focused: { borderWidth: 1.5 },
  icon: { marginRight: 10 },
  input: { flex: 1, minHeight: 50, paddingVertical: 0, fontSize: 15 },
  multilineInput: { minHeight: 116, paddingTop: 2, paddingBottom: 2 },
  helper: { fontSize: 12, lineHeight: 17, marginTop: 7 },
});

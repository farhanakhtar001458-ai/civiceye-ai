import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '../../theme';
import { LiquidGlassSurface } from './LiquidGlassSurface';

interface LiquidGlassToolbarProps {
  title: string;
  subtitle?: string;
  left?: ReactNode;
  right?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Shared glass app bar with balanced leading, title and trailing slots. */
export function LiquidGlassToolbar({
  title,
  subtitle,
  left,
  right,
  style,
  testID,
}: LiquidGlassToolbarProps) {
  const { colors } = useTheme();

  return (
    <LiquidGlassSurface level={3} radius={18} style={[styles.surface, style]} testID={testID}>
      <View style={styles.row}>
        <View style={styles.slot}>{left ?? <View style={styles.placeholder} />}</View>
        <View pointerEvents="none" style={styles.titleWrap}>
          <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: colors.textMuted }]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <View style={[styles.slot, styles.trailing]}>{right ?? <View style={styles.placeholder} />}</View>
      </View>
    </LiquidGlassSurface>
  );
}

const styles = StyleSheet.create({
  surface: { width: '100%', maxWidth: 840, alignSelf: 'center', marginBottom: 16 },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
  slot: { minWidth: 44, minHeight: 44, alignItems: 'flex-start', justifyContent: 'center', zIndex: 1 },
  trailing: { alignItems: 'flex-end' },
  placeholder: { width: 44, height: 44 },
  titleWrap: {
    position: 'absolute',
    left: 58,
    right: 58,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 16, fontWeight: '700', letterSpacing: -0.15 },
  subtitle: { fontSize: 11, marginTop: 2 },
});

import React from 'react';
import { ScrollView, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { spacing } from '../../theme';

/**
 * Scroll container for app screens. The tab navigator reserves its own measured
 * height, so content only needs a small, device-aware end gutter—not a second
 * full tab-bar-height spacer that leaves a large blank tail.
 */
export function ScreenScrollView({ contentContainerStyle, ...props }: ScrollViewProps) {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(spacing.xl, Math.min(48, insets.bottom + spacing.md));

  return (
    <ScrollView
      {...props}
      contentContainerStyle={[contentContainerStyle, { paddingBottom: bottomPadding }]}
    />
  );
}

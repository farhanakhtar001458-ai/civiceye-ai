import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { spacing, useTheme } from '../../theme';
import { AnimatedButton } from '../animated/AnimatedButton';
import { GlassModal } from '../animated/GlassModal';

interface TermsNoticeModalProps {
  visible: boolean;
  onClose: () => void;
}

const BULLETS: string[] = [
  'Your reports — description, category and location — are public by design in the community feed.',
  'Photos are stored in a private bucket; viewers only get short-lived signed links.',
  'Your name and email stay on your profile. We never sell your data.',
  'Report images and text are processed by AI (Google Gemini) to categorise issues.',
  'A full Terms & Privacy Policy page is coming soon.',
];

/**
 * Honest interim notice behind the signup checkbox (user-approved choice):
 * states what the app actually does today — no invented legal text.
 */
export function TermsNoticeModal({ visible, onClose }: TermsNoticeModalProps) {
  const { colors } = useTheme();

  return (
    <GlassModal visible={visible} onClose={onClose} placement="center" testID="terms-modal">
      <View style={styles.body}>
        <View style={[styles.iconWrap, { backgroundColor: `${colors.accent}1A` }]}>
          <Ionicons name="shield-checkmark" size={26} color={colors.accent} />
        </View>
        <Text style={[styles.title, { color: colors.textPrimary }]}>Terms & Privacy — in short</Text>
        <View style={styles.list}>
          {BULLETS.map((bullet) => (
            <View key={bullet} style={styles.bulletRow}>
              <View style={[styles.dot, { backgroundColor: colors.accent }]} />
              <Text style={[styles.bullet, { color: colors.textSecondary }]}>{bullet}</Text>
            </View>
          ))}
        </View>
        <AnimatedButton testID="terms-accept" label="Got it" variant="primary" onPress={onClose} style={styles.close} />
      </View>
    </GlassModal>
  );
}

const styles = StyleSheet.create({
  body: { width: 320, maxWidth: '100%', padding: spacing.lg },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 8, // concentric: modal 24 − body padding 16 = 8
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: { fontSize: 18, fontWeight: '800', letterSpacing: -0.3, marginBottom: 12 },
  list: { gap: 10, marginBottom: 18 },
  bulletRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 7 },
  bullet: { flex: 1, fontSize: 13.5, lineHeight: 19.5 },
  close: { width: '100%' },
});

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import Animated, { FadeIn, FadeInDown, FadeOut } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';

import { motion, radius, spacing, useTheme } from '../../src/theme';
import {
  AnimatedButton,
  ErrorRetryAnimation,
  GlassCard,
  ScanAnimation,
  Screen,
  ScreenHeading,
  ScreenScrollView,
  SuccessAnimation,
  UploadProgress,
} from '../../src/components';
import { useMotionEnabled } from '../../src/hooks/useMotion';
import { useAuth } from '../../src/stores/useAuth';
import { submitReport, type SubmitReportResult } from '../../src/api/reports';

type Phase = 'compose' | 'uploading' | 'success' | 'error';

const MAX_DESCRIPTION = 1000;

export default function ReportIssue() {
  const { colors } = useTheme();
  const motionEnabled = useMotionEnabled();
  const { session } = useAuth();

  const [phase, setPhase] = useState<Phase>('compose');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [progress, setProgress] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [location, setLocation] = useState<{ lat: number; lon: number } | null>(null);
  const [locationLabel, setLocationLabel] = useState<string>('Location not attached');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitReportResult | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const pickImage = useCallback(
    async (source: 'camera' | 'library') => {
      setError(null);
      try {
        const options: ImagePicker.ImagePickerOptions = {
          mediaTypes: ['images'],
          quality: 0.7, // client-side compression before upload
          allowsEditing: true,
          aspect: [4, 3],
        };
        let res: ImagePicker.ImagePickerResult;
        if (source === 'camera') {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) {
            setError('Camera permission is required to photograph an issue.');
            return;
          }
          res = await ImagePicker.launchCameraAsync(options);
        } else {
          const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (!perm.granted) {
            setError('Photo library permission is required to pick an image.');
            return;
          }
          res = await ImagePicker.launchImageLibraryAsync(options);
        }
        if (res.canceled || !res.assets?.[0]) return;
        setImageUri(res.assets[0].uri);
        // Scanning sweep over the fresh preview — stops after the effect window.
        setScanning(true);
        setTimeout(() => setScanning(false), 2400);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not open the image source.');
      }
    },
    [],
  );

  // Home → Gallery deep link: open the photo library straight away.
  const params = useLocalSearchParams<{ source?: string }>();
  useEffect(() => {
    if (params.source === 'gallery') {
      void pickImage('library');
      router.setParams({ source: '' });
    }
  }, [params.source, pickImage]);

  const attachLocation = useCallback(async () => {
    setError(null);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        setError('Location permission denied. You can still submit without a location.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLocation({ lat: pos.coords.latitude, lon: pos.coords.longitude });
      setLocationLabel('Approximate location attached');
    } catch {
      setError('Could not determine your location. Try again or submit without it.');
    }
  }, []);

  const reset = () => {
    abortRef.current?.abort();
    setPhase('compose');
    setImageUri(null);
    setDescription('');
    setProgress(0);
    setScanning(false);
    setLocation(null);
    setLocationLabel('Location not attached');
    setError(null);
    setResult(null);
    setSubmitting(false);
  };

  const submit = useCallback(async () => {
    if (submitting || phase === 'uploading') return; // double-submit guard
    setError(null);

    if (!imageUri) {
      setError('Add a photograph of the issue first.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Describe the issue in at least 10 characters.');
      return;
    }
    if (!session?.access_token) {
      setError('Your session expired. Sign in again to submit.');
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setSubmitting(true);
    setPhase('uploading');
    setProgress(0);

    try {
      const res = await submitReport({
        imageUri,
        description: description.trim().slice(0, MAX_DESCRIPTION),
        latitude: location?.lat,
        longitude: location?.lon,
        token: session.access_token,
        onProgress: setProgress,
        signal: controller.signal,
      });
      setResult(res);
      setProgress(1);
      setPhase('success');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Submission failed. Retry safely.';
      if (msg === 'Upload cancelled.') {
        setPhase('compose');
      } else {
        setError(msg);
        setPhase('error');
      }
    } finally {
      setSubmitting(false);
      abortRef.current = null;
    }
  }, [submitting, phase, imageUri, description, session, location]);

  const retry = () => {
    setPhase('compose');
    setError(null);
    // Keep the image + description so retry never re-collects input.
    setTimeout(() => void submit(), 50);
  };

  const currentStep = phase === 'uploading' ? 2 : !imageUri ? 0 : description.trim().length >= 10 ? 2 : 1;

  return (
    <Screen padded={false}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <ScreenScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        >
          <Animated.View entering={motionEnabled ? FadeInDown.duration(320) : undefined}>
            <ScreenHeading
              eyebrow="COMMUNITY REPORT"
              title="Report an issue"
              description="A clear photo and a few details help your city take action."
            />
          </Animated.View>

          {/* SUCCESS */}
          {phase === 'success' && result ? (
            <Animated.View entering={FadeIn.duration(motion.standard)} exiting={FadeOut} style={styles.stateWrap}>
              <GlassCard style={styles.stateCard} enterDelay={-1}>
                <SuccessAnimation
                  message={
                    result.duplicate_merged
                      ? 'Duplicate merged into existing issue'
                      : result.updated_existing
                        ? 'Existing issue updated'
                        : 'Report submitted'
                  }
                  onFinish={() => undefined}
                />
                <View style={[styles.reportIdBox, { backgroundColor: colors.accentSoft }]}>
                  <Text style={[styles.reportIdLabel, { color: colors.textMuted }]}>REPORT ID</Text>
                  <Text style={[styles.reportId, { color: colors.accent }]} testID="report-id">
                    {result.id}
                  </Text>
                </View>
                {result.message ? (
                  <Text style={[styles.aiHint, { color: colors.textSecondary }]} testID="report-outcome">
                    {result.message}
                  </Text>
                ) : result.ai_analysis ? (
                  <Text style={[styles.aiHint, { color: colors.textSecondary }]}>
                    AI classified this as “{result.ai_analysis.category}” (
                    {Math.round(result.ai_analysis.confidence * 100)}% confidence).
                    {result.auto_approved ? ' AI auto-approved (high priority).' : ''}
                  </Text>
                ) : (
                  <Text style={[styles.aiHint, { color: colors.textSecondary }]}>
                    Your report is queued for AI analysis.
                  </Text>
                )}
                <View style={styles.stateActions}>
                  <AnimatedButton
                    testID="report-view-details"
                    label="View Details"
                    onPress={() => router.push(`/report/${result.id}`)}
                    style={styles.flexBtn}
                  />
                  <AnimatedButton
                    testID="report-new"
                    label="New Report"
                    variant="secondary"
                    onPress={reset}
                    style={styles.flexBtn}
                  />
                </View>
              </GlassCard>
            </Animated.View>
          ) : phase === 'error' ? (
            /* ERROR + RETRY */
            <Animated.View entering={FadeIn.duration(motion.standard)} style={styles.stateWrap}>
              <GlassCard style={styles.stateCard} enterDelay={-1}>
                <ErrorRetryAnimation
                  message={error ?? 'Submission failed.'}
                  retryLabel="Retry Upload"
                  onRetry={retry}
                  testID="report-retry"
                />
                <AnimatedButton
                  testID="report-edit"
                  label="Back to editing"
                  variant="ghost"
                  onPress={() => {
                    setPhase('compose');
                    setError(null);
                  }}
                  textStyle={{ color: colors.textSecondary, fontSize: 14 }}
                />
              </GlassCard>
            </Animated.View>
          ) : (
            <>
              <View
                style={[styles.stepper, { backgroundColor: 'rgba(255,255,255,0.72)', borderColor: colors.border }]}
                accessibilityRole="progressbar"
                accessibilityLabel={`Report step ${currentStep + 1} of 3`}
                accessibilityValue={{ min: 1, max: 3, now: currentStep + 1 }}
              >
                {(['Photo', 'Details', 'Submit'] as const).map((label, index) => (
                  <React.Fragment key={label}>
                    {index > 0 ? (
                      <View style={[styles.stepLine, { backgroundColor: currentStep >= index ? colors.accent : colors.border }]} />
                    ) : null}
                    <View style={styles.stepItem}>
                      <View
                        style={[
                          styles.stepNumber,
                          {
                            backgroundColor: currentStep >= index ? colors.accent : colors.surface,
                            borderColor: currentStep >= index ? colors.accent : colors.border,
                          },
                        ]}
                      >
                        <Text style={[styles.stepNumberText, { color: currentStep >= index ? '#FFF' : colors.textMuted }]}>
                          {currentStep > index ? '✓' : index + 1}
                        </Text>
                      </View>
                      <Text style={[styles.stepLabel, { color: currentStep === index ? colors.textPrimary : colors.textMuted }]}>
                        {label}
                      </Text>
                    </View>
                  </React.Fragment>
                ))}
              </View>

              {/* PHOTO EVIDENCE */}
              <GlassCard enterDelay={motionEnabled ? 100 : -1} style={styles.card}>
                <View style={styles.cardHeading}>
                  <View style={styles.cardHeadingCopy}>
                    <Text style={[styles.cardEyebrow, { color: colors.accent }]}>01 · PHOTO EVIDENCE</Text>
                    <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>
                      {imageUri ? 'Photo attached' : 'Add a clear photo'}
                    </Text>
                  </View>
                  <View style={[styles.cardIcon, { backgroundColor: colors.accentSoft }]}>
                    <Ionicons name={imageUri ? 'checkmark' : 'camera-outline'} size={18} color={colors.accent} />
                  </View>
                </View>
                {!imageUri ? (
                  <View style={styles.sourceRow}>
                    <AnimatedButton
                      testID="report-camera"
                      label="Camera"
                      onPress={() => void pickImage('camera')}
                      icon={<Ionicons name="camera" size={18} color="#FFF" />}
                      style={styles.sourceBtn}
                    />
                    <AnimatedButton
                      testID="report-gallery"
                      label="Gallery"
                      variant="secondary"
                      onPress={() => void pickImage('library')}
                      icon={<Ionicons name="images" size={18} color={colors.textPrimary} />}
                      style={styles.sourceBtn}
                    />
                  </View>
                ) : (
                  <View>
                    <View style={styles.preview}>
                      <Image source={{ uri: imageUri }} style={styles.previewImage} resizeMode="cover" />
                      <ScanAnimation active={scanning} />
                      {scanning && motionEnabled ? (
                        <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.scanBadge}>
                          <Text style={[styles.scanText, { color: colors.secondary }]}>Previewing…</Text>
                        </Animated.View>
                      ) : null}
                    </View>
                    <AnimatedButton
                      testID="report-change-image"
                      label="Choose a different photo"
                      variant="ghost"
                      onPress={() => setImageUri(null)}
                      style={styles.changeImage}
                      textStyle={{ color: colors.accent, fontSize: 14 }}
                    />
                  </View>
                )}
              </GlassCard>

              {/* APPROXIMATE LOCATION */}
              <GlassCard enterDelay={motionEnabled ? 180 : -1} style={styles.card}>
                <View style={styles.cardHeading}>
                  <View style={styles.cardHeadingCopy}>
                    <Text style={[styles.cardEyebrow, { color: colors.accent }]}>02 · LOCATION</Text>
                    <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>Help neighbours find it</Text>
                  </View>
                  <View style={[styles.cardIcon, { backgroundColor: colors.accentSoft }]}>
                    <Ionicons name="location-outline" size={18} color={colors.accent} />
                  </View>
                </View>
                <View style={styles.locRow}>
                  <Ionicons
                    name={location ? 'location' : 'location-outline'}
                    size={20}
                    color={location ? colors.success : colors.textMuted}
                  />
                  <Text style={[styles.locLabel, { color: colors.textSecondary }]}>{locationLabel}</Text>
                  <AnimatedButton
                    testID="report-location"
                    label={location ? 'Update' : 'Attach'}
                    variant="secondary"
                    onPress={() => void attachLocation()}
                    style={styles.locBtn}
                    textStyle={{ fontSize: 13 }}
                  />
                </View>
                <Text style={[styles.privacyNote, { color: colors.textMuted }]}>
                  Only an approximate public location is stored — never your exact position.
                </Text>
              </GlassCard>

              {/* DESCRIPTION */}
              <GlassCard enterDelay={motionEnabled ? 260 : -1} style={styles.card}>
                <View style={styles.cardHeading}>
                  <View style={styles.cardHeadingCopy}>
                    <Text style={[styles.cardEyebrow, { color: colors.accent }]}>03 · DETAILS</Text>
                    <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>What’s happening?</Text>
                  </View>
                  <View style={[styles.cardIcon, { backgroundColor: colors.accentSoft }]}>
                    <Ionicons name="chatbubble-ellipses-outline" size={17} color={colors.accent} />
                  </View>
                </View>
                <Text style={[styles.label, { color: colors.textMuted }]}>DESCRIPTION</Text>
                <TextInput
                  testID="report-description"
                  style={[
                    styles.textarea,
                    { backgroundColor: colors.inputBg, color: colors.textPrimary, borderColor: colors.border },
                  ]}
                  placeholder="e.g. Large pothole near the bus stop, deep enough to be dangerous for two-wheelers."
                  placeholderTextColor={colors.textMuted}
                  multiline
                  maxLength={MAX_DESCRIPTION}
                  value={description}
                  onChangeText={setDescription}
                  editable={phase !== 'uploading'}
                />
                <Text style={[styles.counter, { color: colors.textMuted }]}>
                  {description.length}/{MAX_DESCRIPTION}
                </Text>
              </GlassCard>

              {error && phase === 'compose' ? (
                <Animated.View entering={FadeInDown.duration(200)} style={styles.inlineError} accessibilityRole="alert">
                  <Ionicons name="alert-circle" size={16} color={colors.danger} />
                  <Text style={[styles.inlineErrorText, { color: colors.danger }]}>{error}</Text>
                </Animated.View>
              ) : null}

              {/* UPLOAD PROGRESS */}
              {phase === 'uploading' ? (
                <Animated.View entering={FadeInDown.duration(240)} style={styles.card}>
                  <UploadProgress progress={progress} label="Uploading securely…" testID="report-progress" />
                  <AnimatedButton
                    testID="report-cancel"
                    label="Cancel upload"
                    variant="ghost"
                    onPress={() => abortRef.current?.abort()}
                    style={styles.cancelBtn}
                    textStyle={{ color: colors.textMuted, fontSize: 13 }}
                  />
                </Animated.View>
              ) : (
                <AnimatedButton
                  testID="report-submit"
                  label="Submit Report"
                  loadingLabel="Submitting…"
                  status="idle"
                  onPress={submit}
                  style={styles.submit}
                  icon={<Ionicons name="cloud-upload" size={18} color="#FFF" />}
                />
              )}
            </>
          )}
        </ScreenScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.card,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginBottom: spacing.md,
  },
  stepItem: { alignItems: 'center', gap: 5, minWidth: 56 },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: { fontSize: 12, fontWeight: '800' },
  stepLabel: { fontSize: 11, fontWeight: '700' },
  stepLine: { flex: 1, height: 2, marginHorizontal: 6, marginBottom: 17, borderRadius: 2 },
  card: { marginBottom: spacing.md },
  cardHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14 },
  cardHeadingCopy: { flex: 1, minWidth: 0 },
  cardEyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1.05 },
  cardTitle: { fontSize: 16, fontWeight: '800', letterSpacing: -0.25, marginTop: 4 },
  cardIcon: { width: 36, height: 36, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  sourceRow: { flexDirection: 'row', gap: spacing.md },
  sourceBtn: { flex: 1 },
  preview: {
    borderRadius: 8, // concentric: card 24 − padding 16 = 8
    overflow: 'hidden',
    aspectRatio: 4 / 3,
    backgroundColor: '#000',
  },
  previewImage: { width: '100%', height: '100%' },
  scanBadge: {
    position: 'absolute',
    top: 12,
    alignSelf: 'center',
    backgroundColor: 'rgba(2,6,23,0.7)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  scanText: { fontSize: 12, fontWeight: '700' },
  changeImage: { marginTop: 8, minHeight: 40 },
  locRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  locLabel: { flex: 1, fontSize: 14, fontWeight: '500' },
  locBtn: { minHeight: 40, paddingHorizontal: 14 },
  privacyNote: { fontSize: 12, marginTop: 10, lineHeight: 17 },
  label: { fontSize: 10, fontWeight: '800', letterSpacing: 1, marginBottom: 7 },
  textarea: {
    minHeight: 126,
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    fontSize: 15,
    lineHeight: 22,
    textAlignVertical: 'top',
  },
  counter: { fontSize: 11, alignSelf: 'flex-end', marginTop: 7, fontWeight: '600' },
  inlineError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: spacing.md,
    padding: 12,
    backgroundColor: 'rgba(217,54,79,0.07)',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(217,54,79,0.2)',
  },
  inlineErrorText: { fontSize: 13, flex: 1 },
  submit: { marginTop: spacing.xs },
  cancelBtn: { marginTop: 10, minHeight: 40 },
  stateWrap: { marginTop: spacing.md },
  stateCard: { alignItems: 'center' },
  reportIdBox: { marginTop: 18, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  reportIdLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  reportId: { fontSize: 17, fontWeight: '800', marginTop: 4, fontVariant: ['tabular-nums'] },
  aiHint: { fontSize: 13, textAlign: 'center', marginTop: 14, lineHeight: 19 },
  stateActions: { flexDirection: 'row', gap: 12, marginTop: 20, width: '100%' },
  flexBtn: { flex: 1 },
});

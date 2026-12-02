import React, { useEffect } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { COLORS, RADII, SPACING } from '../theme/tokens';
import { formatDuration } from '../utils/dateUtils';

interface RestTimerBarProps {
  remainingSeconds: number;
  totalSeconds: number;
  isRunning: boolean;
  onAdjust: (delta: number) => void;
  onSkip: () => void;
}

export function RestTimerBar({
  remainingSeconds,
  totalSeconds,
  isRunning,
  onAdjust,
  onSkip,
}: RestTimerBarProps) {
  useEffect(() => {
    if (isRunning && remainingSeconds === 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    }
  }, [isRunning, remainingSeconds]);

  if (!isRunning && remainingSeconds <= 0) return null;

  const progress = totalSeconds > 0 ? Math.max(0, Math.min(1, remainingSeconds / totalSeconds)) : 0;

  return (
    <View style={styles.container}>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
      </View>

      <View style={styles.row}>
        <View style={styles.left}>
          <Ionicons name="timer-outline" size={20} color={COLORS.accent} />
          <View style={styles.textWrap}>
            <Text style={styles.label}>REST TIMER</Text>
            <Text style={styles.time}>{formatDuration(remainingSeconds)}</Text>
          </View>
        </View>

        <View style={styles.controls}>
          <TouchableOpacity
            style={styles.pillBtn}
            onPress={() => onAdjust(-15)}
            activeOpacity={0.75}
          >
            <Text style={styles.pillBtnText}>-15s</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.pillBtn}
            onPress={() => onAdjust(15)}
            activeOpacity={0.75}
          >
            <Text style={styles.pillBtnText}>+15s</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.pillBtn, styles.skipBtn]}
            onPress={onSkip}
            activeOpacity={0.75}
          >
            <Text style={styles.skipBtnText}>Skip</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.lg,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    overflow: 'hidden',
    marginBottom: SPACING.md,
  },
  progressTrack: {
    height: 4,
    backgroundColor: COLORS.border,
    width: '100%',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.accent,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  textWrap: {
    marginLeft: SPACING.xs,
  },
  label: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
    letterSpacing: 0.8,
  },
  time: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.accent,
    fontVariant: ['tabular-nums'],
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  pillBtn: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  pillBtnText: {
    color: COLORS.textPrimary,
    fontSize: 12,
    fontWeight: '700',
  },
  skipBtn: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  skipBtnText: {
    color: COLORS.textInverse,
    fontSize: 12,
    fontWeight: '800',
  },
});

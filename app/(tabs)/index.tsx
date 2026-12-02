import React, { useMemo } from 'react';
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { BrandMark } from '../../src/components/BrandMark';
import { DEFAULT_WEEKLY_SPLIT } from '../../src/data/seedExercises';
import { maybeShowPostWorkoutInterstitial } from '../../src/services/ads';
import { useGymStore } from '../../src/store/useGymStore';
import { COLORS, RADII, SPACING } from '../../src/theme/tokens';
import { getDayName, getDayOfWeek } from '../../src/utils/dateUtils';
import { buildWidgetSnapshot } from '../../src/widget/widgetBridge';

export default function TodayDashboardScreen() {
  const router = useRouter();
  const {
    today,
    profile,
    weeklySchedule,
    analytics,
    workoutLogs,
    activeSession,
    dailyCheckedExerciseIds,
    startTodayWorkout,
    toggleTodayExerciseCheck,
    completeCheckedTodayWorkout,
    freezeDayWithCheat,
  } = useGymStore();

  const todayDow = getDayOfWeek(today);
  const todaySchedule = useMemo(
    () => weeklySchedule.find((d) => d.dayOfWeek === todayDow) ?? null,
    [weeklySchedule, todayDow]
  );

  const recommendedTodayIds = useMemo(() => {
    const rec = DEFAULT_WEEKLY_SPLIT.find((d) => d.dayOfWeek === todayDow);
    return new Set((rec?.exercises ?? []).map((e) => e.exerciseId));
  }, [todayDow]);

  const checkedTodayCount = useMemo(() => {
    const ids = new Set(dailyCheckedExerciseIds);
    return (todaySchedule?.exercises ?? []).filter((ex) => ids.has(ex.exerciseId)).length;
  }, [todaySchedule, dailyCheckedExerciseIds]);

  const handleToggleExercise = (exerciseId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    toggleTodayExerciseCheck(exerciseId);
  };

  const handleCompleteTickedWorkout = async () => {
    const res = await completeCheckedTodayWorkout();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    maybeShowPostWorkoutInterstitial({
      hasPR: res.newPRs.length > 0,
      totalWorkoutsCompleted: analytics.totalWorkoutsCompleted + 1,
    });
  };

  const todayCompletedLog = useMemo(
    () => workoutLogs.find((w) => w.date === today && w.status === 'completed'),
    [workoutLogs, today]
  );

  const widgetPreview = useMemo(
    () => buildWidgetSnapshot(today, weeklySchedule, analytics, dailyCheckedExerciseIds),
    [today, weeklySchedule, analytics, dailyCheckedExerciseIds]
  );

  const handleStartOrResume = () => {
    if (!activeSession) {
      startTodayWorkout(todaySchedule ?? undefined);
    }
    router.push('/workout');
  };

  const handleCheatFreeze = () => {
    if (Platform.OS === 'web') {
      if (
        window.confirm(
          `Spend 1 Cheat Day to protect your ${analytics.overallStreakDays}-day streak for today (${today})?`
        )
      ) {
        freezeDayWithCheat(today).then((res) => window.alert(res.message));
      }
      return;
    }
    Alert.alert(
      'Use Cheat Day Freeze?',
      `Spend 1 Cheat Day to protect your ${analytics.overallStreakDays}-day streak for today (${today})? You have ${analytics.cheatDays.available} available.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Freeze Streak',
          style: 'default',
          onPress: async () => {
            const res = await freezeDayWithCheat(today);
            Alert.alert(res.ok ? 'Streak Protected' : 'Unable to Freeze', res.message);
          },
        },
      ]
    );
  };

  const statusPill = (() => {
    switch (analytics.todayStatus) {
      case 'completed':
        return { text: 'COMPLETED ✓', bg: COLORS.successMuted, fg: COLORS.success };
      case 'cheat_freeze':
        return { text: 'CHEAT FROZEN ❄️', bg: COLORS.cyanMuted, fg: COLORS.cyan };
      case 'planned_rest':
        return { text: 'REST DAY', bg: COLORS.surfaceElevated, fg: COLORS.textSecondary };
      default:
        return { text: 'SCHEDULED TODAY', bg: COLORS.accentMuted, fg: COLORS.accent };
    }
  })();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Top Brand Bar + Streak Badges */}
        <View style={styles.brandBar}>
          <BrandMark size={30} wordmarkSize={17} />
          <View style={styles.headerBadges}>
            <View style={styles.streakPill}>
              <Ionicons name="flame" size={16} color={COLORS.orange} />
              <Text style={styles.streakPillText}>{analytics.overallStreakDays}d</Text>
            </View>
            <View style={styles.cheatPill}>
              <Ionicons name="shield-checkmark" size={15} color={COLORS.cyan} />
              <Text style={styles.cheatPillText}>{analytics.cheatDays.available}</Text>
            </View>
          </View>
        </View>

        {/* Greeting Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.dateLabel}>
              {getDayName(todayDow).toUpperCase()} • {today}
            </Text>
            <Text style={styles.greeting}>
              Ready, {profile?.displayName ?? 'Athlete'}
            </Text>
          </View>
        </View>

        {/* Hero Today Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={[styles.statusBadge, { backgroundColor: statusPill.bg }]}>
              <Text style={[styles.statusBadgeText, { color: statusPill.fg }]}>
                {statusPill.text}
              </Text>
            </View>
            {todaySchedule && !todaySchedule.isRestDay && (
              <Text style={styles.exerciseCount}>
                {todaySchedule.exercises.length} exercises
              </Text>
            )}
          </View>

          <View style={styles.heroTitleRow}>
            <Text style={[styles.heroTitle, { flex: 1 }]}>
              {todaySchedule?.routineTitle ?? 'Freestyle Session'}
            </Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/workouts')}>
              <Text style={styles.editPlanLink}>Edit Plan</Text>
            </TouchableOpacity>
          </View>

          {todaySchedule?.isRestDay ? (
            <Text style={styles.restDesc}>
              Recommended recovery day. Your {analytics.overallStreakDays}-day overall streak stays intact automatically.
            </Text>
          ) : (
            <View style={styles.previewList}>
              <Text style={styles.tickHint}>
                Tap each exercise to tickmark as you finish ({checkedTodayCount}/
                {todaySchedule?.exercises.length ?? 0} done)
              </Text>
              {(todaySchedule?.exercises ?? []).map((ex) => {
                const isChecked =
                  Boolean(todayCompletedLog) ||
                  dailyCheckedExerciseIds.includes(ex.exerciseId);
                const isRec = recommendedTodayIds.has(ex.exerciseId);
                return (
                  <TouchableOpacity
                    key={ex.id}
                    style={[styles.previewRow, isChecked && styles.previewRowChecked]}
                    onPress={() => !todayCompletedLog && handleToggleExercise(ex.exerciseId)}
                    disabled={Boolean(todayCompletedLog)}
                    activeOpacity={0.8}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isChecked }}
                  >
                    <View
                      style={[
                        styles.tickBox,
                        isChecked && styles.tickBoxChecked,
                      ]}
                    >
                      {isChecked && (
                        <Ionicons name="checkmark" size={14} color={COLORS.textInverse} />
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          styles.previewName,
                          isChecked && styles.previewNameChecked,
                        ]}
                        numberOfLines={1}
                      >
                        {ex.exerciseName}
                      </Text>
                      {isRec && (
                        <Text style={styles.recMiniLabel}>Recommended</Text>
                      )}
                    </View>
                    <Text style={styles.previewTarget}>
                      {ex.targetSets} × {ex.targetReps}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {todayCompletedLog ? (
            <View style={styles.completedStatsRow}>
              <View style={styles.miniStat}>
                <Text style={styles.miniStatVal}>
                  {Math.round(todayCompletedLog.totalVolume)} {profile?.weightUnit ?? 'kg'}
                </Text>
                <Text style={styles.miniStatLabel}>Volume</Text>
              </View>
              <View style={styles.miniStat}>
                <Text style={styles.miniStatVal}>
                  {Math.max(1, Math.round(todayCompletedLog.durationSeconds / 60))}m
                </Text>
                <Text style={styles.miniStatLabel}>Duration</Text>
              </View>
              <TouchableOpacity
                style={styles.secondaryLogBtn}
                onPress={handleStartOrResume}
                activeOpacity={0.85}
              >
                <Text style={styles.secondaryLogBtnText}>+ Log Extra</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={{ gap: SPACING.sm }}>
              {!todaySchedule?.isRestDay && checkedTodayCount > 0 ? (
                <TouchableOpacity
                  style={styles.primaryCta}
                  onPress={handleCompleteTickedWorkout}
                  activeOpacity={0.85}
                >
                  <Ionicons name="checkmark-done-circle" size={20} color={COLORS.textInverse} />
                  <Text style={styles.primaryCtaText}>
                    COMPLETE WORKOUT ({checkedTodayCount}/{todaySchedule?.exercises.length ?? 0})
                  </Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[
                    styles.primaryCta,
                    todaySchedule?.isRestDay && styles.restOverrideBtn,
                  ]}
                  onPress={handleStartOrResume}
                  activeOpacity={0.85}
                >
                  <Ionicons
                    name={activeSession ? 'play' : 'barbell'}
                    size={20}
                    color={todaySchedule?.isRestDay ? COLORS.textPrimary : COLORS.textInverse}
                  />
                  <Text
                    style={[
                      styles.primaryCtaText,
                      todaySchedule?.isRestDay && styles.restOverrideBtnText,
                    ]}
                  >
                    {activeSession
                      ? 'RESUME ACTIVE WORKOUT'
                      : todaySchedule?.isRestDay
                        ? 'LOG BONUS WORKOUT'
                        : "START TODAY'S WORKOUT"}
                  </Text>
                </TouchableOpacity>
              )}

              {!todaySchedule?.isRestDay && checkedTodayCount > 0 && (
                <TouchableOpacity
                  style={styles.loggerLinkBtn}
                  onPress={handleStartOrResume}
                  activeOpacity={0.8}
                >
                  <Text style={styles.loggerLinkText}>Log Weights & Rest Timer →</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>

        {/* Cheat Day & Streak Protection Card */}
        <View style={styles.cheatCard}>
          <View style={styles.cheatHeader}>
            <View style={styles.cheatTitleWrap}>
              <Ionicons name="snow" size={18} color={COLORS.cyan} />
              <Text style={styles.cardTitle}>Cheat Day Shield</Text>
            </View>
            <Text style={styles.cheatMonthCounter}>
              {analytics.cheatDays.available} avail • {analytics.cheatDays.usedThisMonth} used this mo
            </Text>
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.round(analytics.cheatDays.progressToNextFraction * 100)}%` },
              ]}
            />
          </View>
          <Text style={styles.cheatSubtext}>
            {analytics.cheatDays.nextEarnInDays} more workout{' '}
            {analytics.cheatDays.nextEarnInDays === 1 ? 'day' : 'days'} to unlock your next Cheat Day
          </Text>

          {analytics.canFreezeToday && (
            <TouchableOpacity
              style={styles.freezeBtn}
              onPress={handleCheatFreeze}
              activeOpacity={0.85}
            >
              <Ionicons name="shield-half" size={18} color={COLORS.cyan} />
              <Text style={styles.freezeBtnText}>
                Skip Today & Spend 1 Cheat Day to Freeze Streak
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Native Home Screen Widget Live Preview */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Home Widget Preview</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/analytics')}>
            <Text style={styles.sectionLink}>View Streaks →</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.widgetPreview}>
          <View style={styles.widgetTop}>
            <TouchableOpacity onPress={handleStartOrResume} activeOpacity={0.8}>
              <Text style={styles.widgetDay}>
                {widgetPreview.dayName.toUpperCase()} • TODAY
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.widgetPill,
                {
                  backgroundColor: widgetPreview.isCompleted
                    ? COLORS.success
                    : widgetPreview.isCheatFrozen
                      ? COLORS.cyan
                      : widgetPreview.isRestDay
                        ? COLORS.surfaceElevated
                        : COLORS.accent,
                },
              ]}
              onPress={
                !widgetPreview.isCompleted &&
                !widgetPreview.isCheatFrozen &&
                !widgetPreview.isRestDay &&
                checkedTodayCount > 0
                  ? handleCompleteTickedWorkout
                  : handleStartOrResume
              }
              activeOpacity={0.85}
            >
              <Text
                style={[
                  styles.widgetPillText,
                  widgetPreview.isRestDay && { color: COLORS.textSecondary },
                ]}
              >
                {widgetPreview.isCompleted
                  ? 'DONE ✓'
                  : widgetPreview.isCheatFrozen
                    ? 'FROZEN ❄'
                    : widgetPreview.isRestDay
                      ? 'REST DAY'
                      : checkedTodayCount > 0
                        ? `SAVE ${checkedTodayCount}/${widgetPreview.topExercises.length} ✓`
                        : 'TAP TO TICK'}
              </Text>
            </TouchableOpacity>
          </View>
          <TouchableOpacity onPress={handleStartOrResume} activeOpacity={0.8}>
            <Text style={styles.widgetTitle} numberOfLines={1}>
              {widgetPreview.routineTitle}
            </Text>
          </TouchableOpacity>
          {widgetPreview.isRestDay ? (
            <Text style={styles.widgetRestText}>
              Planned recovery day — streak stays protected.
            </Text>
          ) : (
            widgetPreview.topExercises.slice(0, 4).map((ex, i) => (
              <TouchableOpacity
                key={`${ex.exerciseId || ex.name}_${i}`}
                style={styles.widgetExRow}
                onPress={() =>
                  !widgetPreview.isCompleted && handleToggleExercise(ex.exerciseId)
                }
                disabled={widgetPreview.isCompleted}
                activeOpacity={0.75}
              >
                <View style={styles.widgetExLeft}>
                  <View
                    style={[
                      styles.widgetTickBox,
                      ex.isChecked && styles.widgetTickBoxChecked,
                    ]}
                  >
                    {ex.isChecked && (
                      <Ionicons name="checkmark" size={11} color={COLORS.textInverse} />
                    )}
                  </View>
                  <Text
                    style={[
                      styles.widgetExName,
                      ex.isChecked && styles.widgetExNameChecked,
                    ]}
                    numberOfLines={1}
                  >
                    {ex.name}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.widgetExTarget,
                    ex.isChecked && { color: COLORS.textMuted },
                  ]}
                >
                  {ex.target}
                </Text>
              </TouchableOpacity>
            ))
          )}
          <TouchableOpacity
            style={styles.widgetBottom}
            onPress={handleStartOrResume}
            activeOpacity={0.8}
          >
            <Text style={styles.widgetStreak}>
              🔥 {widgetPreview.overallStreakDays}d Streak
            </Text>
            <Text style={styles.widgetCheat}>
              🛡️ {widgetPreview.availableCheatDays} Cheat Left
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: SPACING.lg, paddingBottom: 40 },
  brandBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  dateLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
    letterSpacing: 1,
  },
  greeting: {
    fontSize: 24,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  headerBadges: { flexDirection: 'row', gap: SPACING.sm },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.orangeMuted,
    borderColor: COLORS.orangeBorder,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  streakPillText: {
    color: COLORS.orange,
    fontWeight: '800',
    fontSize: 14,
  },
  cheatPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.cyanMuted,
    borderColor: 'rgba(34, 211, 238, 0.35)',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.pill,
  },
  cheatPillText: {
    color: COLORS.cyan,
    fontWeight: '800',
    fontSize: 14,
  },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    marginBottom: SPACING.md,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  exerciseCount: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  restDesc: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: SPACING.lg,
  },
  previewList: {
    gap: 8,
    marginBottom: SPACING.lg,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: SPACING.md,
    paddingVertical: 11,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  previewRowChecked: {
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.accentMuted,
  },
  tickBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  tickBoxChecked: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  heroTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  editPlanLink: {
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '700',
  },
  tickHint: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  previewName: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  previewNameChecked: {
    textDecorationLine: 'line-through',
    color: COLORS.textSecondary,
  },
  recMiniLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.accent,
    marginTop: 1,
  },
  loggerLinkBtn: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  loggerLinkText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  previewTarget: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '700',
    marginLeft: SPACING.sm,
  },
  primaryCta: {
    backgroundColor: COLORS.accent,
    borderRadius: RADII.md,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryCtaText: {
    color: COLORS.textInverse,
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  restOverrideBtn: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  restOverrideBtnText: {
    color: COLORS.textPrimary,
  },
  completedStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.md,
  },
  miniStat: {},
  miniStatVal: {
    fontSize: 17,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  miniStatLabel: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  secondaryLogBtn: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.pill,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  secondaryLogBtnText: {
    color: COLORS.accent,
    fontWeight: '700',
    fontSize: 13,
  },
  cheatCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.lg,
  },
  cheatHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  cheatTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  cheatMonthCounter: { fontSize: 12, color: COLORS.cyan, fontWeight: '700' },
  progressTrack: {
    height: 6,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.pill,
    overflow: 'hidden',
    marginVertical: SPACING.xs,
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.cyan,
  },
  cheatSubtext: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  freezeBtn: {
    marginTop: SPACING.md,
    backgroundColor: COLORS.cyanMuted,
    borderColor: 'rgba(34, 211, 238, 0.4)',
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingVertical: 12,
    paddingHorizontal: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  freezeBtnText: {
    color: COLORS.cyan,
    fontWeight: '700',
    fontSize: 13,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  sectionLink: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.accent,
  },
  widgetHint: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  streakStrip: {
    gap: SPACING.sm,
    paddingBottom: SPACING.lg,
  },
  activityCard: {
    width: 148,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  activityLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  activityValue: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.accent,
    marginVertical: 4,
  },
  activitySub: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  widgetPreview: {
    backgroundColor: '#0E1016',
    borderRadius: 20,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  widgetTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  widgetDay: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
    letterSpacing: 1,
  },
  widgetPill: {
    borderRadius: RADII.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  widgetPillText: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.textInverse,
  },
  widgetTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 6,
    marginBottom: 8,
  },
  widgetExRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 3,
  },
  widgetExLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  widgetTickBox: {
    width: 16,
    height: 16,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: COLORS.textMuted,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 7,
  },
  widgetTickBoxChecked: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  widgetExName: {
    fontSize: 12,
    color: '#F5F7FA',
    fontWeight: '700',
    flex: 1,
  },
  widgetExNameChecked: {
    color: COLORS.textSecondary,
    textDecorationLine: 'line-through',
    fontWeight: '600',
  },
  widgetRestText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  widgetExTarget: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.accent,
  },
  widgetBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    marginTop: 8,
  },
  widgetStreak: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.orange,
  },
  widgetCheat: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.cyan,
  },
});

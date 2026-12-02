import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { DEFAULT_WEEKLY_SPLIT } from '../src/data/seedExercises';
import { useGymStore } from '../src/store/useGymStore';
import { COLORS, RADII, SPACING } from '../src/theme/tokens';
import { ActivityKey, DayOfWeek } from '../src/types/models';
import { getDayName } from '../src/utils/dateUtils';

const DAY_ORDER: DayOfWeek[] = [1, 2, 3, 4, 5, 6, 0];

interface DayDraft {
  dayOfWeek: DayOfWeek;
  routineTitle: string;
  activityKey: ActivityKey;
  isRestDay: boolean;
  exerciseIds: string[];
}

export default function SetupSplitScreen() {
  const router = useRouter();
  const {
    weeklySchedule,
    exercises,
    updateScheduleDay,
    applyRecommendedSplit,
    completeSetup,
  } = useGymStore();

  const [selectedDow, setSelectedDow] = useState<DayOfWeek>(1);
  const [search, setSearch] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [drafts, setDrafts] = useState<Record<number, DayDraft>>({});

  useEffect(() => {
    const initial: Record<number, DayDraft> = {};
    for (const dow of DAY_ORDER) {
      const existing = weeklySchedule.find((d) => d.dayOfWeek === dow);
      const rec = DEFAULT_WEEKLY_SPLIT.find((d) => d.dayOfWeek === dow);
      initial[dow] = {
        dayOfWeek: dow,
        routineTitle: existing?.routineTitle ?? rec?.routineTitle ?? 'Workout',
        activityKey: existing?.activityKey ?? rec?.activityKey ?? 'full_body',
        isRestDay: existing?.isRestDay ?? rec?.isRestDay ?? false,
        exerciseIds:
          existing?.exercises.map((e) => e.exerciseId) ??
          rec?.exercises.map((e) => e.exerciseId) ??
          [],
      };
    }
    setDrafts(initial);
  }, [weeklySchedule]);

  const currentDraft = drafts[selectedDow];
  const recommendedDay = useMemo(
    () => DEFAULT_WEEKLY_SPLIT.find((d) => d.dayOfWeek === selectedDow),
    [selectedDow]
  );

  const recommendedIds = useMemo(
    () => new Set((recommendedDay?.exercises ?? []).map((e) => e.exerciseId)),
    [recommendedDay]
  );

  const orderedExercises = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? exercises.filter(
          (e) =>
            e.name.toLowerCase().includes(q) ||
            e.muscleGroup.toLowerCase().includes(q)
        )
      : exercises;

    // Show recommended exercises for this day first so user has zero doubt
    return [...filtered].sort((a, b) => {
      const aRec = recommendedIds.has(a.id) ? 0 : 1;
      const bRec = recommendedIds.has(b.id) ? 0 : 1;
      if (aRec !== bRec) return aRec - bRec;
      return a.name.localeCompare(b.name);
    });
  }, [exercises, search, recommendedIds]);

  const toggleExercise = (exerciseId: string) => {
    if (!currentDraft) return;
    const exists = currentDraft.exerciseIds.includes(exerciseId);
    const nextIds = exists
      ? currentDraft.exerciseIds.filter((id) => id !== exerciseId)
      : [...currentDraft.exerciseIds, exerciseId];
    setDrafts((prev) => ({
      ...prev,
      [selectedDow]: { ...currentDraft, exerciseIds: nextIds },
    }));
  };

  const toggleRestDay = (val: boolean) => {
    if (!currentDraft) return;
    setDrafts((prev) => ({
      ...prev,
      [selectedDow]: {
        ...currentDraft,
        isRestDay: val,
        activityKey: val ? 'rest' : recommendedDay?.activityKey === 'rest' ? 'full_body' : recommendedDay?.activityKey ?? 'full_body',
        routineTitle: val
          ? 'Rest Day'
          : recommendedDay && !recommendedDay.isRestDay
            ? recommendedDay.routineTitle
            : 'Custom Workout',
      },
    }));
  };

  const resetCurrentDayToRecommended = () => {
    if (!recommendedDay) return;
    setDrafts((prev) => ({
      ...prev,
      [selectedDow]: {
        dayOfWeek: selectedDow,
        routineTitle: recommendedDay.routineTitle,
        activityKey: recommendedDay.activityKey,
        isRestDay: recommendedDay.isRestDay,
        exerciseIds: recommendedDay.exercises.map((e) => e.exerciseId),
      },
    }));
  };

  const handleUseRecommendedAll = async () => {
    setIsSaving(true);
    try {
      await applyRecommendedSplit();
      await completeSetup();
      router.replace('/(tabs)');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAndContinue = async () => {
    setIsSaving(true);
    try {
      const exMap = new Map(exercises.map((e) => [e.id, e]));
      for (const dow of DAY_ORDER) {
        const d = drafts[dow];
        if (!d) continue;
        const rec = DEFAULT_WEEKLY_SPLIT.find((r) => r.dayOfWeek === dow);
        await updateScheduleDay({
          dayOfWeek: dow,
          routineTitle: d.routineTitle,
          activityKey: d.isRestDay ? 'rest' : d.activityKey,
          isRestDay: d.isRestDay,
          exercises: d.isRestDay
            ? []
            : d.exerciseIds.map((exId) => {
                const recItem = rec?.exercises.find((r) => r.exerciseId === exId);
                const foundEx = exMap.get(exId);
                return {
                  exerciseId: exId,
                  targetSets: recItem?.targetSets ?? 3,
                  targetReps: recItem?.targetReps ?? '8-12',
                  restSeconds: recItem?.restSeconds ?? foundEx?.defaultRestSeconds ?? 90,
                };
              }),
        });
      }
      await completeSetup();
      router.replace('/(tabs)');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Text style={styles.title}>Your Weekly Plan</Text>
        <Text style={styles.subtitle}>
          Pick exercises for each day, or tap Recommended to start fast.
        </Text>

        {/* Recommended Quick Apply Banner */}
        <TouchableOpacity
          style={styles.recBanner}
          onPress={handleUseRecommendedAll}
          disabled={isSaving}
          activeOpacity={0.85}
        >
          <View style={{ flex: 1 }}>
            <View style={styles.recTitleRow}>
              <Ionicons name="star" size={14} color={COLORS.accent} />
              <Text style={styles.recBannerTitle}>Use Recommended Weekly Split</Text>
            </View>
            <Text style={styles.recBannerSub}>
              Mon Push • Tue Pull • Wed Cardio • Thu Legs • Fri Upper • Sat Lower • Sun Rest
            </Text>
          </View>
          <Text style={styles.recApplyText}>USE →</Text>
        </TouchableOpacity>
      </View>

      {/* Mon-Sun Selector */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.dayStrip}
        style={{ maxHeight: 62 }}
      >
        {DAY_ORDER.map((dow) => {
          const d = drafts[dow];
          const active = selectedDow === dow;
          const shortDay = getDayName(dow).slice(0, 3).toUpperCase();
          return (
            <TouchableOpacity
              key={dow}
              style={[styles.dayPill, active && styles.dayPillActive]}
              onPress={() => setSelectedDow(dow)}
              activeOpacity={0.8}
            >
              <Text style={[styles.dayPillName, active && styles.dayPillNameActive]}>
                {shortDay}
              </Text>
              <Text
                style={[styles.dayPillCount, active && styles.dayPillCountActive]}
                numberOfLines={1}
              >
                {d?.isRestDay ? 'Rest' : `${d?.exerciseIds.length ?? 0} ex`}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Selected Day Exercises */}
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {currentDraft && (
          <>
            <View style={styles.dayHeaderCard}>
              <View style={styles.dayHeaderTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.selectedDayLabel}>
                    {getDayName(selectedDow).toUpperCase()}
                  </Text>
                  <Text style={styles.routineTitle}>{currentDraft.routineTitle}</Text>
                  {recommendedDay && (
                    <Text style={styles.recHint}>
                      ★ Recommended: {recommendedDay.routineTitle}
                    </Text>
                  )}
                </View>

                <View style={styles.restToggleWrap}>
                  <Text style={styles.restLabel}>Rest</Text>
                  <Switch
                    value={currentDraft.isRestDay}
                    onValueChange={toggleRestDay}
                    trackColor={{ false: COLORS.border, true: COLORS.accent }}
                    thumbColor={COLORS.textPrimary}
                  />
                </View>
              </View>

              {!currentDraft.isRestDay && recommendedDay && !recommendedDay.isRestDay && (
                <TouchableOpacity
                  style={styles.resetDayBtn}
                  onPress={resetCurrentDayToRecommended}
                >
                  <Ionicons name="refresh" size={14} color={COLORS.accent} />
                  <Text style={styles.resetDayText}>Select Recommended Exercises</Text>
                </TouchableOpacity>
              )}
            </View>

            {currentDraft.isRestDay ? (
              <View style={styles.restCard}>
                <Ionicons name="bed-outline" size={28} color={COLORS.textSecondary} />
                <Text style={styles.restCardTitle}>Recovery Day</Text>
                <Text style={styles.restCardSub}>
                  No exercises needed today. Your gym streak stays protected automatically.
                </Text>
              </View>
            ) : (
              <>
                <TextInput
                  style={styles.searchInput}
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search exercises..."
                  placeholderTextColor={COLORS.textMuted}
                />

                {orderedExercises.map((ex) => {
                  const selected = currentDraft.exerciseIds.includes(ex.id);
                  const isRec = recommendedIds.has(ex.id);
                  return (
                    <TouchableOpacity
                      key={ex.id}
                      style={[styles.exRow, selected && styles.exRowSelected]}
                      onPress={() => toggleExercise(ex.id)}
                      activeOpacity={0.8}
                    >
                      <View
                        style={[styles.checkbox, selected && styles.checkboxSelected]}
                      >
                        {selected && (
                          <Ionicons name="checkmark" size={15} color={COLORS.textInverse} />
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={styles.exNameRow}>
                          <Text style={styles.exName}>{ex.name}</Text>
                          {isRec && (
                            <View style={styles.recBadge}>
                              <Text style={styles.recBadgeText}>RECOMMENDED</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.exMeta}>
                          {ex.muscleGroup.replace('_', ' ').toUpperCase()} • {ex.equipment}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </>
            )}
          </>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.saveBtn}
          onPress={handleSaveAndContinue}
          disabled={isSaving}
          activeOpacity={0.85}
        >
          {isSaving ? (
            <ActivityIndicator color={COLORS.textInverse} />
          ) : (
            <Text style={styles.saveBtnText}>SAVE PLAN & START TODAY →</Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.bg },
  header: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, gap: SPACING.sm },
  title: { fontSize: 22, fontWeight: '900', color: COLORS.textPrimary },
  subtitle: { fontSize: 13, color: COLORS.textSecondary },
  recBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    backgroundColor: COLORS.accentMuted,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    marginTop: 2,
  },
  recTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  recBannerTitle: { fontSize: 13, fontWeight: '800', color: COLORS.accent },
  recBannerSub: { fontSize: 11, color: COLORS.textPrimary, marginTop: 3, lineHeight: 16 },
  recApplyText: { fontSize: 13, fontWeight: '900', color: COLORS.accent },
  dayStrip: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    gap: 8,
    alignItems: 'center',
  },
  dayPill: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    minWidth: 58,
  },
  dayPillActive: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  dayPillName: { fontSize: 12, fontWeight: '800', color: COLORS.textPrimary },
  dayPillNameActive: { color: COLORS.textInverse },
  dayPillCount: { fontSize: 10, color: COLORS.textSecondary, marginTop: 1, fontWeight: '700' },
  dayPillCountActive: { color: COLORS.textInverse },
  scroll: { padding: SPACING.lg, paddingBottom: 100, gap: SPACING.sm },
  dayHeaderCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    marginBottom: SPACING.xs,
  },
  dayHeaderTop: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  selectedDayLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.accent,
    letterSpacing: 0.8,
  },
  routineTitle: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary, marginTop: 2 },
  recHint: { fontSize: 12, color: COLORS.textSecondary, marginTop: 3 },
  restToggleWrap: { alignItems: 'center', gap: 2 },
  restLabel: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '700' },
  resetDayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: SPACING.sm,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  resetDayText: { fontSize: 12, fontWeight: '700', color: COLORS.accent },
  restCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    gap: 8,
    marginTop: SPACING.sm,
  },
  restCardTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  restCardSub: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 19 },
  searchInput: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 10,
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 4,
  },
  exRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  exRowSelected: {
    borderColor: COLORS.accentBorder,
    backgroundColor: COLORS.surfaceElevated,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  exNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  exName: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
  recBadge: {
    backgroundColor: COLORS.accentMuted,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  recBadgeText: { fontSize: 9, fontWeight: '900', color: COLORS.accent, letterSpacing: 0.4 },
  exMeta: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.bg,
    padding: SPACING.lg,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  saveBtn: {
    backgroundColor: COLORS.accent,
    borderRadius: RADII.md,
    paddingVertical: 15,
    alignItems: 'center',
  },
  saveBtnText: { color: COLORS.textInverse, fontSize: 14, fontWeight: '900', letterSpacing: 0.4 },
});

import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { PRCelebrationModal } from '../src/components/PRCelebrationModal';
import { RestTimerBar } from '../src/components/RestTimerBar';
import { maybeShowPostWorkoutInterstitial } from '../src/services/ads';
import { ActiveDraftSet, useGymStore } from '../src/store/useGymStore';
import { COLORS, RADII, SPACING } from '../src/theme/tokens';
import { formatDuration } from '../src/utils/dateUtils';
import { evaluatePersonalRecord } from '../src/utils/prEngine';

export default function WorkoutLoggerScreen() {
  const router = useRouter();
  const {
    profile,
    exercises,
    personalRecords,
    analytics,
    activeSession,
    lastUnlockedPRs,
    startTodayWorkout,
    updateDraftSet,
    addSetToExercise,
    addExerciseToActiveSession,
    completeActiveWorkout,
    clearLastUnlockedPRs,
    discardActiveWorkout,
  } = useGymStore();

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [restRemaining, setRestRemaining] = useState(0);
  const [restTotal, setRestTotal] = useState(0);
  const [restRunning, setRestRunning] = useState(false);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notes, setNotes] = useState('');
  const [showNotes, setShowNotes] = useState(false);

  // Auto-initialize today's workout when opened directly (e.g. from Home Screen Widget deep link)
  useEffect(() => {
    if (!activeSession) {
      startTodayWorkout();
    }
  }, [activeSession, startTodayWorkout]);

  // Workout elapsed clock
  useEffect(() => {
    const id = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // Automatic rest timer countdown
  useEffect(() => {
    if (!restRunning) return;
    const id = setInterval(() => {
      setRestRemaining((prev) => {
        if (prev <= 1) {
          setRestRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [restRunning]);

  const unit = profile?.weightUnit ?? 'kg';

  const prByExercise = useMemo(
    () => new Map(personalRecords.map((p) => [p.exerciseId, p])),
    [personalRecords]
  );

  // Group draft sets by exerciseId preserving insertion order
  const groupedExercises = useMemo(() => {
    const groups: Array<{
      exerciseId: string;
      exerciseName: string;
      restSeconds: number;
      sets: ActiveDraftSet[];
    }> = [];
    const indexMap = new Map<string, number>();

    for (const s of activeSession?.sets ?? []) {
      const existingIdx = indexMap.get(s.exerciseId);
      if (existingIdx !== undefined) {
        groups[existingIdx].sets.push(s);
      } else {
        indexMap.set(s.exerciseId, groups.length);
        groups.push({
          exerciseId: s.exerciseId,
          exerciseName: s.exerciseName,
          restSeconds: s.restSeconds,
          sets: [s],
        });
      }
    }
    return groups;
  }, [activeSession?.sets]);

  const completedSetsCount = useMemo(
    () => (activeSession?.sets ?? []).filter((s) => s.isCompleted).length,
    [activeSession?.sets]
  );

  const handleToggleSetComplete = (draft: ActiveDraftSet) => {
    const nextCompleted = !draft.isCompleted;
    updateDraftSet(draft.id, { isCompleted: nextCompleted });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);

    if (nextCompleted) {
      // Automatically trigger rest timer when a set is checked off
      const duration = draft.restSeconds || 90;
      setRestTotal(duration);
      setRestRemaining(duration);
      setRestRunning(true);
    }
  };

  const handleCompleteWorkout = async () => {
    if (completedSetsCount === 0) {
      if (Platform.OS === 'web') {
        window.alert('Check off at least one set before completing your workout.');
      } else {
        Alert.alert(
          'No Sets Checked Off',
          'Check off at least one set before completing your workout.'
        );
      }
      return;
    }

    const { newPRs } = await completeActiveWorkout(elapsedSeconds, notes);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);

    if (newPRs.length === 0) {
      if (Platform.OS === 'web') {
        router.back();
      } else {
        Alert.alert('Workout Logged!', 'Your streaks and Home Screen Widget have been updated.', [
          {
            text: 'Awesome',
            onPress: () => {
              router.back();
              maybeShowPostWorkoutInterstitial({
                hasPR: false,
                totalWorkoutsCompleted: analytics.totalWorkoutsCompleted + 1,
              });
            },
          },
        ]);
      }
    }
  };

  const handleDiscard = () => {
    if (Platform.OS === 'web') {
      if (window.confirm('Discard this workout session? Unsaved sets will be cleared.')) {
        discardActiveWorkout();
        router.back();
      }
      return;
    }
    Alert.alert('Discard Session?', 'Unsaved sets in this session will be cleared.', [
      { text: 'Keep Lifting', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          discardActiveWorkout();
          router.back();
        },
      },
    ]);
  };

  const filteredExercises = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return exercises;
    return exercises.filter(
      (e) =>
        e.name.toLowerCase().includes(q) || e.muscleGroup.toLowerCase().includes(q)
    );
  }, [exercises, searchQuery]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-down" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <View style={styles.titleBlock}>
          <Text style={styles.routineTitle} numberOfLines={1}>
            {activeSession?.routineTitle ?? "Today's Workout"}
          </Text>
          <Text style={styles.clockText}>
            {formatDuration(elapsedSeconds)} • {completedSetsCount} sets done
          </Text>
        </View>
        <TouchableOpacity onPress={handleDiscard} style={styles.iconBtn}>
          <Ionicons name="trash-outline" size={20} color={COLORS.danger} />
        </TouchableOpacity>
      </View>

      <View style={styles.timerContainer}>
        <RestTimerBar
          remainingSeconds={restRemaining}
          totalSeconds={restTotal}
          isRunning={restRunning}
          onAdjust={(delta) =>
            setRestRemaining((prev) => Math.max(0, prev + delta))
          }
          onSkip={() => {
            setRestRunning(false);
            setRestRemaining(0);
          }}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {groupedExercises.map((group) => {
          const prevPR = prByExercise.get(group.exerciseId);
          return (
            <View key={group.exerciseId} style={styles.exerciseCard}>
              <View style={styles.exHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.exName}>{group.exerciseName}</Text>
                  <Text style={styles.exMeta}>
                    Rest {group.restSeconds}s
                    {prevPR ? ` • Best: ${prevPR.maxWeight} ${unit}` : ''}
                  </Text>
                </View>
              </View>

              <View style={styles.colHeader}>
                <Text style={[styles.colText, { width: 36 }]}>SET</Text>
                <Text style={[styles.colText, { flex: 1 }]}>{unit.toUpperCase()}</Text>
                <Text style={[styles.colText, { flex: 1 }]}>REPS</Text>
                <Text style={[styles.colText, { width: 44, textAlign: 'center' }]}>DONE</Text>
              </View>

              {group.sets.map((s) => {
                const wNum = parseFloat(s.weight) || 0;
                const rNum = parseInt(s.reps, 10) || 0;
                const isLivePR =
                  wNum > 0 &&
                  rNum > 0 &&
                  evaluatePersonalRecord(wNum, rNum, prevPR).isWeightPR;

                return (
                  <View
                    key={s.id}
                    style={[styles.setRow, s.isCompleted && styles.setRowDone]}
                  >
                    <View style={styles.setBadge}>
                      <Text style={styles.setNum}>{s.setNumber}</Text>
                      {isLivePR && <Text style={styles.prTag}>PR</Text>}
                    </View>

                    <TextInput
                      style={styles.input}
                      keyboardType="decimal-pad"
                      placeholder="0"
                      placeholderTextColor={COLORS.textMuted}
                      value={s.weight}
                      onChangeText={(val) => updateDraftSet(s.id, { weight: val })}
                    />

                    <TextInput
                      style={styles.input}
                      keyboardType="number-pad"
                      placeholder="0"
                      placeholderTextColor={COLORS.textMuted}
                      value={s.reps}
                      onChangeText={(val) => updateDraftSet(s.id, { reps: val })}
                    />

                    <TouchableOpacity
                      style={[
                        styles.checkBtn,
                        s.isCompleted && styles.checkBtnDone,
                      ]}
                      onPress={() => handleToggleSetComplete(s)}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name="checkmark"
                        size={18}
                        color={s.isCompleted ? COLORS.textInverse : COLORS.textSecondary}
                      />
                    </TouchableOpacity>
                  </View>
                );
              })}

              <TouchableOpacity
                style={styles.addSetBtn}
                onPress={() =>
                  addSetToExercise(group.exerciseId, group.exerciseName, group.restSeconds)
                }
              >
                <Ionicons name="add" size={16} color={COLORS.accent} />
                <Text style={styles.addSetText}>Add Set</Text>
              </TouchableOpacity>
            </View>
          );
        })}

        <TouchableOpacity
          style={styles.addExerciseBtn}
          onPress={() => setPickerVisible(true)}
        >
          <Ionicons name="add-circle-outline" size={20} color={COLORS.textPrimary} />
          <Text style={styles.addExerciseText}>Add Exercise</Text>
        </TouchableOpacity>

        {showNotes ? (
          <TextInput
            style={styles.notesInput}
            placeholder="Optional workout note..."
            placeholderTextColor={COLORS.textMuted}
            value={notes}
            onChangeText={setNotes}
            multiline
          />
        ) : (
          <TouchableOpacity
            style={styles.noteToggleBtn}
            onPress={() => setShowNotes(true)}
          >
            <Ionicons name="create-outline" size={16} color={COLORS.textSecondary} />
            <Text style={styles.noteToggleText}>Add Note (optional)</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Sticky Bottom Complete CTA */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.completeBtn}
          onPress={handleCompleteWorkout}
          activeOpacity={0.85}
        >
          <Ionicons name="checkmark-done-circle" size={22} color={COLORS.textInverse} />
          <Text style={styles.completeBtnText}>COMPLETE TODAY'S WORKOUT</Text>
        </TouchableOpacity>
      </View>

      {/* Exercise Picker Modal */}
      <Modal
        visible={pickerVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setPickerVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Exercise</Text>
              <TouchableOpacity onPress={() => setPickerVisible(false)}>
                <Ionicons name="close" size={24} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.searchInput}
              placeholder="Search exercise or muscle group..."
              placeholderTextColor={COLORS.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />

            <ScrollView style={{ maxHeight: 400 }}>
              {filteredExercises.map((ex) => (
                <TouchableOpacity
                  key={ex.id}
                  style={styles.pickerItem}
                  onPress={() => {
                    addExerciseToActiveSession(ex);
                    setPickerVisible(false);
                    setSearchQuery('');
                  }}
                >
                  <View>
                    <Text style={styles.pickerName}>{ex.name}</Text>
                    <Text style={styles.pickerMeta}>
                      {ex.muscleGroup.toUpperCase()} • {ex.equipment}
                    </Text>
                  </View>
                  <Ionicons name="add" size={20} color={COLORS.accent} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <PRCelebrationModal
        visible={lastUnlockedPRs.length > 0}
        prs={lastUnlockedPRs}
        unit={unit}
        onClose={() => {
          clearLastUnlockedPRs();
          router.back();
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.bg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  iconBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: { flex: 1, alignItems: 'center' },
  routineTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  clockText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.accent,
    marginTop: 2,
  },
  timerContainer: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
  },
  scroll: {
    padding: SPACING.lg,
    paddingBottom: 110,
  },
  exerciseCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
  },
  exHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  exName: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  exMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  colHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    marginBottom: 6,
  },
  colText: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.textMuted,
    letterSpacing: 0.7,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    borderRadius: RADII.sm,
  },
  setRowDone: {
    backgroundColor: 'rgba(204, 255, 0, 0.06)',
  },
  setBadge: {
    width: 32,
    alignItems: 'center',
  },
  setNum: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textSecondary,
  },
  prTag: {
    fontSize: 9,
    fontWeight: '900',
    color: COLORS.orange,
  },
  input: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.sm,
    paddingVertical: 10,
    paddingHorizontal: 8,
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  checkBtn: {
    width: 44,
    height: 42,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBtnDone: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  addSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 10,
    marginTop: 6,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceElevated,
  },
  addSetText: {
    color: COLORS.accent,
    fontWeight: '700',
    fontSize: 13,
  },
  addExerciseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.borderStrong,
    marginBottom: SPACING.md,
  },
  addExerciseText: {
    color: COLORS.textPrimary,
    fontWeight: '700',
    fontSize: 14,
  },
  notesInput: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    padding: SPACING.md,
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
    minHeight: 72,
    textAlignVertical: 'top',
  },
  noteToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  noteToggleText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: SPACING.lg,
    backgroundColor: COLORS.bg,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  completeBtn: {
    backgroundColor: COLORS.accent,
    borderRadius: RADII.md,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  completeBtnText: {
    color: COLORS.textInverse,
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    padding: SPACING.lg,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderStrong,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  searchInput: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
  },
  pickerItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  pickerName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  pickerMeta: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
});

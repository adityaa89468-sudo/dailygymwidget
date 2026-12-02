import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { DEFAULT_WEEKLY_SPLIT } from '../../src/data/seedExercises';
import { useGymStore } from '../../src/store/useGymStore';
import { COLORS, RADII, SPACING } from '../../src/theme/tokens';
import { ActivityKey, MuscleGroup, WeeklyScheduleDay } from '../../src/types/models';
import { getDayName } from '../../src/utils/dateUtils';

const MUSCLE_GROUPS: MuscleGroup[] = [
  'chest',
  'back',
  'shoulders',
  'legs',
  'arms',
  'core',
  'cardio',
  'full_body',
];

const ACTIVITY_KEYS: ActivityKey[] = [
  'push',
  'pull',
  'legs',
  'upper',
  'lower',
  'cardio',
  'full_body',
  'rest',
];

export default function WorkoutsTabScreen() {
  const {
    weeklySchedule,
    exercises,
    updateScheduleDay,
    applyRecommendedSplit,
    createCustomExercise,
  } = useGymStore();

  const [tab, setTab] = useState<'split' | 'library'>('split');
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | 'all'>('all');

  // Day editor modal state
  const [editingDay, setEditingDay] = useState<WeeklyScheduleDay | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftActivity, setDraftActivity] = useState<ActivityKey>('push');
  const [draftRest, setDraftRest] = useState(false);
  const [draftExerciseIds, setDraftExerciseIds] = useState<string[]>([]);
  const [daySearch, setDaySearch] = useState('');

  // Custom exercise modal state
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [exName, setExName] = useState('');
  const [exMuscle, setExMuscle] = useState<MuscleGroup>('chest');
  const [exEquip, setExEquip] = useState('Dumbbell');
  const [exRestSec, setExRestSec] = useState('90');
  const [showCustomAdvanced, setShowCustomAdvanced] = useState(false);

  const orderedSchedule = useMemo(() => {
    // Display Monday (1) through Sunday (0)
    const order = [1, 2, 3, 4, 5, 6, 0];
    return order
      .map((dow) => weeklySchedule.find((d) => d.dayOfWeek === dow))
      .filter((d): d is WeeklyScheduleDay => Boolean(d));
  }, [weeklySchedule]);

  const filteredExercises = useMemo(() => {
    if (selectedMuscle === 'all') return exercises;
    return exercises.filter((e) => e.muscleGroup === selectedMuscle);
  }, [exercises, selectedMuscle]);

  const openDayEditor = (day: WeeklyScheduleDay) => {
    setEditingDay(day);
    setDraftTitle(day.routineTitle);
    setDraftActivity(day.activityKey);
    setDraftRest(day.isRestDay);
    setDraftExerciseIds(day.exercises.map((e) => e.exerciseId));
    setDaySearch('');
  };

  const recommendedIdsForEditingDay = useMemo(() => {
    if (!editingDay) return new Set<string>();
    const rec = DEFAULT_WEEKLY_SPLIT.find((d) => d.dayOfWeek === editingDay.dayOfWeek);
    return new Set((rec?.exercises ?? []).map((e) => e.exerciseId));
  }, [editingDay]);

  const dayEditorExercises = useMemo(() => {
    const q = daySearch.trim().toLowerCase();
    const list = q
      ? exercises.filter(
          (e) => e.name.toLowerCase().includes(q) || e.muscleGroup.toLowerCase().includes(q)
        )
      : exercises;
    return [...list].sort((a, b) => {
      const aRec = recommendedIdsForEditingDay.has(a.id) ? 0 : 1;
      const bRec = recommendedIdsForEditingDay.has(b.id) ? 0 : 1;
      if (aRec !== bRec) return aRec - bRec;
      return a.name.localeCompare(b.name);
    });
  }, [exercises, daySearch, recommendedIdsForEditingDay]);

  const toggleExerciseInDraft = (id: string) => {
    setDraftExerciseIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSaveDay = async () => {
    if (!editingDay) return;
    await updateScheduleDay({
      dayOfWeek: editingDay.dayOfWeek,
      routineTitle: draftTitle.trim() || (draftRest ? 'Rest Day' : 'Workout'),
      activityKey: draftRest ? 'rest' : draftActivity,
      isRestDay: draftRest,
      exercises: draftExerciseIds.map((exId) => {
        const found = exercises.find((e) => e.id === exId);
        return {
          exerciseId: exId,
          targetSets: 3,
          targetReps: '8-12',
          restSeconds: found?.defaultRestSeconds ?? 90,
        };
      }),
    });
    setEditingDay(null);
  };

  const handleCreateCustom = async () => {
    if (!exName.trim()) {
      Alert.alert('Name Required', 'Enter an exercise name.');
      return;
    }
    await createCustomExercise({
      name: exName.trim(),
      muscleGroup: exMuscle,
      equipment: exEquip.trim() || 'Free Weight',
      defaultRestSeconds: parseInt(exRestSec, 10) || 90,
    });
    setExName('');
    setCustomModalOpen(false);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>Workouts & Split</Text>
        <View style={styles.segmented}>
          <TouchableOpacity
            style={[styles.segBtn, tab === 'split' && styles.segBtnActive]}
            onPress={() => setTab('split')}
          >
            <Text style={[styles.segText, tab === 'split' && styles.segTextActive]}>
              Weekly Split
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segBtn, tab === 'library' && styles.segBtnActive]}
            onPress={() => setTab('library')}
          >
            <Text style={[styles.segText, tab === 'library' && styles.segTextActive]}>
              Exercises ({exercises.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {tab === 'split' ? (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <TouchableOpacity
            style={styles.recSplitBtn}
            onPress={() => applyRecommendedSplit()}
            activeOpacity={0.85}
          >
            <Ionicons name="star" size={16} color={COLORS.accent} />
            <Text style={styles.recSplitBtnText}>Apply Recommended Weekly Plan</Text>
          </TouchableOpacity>
          {orderedSchedule.map((day) => (
            <TouchableOpacity
              key={day.id}
              style={styles.dayCard}
              onPress={() => openDayEditor(day)}
              activeOpacity={0.8}
            >
              <View style={styles.dayTop}>
                <Text style={styles.dayName}>{getDayName(day.dayOfWeek).toUpperCase()}</Text>
                <View style={styles.tagRow}>
                  <View
                    style={[
                      styles.activityBadge,
                      day.isRestDay && { backgroundColor: COLORS.surfaceElevated },
                    ]}
                  >
                    <Text
                      style={[
                        styles.activityBadgeText,
                        day.isRestDay && { color: COLORS.textSecondary },
                      ]}
                    >
                      {day.isRestDay ? 'REST' : day.activityKey.toUpperCase()}
                    </Text>
                  </View>
                  <Ionicons name="create-outline" size={18} color={COLORS.textSecondary} />
                </View>
              </View>

              <Text style={styles.routineName}>{day.routineTitle}</Text>
              <Text style={styles.exerciseSummary}>
                {day.isRestDay
                  ? 'Recovery day — streak protected'
                  : day.exercises.map((e) => e.exerciseName).join(' • ') || 'Tap to add exercises'}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterStrip}
          >
            {(['all', ...MUSCLE_GROUPS] as const).map((mg) => (
              <TouchableOpacity
                key={mg}
                style={[styles.filterPill, selectedMuscle === mg && styles.filterPillActive]}
                onPress={() => setSelectedMuscle(mg)}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    selectedMuscle === mg && styles.filterPillTextActive,
                  ]}
                >
                  {mg.replace('_', ' ').toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <TouchableOpacity
              style={styles.createBtn}
              onPress={() => setCustomModalOpen(true)}
            >
              <Ionicons name="add-circle" size={20} color={COLORS.textInverse} />
              <Text style={styles.createBtnText}>CREATE CUSTOM EXERCISE</Text>
            </TouchableOpacity>

            {filteredExercises.map((ex) => (
              <View key={ex.id} style={styles.libraryCard}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.exTitle}>{ex.name}</Text>
                  <Text style={styles.exSub}>
                    {ex.muscleGroup.toUpperCase()} • {ex.equipment} • {ex.defaultRestSeconds}s rest
                  </Text>
                </View>
                {ex.isCustom && (
                  <View style={styles.customBadge}>
                    <Text style={styles.customBadgeText}>CUSTOM</Text>
                  </View>
                )}
              </View>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Day Split Editor Modal */}
      <Modal
        visible={Boolean(editingDay)}
        animationType="slide"
        transparent
        onRequestClose={() => setEditingDay(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Edit {editingDay ? getDayName(editingDay.dayOfWeek) : ''}
              </Text>
              <TouchableOpacity onPress={() => setEditingDay(null)}>
                <Ionicons name="close" size={24} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Routine Title</Text>
            <TextInput
              style={styles.textInput}
              value={draftTitle}
              onChangeText={setDraftTitle}
              placeholder="e.g. Push Day: Chest & Triceps"
              placeholderTextColor={COLORS.textMuted}
            />

            <View style={styles.switchRow}>
              <Text style={styles.fieldLabel}>Planned Rest Day</Text>
              <Switch
                value={draftRest}
                onValueChange={setDraftRest}
                trackColor={{ false: COLORS.border, true: COLORS.accent }}
                thumbColor={COLORS.textPrimary}
              />
            </View>

            {!draftRest && (
              <>
                <Text style={styles.fieldLabel}>
                  Exercises ({draftExerciseIds.length} selected)
                </Text>
                <TextInput
                  style={styles.textInput}
                  value={daySearch}
                  onChangeText={setDaySearch}
                  placeholder="Search exercises..."
                  placeholderTextColor={COLORS.textMuted}
                />
                <ScrollView style={{ maxHeight: 220, marginBottom: SPACING.md }}>
                  {dayEditorExercises.map((ex) => {
                    const selected = draftExerciseIds.includes(ex.id);
                    const isRec = recommendedIdsForEditingDay.has(ex.id);
                    return (
                      <TouchableOpacity
                        key={ex.id}
                        style={[styles.selectRow, selected && styles.selectRowActive]}
                        onPress={() => toggleExerciseInDraft(ex.id)}
                      >
                        <View style={styles.selectLeft}>
                          <Text style={styles.selectName}>{ex.name}</Text>
                          {isRec && (
                            <View style={styles.recTag}>
                              <Text style={styles.recTagText}>RECOMMENDED</Text>
                            </View>
                          )}
                        </View>
                        <Ionicons
                          name={selected ? 'checkbox' : 'square-outline'}
                          size={20}
                          color={selected ? COLORS.accent : COLORS.textMuted}
                        />
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </>
            )}

            <TouchableOpacity style={styles.saveBtn} onPress={handleSaveDay}>
              <Text style={styles.saveBtnText}>SAVE DAY ROUTINE</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Custom Exercise Modal */}
      <Modal
        visible={customModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setCustomModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Custom Exercise</Text>
              <TouchableOpacity onPress={() => setCustomModalOpen(false)}>
                <Ionicons name="close" size={24} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <Text style={styles.fieldLabel}>Exercise Name</Text>
            <TextInput
              style={styles.textInput}
              value={exName}
              onChangeText={setExName}
              placeholder="e.g. Bulgarian Split Squat"
              placeholderTextColor={COLORS.textMuted}
            />

            <Text style={styles.fieldLabel}>Muscle Group</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ maxHeight: 40, marginBottom: SPACING.md }}
            >
              {MUSCLE_GROUPS.map((mg) => (
                <TouchableOpacity
                  key={mg}
                  style={[styles.filterPill, exMuscle === mg && styles.filterPillActive]}
                  onPress={() => setExMuscle(mg)}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      exMuscle === mg && styles.filterPillTextActive,
                    ]}
                  >
                    {mg.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {showCustomAdvanced ? (
              <>
                <Text style={styles.fieldLabel}>Equipment</Text>
                <TextInput
                  style={styles.textInput}
                  value={exEquip}
                  onChangeText={setExEquip}
                  placeholder="Barbell, Dumbbell, Cable..."
                  placeholderTextColor={COLORS.textMuted}
                />

                <Text style={styles.fieldLabel}>Default Rest (seconds)</Text>
                <TextInput
                  style={styles.textInput}
                  keyboardType="number-pad"
                  value={exRestSec}
                  onChangeText={setExRestSec}
                />
              </>
            ) : (
              <TouchableOpacity
                style={{ marginBottom: SPACING.md }}
                onPress={() => setShowCustomAdvanced(true)}
              >
                <Text style={{ color: COLORS.textSecondary, fontSize: 12, fontWeight: '700' }}>
                  + Equipment & rest time (optional)
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity style={styles.saveBtn} onPress={handleCreateCustom}>
              <Text style={styles.saveBtnText}>ADD TO LIBRARY</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.bg },
  header: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.md, paddingBottom: SPACING.sm },
  pageTitle: { fontSize: 24, fontWeight: '800', color: COLORS.textPrimary, marginBottom: SPACING.md },
  segmented: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  segBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: RADII.sm },
  segBtnActive: { backgroundColor: COLORS.accent },
  segText: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary },
  segTextActive: { color: COLORS.textInverse, fontWeight: '800' },
  scroll: { padding: SPACING.lg, paddingBottom: 40 },
  dayCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
  },
  dayTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  dayName: { fontSize: 11, fontWeight: '800', color: COLORS.textSecondary, letterSpacing: 1 },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  activityBadge: {
    backgroundColor: COLORS.accentMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADII.pill,
  },
  activityBadgeText: { fontSize: 10, fontWeight: '800', color: COLORS.accent },
  routineName: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 4 },
  exerciseSummary: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 18 },
  filterStrip: { paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm, gap: 8 },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 6,
  },
  filterPillActive: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  filterPillText: { fontSize: 11, fontWeight: '800', color: COLORS.textSecondary },
  filterPillTextActive: { color: COLORS.textInverse },
  createBtn: {
    backgroundColor: COLORS.accent,
    borderRadius: RADII.md,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: SPACING.md,
  },
  createBtnText: { color: COLORS.textInverse, fontWeight: '900', fontSize: 13 },
  libraryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.sm,
  },
  exTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  exSub: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  customBadge: {
    backgroundColor: COLORS.orangeMuted,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADII.pill,
  },
  customBadgeText: { fontSize: 10, fontWeight: '800', color: COLORS.orange },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.78)', justifyContent: 'flex-end' },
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
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 6 },
  textInput: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  selectRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADII.sm,
    marginBottom: 4,
  },
  selectRowActive: { backgroundColor: COLORS.surfaceElevated },
  selectLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  selectName: { fontSize: 14, color: COLORS.textPrimary, fontWeight: '600' },
  recTag: {
    backgroundColor: COLORS.accentMuted,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  recTagText: { fontSize: 9, fontWeight: '900', color: COLORS.accent },
  recSplitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.accentMuted,
    borderRadius: RADII.md,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    marginBottom: SPACING.md,
  },
  recSplitBtnText: { fontSize: 13, fontWeight: '800', color: COLORS.accent },
  saveBtn: {
    backgroundColor: COLORS.accent,
    borderRadius: RADII.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveBtnText: { color: COLORS.textInverse, fontWeight: '900', fontSize: 14 },
});

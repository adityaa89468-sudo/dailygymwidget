import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { DEFAULT_WEEKLY_SPLIT } from '../data/seedExercises';
import {
  fetchBodyWeightLogs,
  fetchCheatUsages,
  fetchExercises,
  fetchPersonalRecords,
  fetchUserProfile,
  fetchWeeklySchedule,
  fetchWorkoutLogs,
  insertBodyWeightEntry,
  insertCheatFreeze,
  insertCustomExercise,
  resetAllUserData,
  restoreFromBackup,
  saveCompletedWorkout,
  saveWeeklyScheduleDay,
  updateUserProfile,
} from '../db/database';
import { logCheckedExercisesWorkout } from '../services/checkedWorkout';
import { syncSmartNotifications } from '../services/notifications';
import {
  ActivityKey,
  BodyWeightEntry,
  CheatDayUsage,
  DayOfWeek,
  Exercise,
  MuscleGroup,
  PersonalRecord,
  StreakAnalytics,
  UserProfile,
  WeeklyScheduleDay,
  WorkoutLog,
} from '../types/models';
import { getDayOfWeek, toLocalDateString } from '../utils/dateUtils';
import { GymBackupPayload, parseBackupJSON, serializeBackupJSON, workoutLogsToCSV } from '../utils/exportData';
import { calculateStreakAnalytics, canApplyCheatFreeze } from '../utils/streakEngine';
import {
  buildWidgetSnapshot,
  DAILY_CHECKS_STORAGE_KEY,
  readDailyChecks,
  syncWidgetSnapshot,
  writeDailyChecks,
} from '../widget/widgetBridge';

const SETUP_DONE_STORAGE_KEY = '@ironpulse/setup_done_v1';

export interface ActiveDraftSet {
  id: string;
  exerciseId: string;
  exerciseName: string;
  setNumber: number;
  weight: string;
  reps: string;
  rpe: string;
  isCompleted: boolean;
  restSeconds: number;
}

export interface ActiveWorkoutSession {
  scheduleId: string | null;
  routineTitle: string;
  activityKey: ActivityKey;
  startedAt: string;
  sets: ActiveDraftSet[];
  notes: string;
}

interface GymState {
  isHydrated: boolean;
  isLoading: boolean;
  hasCompletedSetup: boolean;
  today: string;
  profile: UserProfile | null;
  exercises: Exercise[];
  weeklySchedule: WeeklyScheduleDay[];
  workoutLogs: WorkoutLog[];
  cheatUsages: CheatDayUsage[];
  personalRecords: PersonalRecord[];
  bodyWeightLogs: BodyWeightEntry[];
  analytics: StreakAnalytics;
  activeSession: ActiveWorkoutSession | null;
  lastUnlockedPRs: PersonalRecord[];
  dailyCheckedExerciseIds: string[];

  hydrate: () => Promise<void>;
  completeSetup: () => Promise<void>;
  applyRecommendedSplit: () => Promise<void>;
  toggleTodayExerciseCheck: (exerciseId: string) => Promise<void>;
  completeCheckedTodayWorkout: () => Promise<{ newPRs: PersonalRecord[] }>;
  recomputeAndSync: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  createCustomExercise: (input: {
    name: string;
    muscleGroup: MuscleGroup;
    equipment: string;
    defaultRestSeconds: number;
  }) => Promise<Exercise>;
  updateScheduleDay: (day: {
    dayOfWeek: DayOfWeek;
    routineTitle: string;
    activityKey: ActivityKey;
    isRestDay: boolean;
    exercises: Array<{
      exerciseId: string;
      targetSets: number;
      targetReps: string;
      restSeconds: number;
    }>;
  }) => Promise<void>;
  startTodayWorkout: (overrideSchedule?: WeeklyScheduleDay) => void;
  updateDraftSet: (setId: string, patch: Partial<ActiveDraftSet>) => void;
  addSetToExercise: (exerciseId: string, exerciseName: string, restSeconds: number) => void;
  addExerciseToActiveSession: (exercise: Exercise) => void;
  completeActiveWorkout: (elapsedSeconds: number, notes?: string) => Promise<{ newPRs: PersonalRecord[] }>;
  clearLastUnlockedPRs: () => void;
  discardActiveWorkout: () => void;
  freezeDayWithCheat: (dateStr?: string) => Promise<{ ok: boolean; message: string }>;
  logBodyWeight: (weight: number, notes?: string) => Promise<void>;
  exportAsJSON: () => string;
  exportAsCSV: () => string;
  importFromJSON: (raw: string) => Promise<void>;
  clearAllData: () => Promise<void>;
}

const EMPTY_ANALYTICS: StreakAnalytics = {
  overallStreakDays: 0,
  longestOverallStreakDays: 0,
  totalWorkoutsCompleted: 0,
  isTodayAtRisk: false,
  todayStatus: 'planned_rest',
  canFreezeToday: false,
  activityStreaks: [],
  cheatDays: {
    totalEarned: 1,
    totalUsed: 0,
    available: 1,
    usedThisMonth: 0,
    nextEarnInDays: 7,
    progressToNextFraction: 0,
  },
  heatmap: [],
};

function computeAnalytics(
  today: string,
  profile: UserProfile | null,
  schedules: WeeklyScheduleDay[],
  logs: WorkoutLog[],
  cheats: CheatDayUsage[]
): StreakAnalytics {
  return calculateStreakAnalytics({
    today,
    schedules,
    workoutLogs: logs,
    cheatUsages: cheats,
    cheatEarnIntervalDays: profile?.cheatEarnIntervalDays ?? 7,
    startingCheatDays: profile?.startingCheatDays ?? 1,
  });
}

export const useGymStore = create<GymState>((set, get) => ({
  isHydrated: false,
  isLoading: false,
  hasCompletedSetup: false,
  today: toLocalDateString(new Date()),
  profile: null,
  exercises: [],
  weeklySchedule: [],
  workoutLogs: [],
  cheatUsages: [],
  personalRecords: [],
  bodyWeightLogs: [],
  analytics: EMPTY_ANALYTICS,
  activeSession: null,
  lastUnlockedPRs: [],
  dailyCheckedExerciseIds: [],

  hydrate: async () => {
    set({ isLoading: true });
    try {
      const today = toLocalDateString(new Date());
      const [
        profile,
        exercises,
        weeklySchedule,
        workoutLogs,
        cheatUsages,
        personalRecords,
        bodyWeightLogs,
        setupFlag,
        dailyCheckedExerciseIds,
      ] = await Promise.all([
        fetchUserProfile(),
        fetchExercises(),
        fetchWeeklySchedule(),
        fetchWorkoutLogs(),
        fetchCheatUsages(),
        fetchPersonalRecords(),
        fetchBodyWeightLogs(),
        AsyncStorage.getItem(SETUP_DONE_STORAGE_KEY).catch(() => null),
        readDailyChecks(today),
      ]);

      const analytics = computeAnalytics(today, profile, weeklySchedule, workoutLogs, cheatUsages);

      set({
        isHydrated: true,
        isLoading: false,
        hasCompletedSetup: setupFlag === '1',
        today,
        profile,
        exercises,
        weeklySchedule,
        workoutLogs,
        cheatUsages,
        personalRecords,
        bodyWeightLogs,
        analytics,
        dailyCheckedExerciseIds,
      });

      await get().recomputeAndSync();
    } catch (err) {
      console.error('[GymStore] Hydrate failed:', err);
      set({ isLoading: false, isHydrated: true });
    }
  },

  completeSetup: async () => {
    await AsyncStorage.setItem(SETUP_DONE_STORAGE_KEY, '1').catch(() => undefined);
    set({ hasCompletedSetup: true });
  },

  applyRecommendedSplit: async () => {
    for (const day of DEFAULT_WEEKLY_SPLIT) {
      await saveWeeklyScheduleDay({
        dayOfWeek: day.dayOfWeek,
        routineTitle: day.routineTitle,
        activityKey: day.activityKey,
        isRestDay: day.isRestDay,
        exercises: day.exercises,
      });
    }
    const weeklySchedule = await fetchWeeklySchedule();
    set({ weeklySchedule });
    await get().recomputeAndSync();
  },

  toggleTodayExerciseCheck: async (exerciseId) => {
    const { today, dailyCheckedExerciseIds, weeklySchedule, analytics } = get();
    const exists = dailyCheckedExerciseIds.includes(exerciseId);
    const nextIds = exists
      ? dailyCheckedExerciseIds.filter((id) => id !== exerciseId)
      : [...dailyCheckedExerciseIds, exerciseId];
    set({ dailyCheckedExerciseIds: nextIds });
    await writeDailyChecks(today, nextIds);
    const snapshot = buildWidgetSnapshot(today, weeklySchedule, analytics, nextIds);
    await syncWidgetSnapshot(snapshot);
  },

  completeCheckedTodayWorkout: async () => {
    const { today, weeklySchedule, dailyCheckedExerciseIds, workoutLogs } = get();
    const saved = await logCheckedExercisesWorkout({
      today,
      weeklySchedule,
      checkedExerciseIds: dailyCheckedExerciseIds,
      workoutLogs,
    });
    if (!saved) return { newPRs: [] };

    const personalRecords = await fetchPersonalRecords();
    set((state) => ({
      workoutLogs: [saved.workoutLog, ...state.workoutLogs],
      personalRecords,
      dailyCheckedExerciseIds: [],
    }));
    await get().recomputeAndSync();
    return { newPRs: saved.newPRs };
  },

  recomputeAndSync: async () => {
    const state = get();
    const today = toLocalDateString(new Date());
    const analytics = computeAnalytics(
      today,
      state.profile,
      state.weeklySchedule,
      state.workoutLogs,
      state.cheatUsages
    );
    set({ today, analytics });

    const snapshot = buildWidgetSnapshot(
      today,
      state.weeklySchedule,
      analytics,
      state.dailyCheckedExerciseIds
    );
    await syncWidgetSnapshot(snapshot);

    if (state.profile) {
      await syncSmartNotifications(state.profile, state.weeklySchedule, analytics);
    }
  },

  updateProfile: async (patch) => {
    const updated = await updateUserProfile(patch);
    set({ profile: updated });
    await get().recomputeAndSync();
  },

  createCustomExercise: async (input) => {
    const created = await insertCustomExercise(input);
    set((s) => ({ exercises: [...s.exercises, created] }));
    return created;
  },

  updateScheduleDay: async (day) => {
    await saveWeeklyScheduleDay(day);
    const weeklySchedule = await fetchWeeklySchedule();
    set({ weeklySchedule });
    await get().recomputeAndSync();
  },

  startTodayWorkout: (overrideSchedule) => {
    const { today, weeklySchedule, workoutLogs } = get();
    const dow = getDayOfWeek(today);
    const targetSched =
      overrideSchedule ?? weeklySchedule.find((d) => d.dayOfWeek === dow) ?? null;

    // Pre-fill weights from the most recent completed session for each exercise
    const latestWeightByExercise = new Map<string, { weight: number; reps: number }>();
    for (const log of workoutLogs) {
      for (const s of log.sets) {
        if (s.isCompleted && !latestWeightByExercise.has(s.exerciseId)) {
          latestWeightByExercise.set(s.exerciseId, { weight: s.weight, reps: s.reps });
        }
      }
    }

    const sets: ActiveDraftSet[] = [];
    for (const re of targetSched?.exercises ?? []) {
      const prev = latestWeightByExercise.get(re.exerciseId);
      for (let i = 1; i <= re.targetSets; i++) {
        sets.push({
          id: `draft_${re.exerciseId}_${i}_${Date.now()}`,
          exerciseId: re.exerciseId,
          exerciseName: re.exerciseName,
          setNumber: i,
          weight: prev ? String(prev.weight) : '',
          reps: prev ? String(prev.reps) : re.targetReps.split('-')[0] || '10',
          rpe: '8',
          isCompleted: false,
          restSeconds: re.restSeconds,
        });
      }
    }

    set({
      activeSession: {
        scheduleId: targetSched?.id ?? null,
        routineTitle: targetSched?.routineTitle ?? 'Freestyle Workout',
        activityKey: targetSched?.activityKey ?? 'full_body',
        startedAt: new Date().toISOString(),
        sets,
        notes: '',
      },
    });
  },

  updateDraftSet: (setId, patch) => {
    set((state) => {
      if (!state.activeSession) return state;
      return {
        activeSession: {
          ...state.activeSession,
          sets: state.activeSession.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)),
        },
      };
    });
  },

  addSetToExercise: (exerciseId, exerciseName, restSeconds) => {
    set((state) => {
      if (!state.activeSession) return state;
      const existing = state.activeSession.sets.filter((s) => s.exerciseId === exerciseId);
      const last = existing[existing.length - 1];
      const nextSet: ActiveDraftSet = {
        id: `draft_${exerciseId}_${existing.length + 1}_${Date.now()}`,
        exerciseId,
        exerciseName,
        setNumber: existing.length + 1,
        weight: last?.weight ?? '',
        reps: last?.reps ?? '10',
        rpe: last?.rpe ?? '8',
        isCompleted: false,
        restSeconds,
      };
      return {
        activeSession: {
          ...state.activeSession,
          sets: [...state.activeSession.sets, nextSet],
        },
      };
    });
  },

  addExerciseToActiveSession: (exercise) => {
    set((state) => {
      const session: ActiveWorkoutSession = state.activeSession ?? {
        scheduleId: null,
        routineTitle: 'Freestyle Workout',
        activityKey: 'full_body',
        startedAt: new Date().toISOString(),
        sets: [],
        notes: '',
      };

      const newSets: ActiveDraftSet[] = [1, 2, 3].map((num) => ({
        id: `draft_${exercise.id}_${num}_${Date.now()}_${num}`,
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        setNumber: num,
        weight: '',
        reps: '10',
        rpe: '8',
        isCompleted: false,
        restSeconds: exercise.defaultRestSeconds,
      }));

      return {
        activeSession: {
          ...session,
          sets: [...session.sets, ...newSets],
        },
      };
    });
  },

  completeActiveWorkout: async (elapsedSeconds, notes = '') => {
    const { activeSession, today } = get();
    if (!activeSession) return { newPRs: [] };

    const formattedSets = activeSession.sets.map((s) => ({
      exerciseId: s.exerciseId,
      exerciseName: s.exerciseName,
      setNumber: s.setNumber,
      weight: parseFloat(s.weight) || 0,
      reps: parseInt(s.reps, 10) || 0,
      rpe: s.rpe ? parseFloat(s.rpe) || null : null,
      isCompleted: s.isCompleted,
    }));

    const { workoutLog, newPRs } = await saveCompletedWorkout({
      date: today,
      scheduleId: activeSession.scheduleId,
      routineTitle: activeSession.routineTitle,
      activityKey: activeSession.activityKey,
      startedAt: activeSession.startedAt,
      durationSeconds: elapsedSeconds,
      notes,
      sets: formattedSets,
    });

    const personalRecords = await fetchPersonalRecords();
    set((state) => ({
      workoutLogs: [workoutLog, ...state.workoutLogs],
      personalRecords,
      activeSession: null,
      lastUnlockedPRs: newPRs,
    }));

    await get().recomputeAndSync();
    return { newPRs };
  },

  clearLastUnlockedPRs: () => set({ lastUnlockedPRs: [] }),

  discardActiveWorkout: () => set({ activeSession: null }),

  freezeDayWithCheat: async (dateStr) => {
    const state = get();
    const targetDate = dateStr ?? state.today;
    const check = canApplyCheatFreeze(
      targetDate,
      state.today,
      state.analytics.cheatDays,
      state.weeklySchedule,
      state.workoutLogs,
      state.cheatUsages
    );

    if (!check.allowed) {
      return { ok: false, message: check.reason ?? 'Cannot apply cheat freeze.' };
    }

    const usage = await insertCheatFreeze(targetDate, 'Protected streak with Cheat Day');
    set((s) => ({ cheatUsages: [usage, ...s.cheatUsages] }));
    await get().recomputeAndSync();

    return {
      ok: true,
      message: `Streak protected for ${targetDate}! 1 Cheat Day spent.`,
    };
  },

  logBodyWeight: async (weight, notes = '') => {
    const { today, profile } = get();
    const entry = await insertBodyWeightEntry({
      date: today,
      weight,
      unit: profile?.weightUnit ?? 'kg',
      notes,
    });
    set((s) => ({
      bodyWeightLogs: [entry, ...s.bodyWeightLogs],
      profile: s.profile ? { ...s.profile, currentBodyWeight: weight } : s.profile,
    }));
  },

  exportAsJSON: () => {
    const s = get();
    if (!s.profile) return '{}';
    const payload: GymBackupPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      profile: s.profile,
      exercises: s.exercises,
      weeklySchedule: s.weeklySchedule,
      workoutLogs: s.workoutLogs,
      cheatUsages: s.cheatUsages,
      personalRecords: s.personalRecords,
      bodyWeightLogs: s.bodyWeightLogs,
    };
    return serializeBackupJSON(payload);
  },

  exportAsCSV: () => {
    return workoutLogsToCSV(get().workoutLogs);
  },

  importFromJSON: async (raw) => {
    const payload = parseBackupJSON(raw);
    await restoreFromBackup(payload);
    await get().hydrate();
  },

  clearAllData: async () => {
    await AsyncStorage.multiRemove([SETUP_DONE_STORAGE_KEY, DAILY_CHECKS_STORAGE_KEY]).catch(
      () => undefined
    );
    set({
      activeSession: null,
      lastUnlockedPRs: [],
      hasCompletedSetup: false,
      dailyCheckedExerciseIds: [],
    });
    await resetAllUserData();
    await get().hydrate();
  },
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_WEEKLY_SPLIT, SEED_EXERCISES } from '../data/seedExercises';
import {
  ActivityKey,
  BodyWeightEntry,
  CheatDayUsage,
  DayOfWeek,
  Exercise,
  MuscleGroup,
  PersonalRecord,
  RoutineExercise,
  UserProfile,
  WeeklyScheduleDay,
  WeightUnit,
  WorkoutLog,
  WorkoutSetLog,
} from '../types/models';
import { getMonthKey } from '../utils/dateUtils';
import { GymBackupPayload } from '../utils/exportData';
import { evaluatePersonalRecord } from '../utils/prEngine';

const WEB_DB_KEY = '@ironpulse/web_db_v1';

interface WebDbStore {
  profile: UserProfile;
  exercises: Exercise[];
  weeklySchedule: WeeklyScheduleDay[];
  workoutLogs: WorkoutLog[];
  cheatUsages: CheatDayUsage[];
  personalRecords: PersonalRecord[];
  bodyWeightLogs: BodyWeightEntry[];
}

let memoryStore: WebDbStore | null = null;

function createId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function buildSeedStore(): WebDbStore {
  const now = new Date().toISOString();

  const profile: UserProfile = {
    id: 'default_user',
    displayName: 'Athlete',
    weightUnit: 'kg',
    preferredGymTime: '18:00',
    reminderLeadMinutes: 45,
    gymReminderEnabled: true,
    streakRiskEnabled: true,
    streakRiskTime: '21:30',
    hydrationReminderEnabled: false,
    hydrationIntervalHours: 2,
    creatineReminderEnabled: true,
    creatineReminderTime: '09:00',
    cheatEarnIntervalDays: 7,
    startingCheatDays: 1,
    currentBodyWeight: 75.0,
    createdAt: now,
    updatedAt: now,
  };

  const exercises: Exercise[] = SEED_EXERCISES.map((ex) => ({
    id: ex.id,
    name: ex.name,
    muscleGroup: ex.muscleGroup,
    equipment: ex.equipment,
    defaultRestSeconds: ex.defaultRestSeconds,
    isCustom: false,
    createdAt: now,
  }));

  const exerciseMap = new Map(exercises.map((e) => [e.id, e]));

  const weeklySchedule: WeeklyScheduleDay[] = DEFAULT_WEEKLY_SPLIT.map((day) => {
    const schedId = `sched_day_${day.dayOfWeek}`;
    const routineExercises: RoutineExercise[] = day.exercises.map((item, idx) => {
      const ex = exerciseMap.get(item.exerciseId);
      return {
        id: createId('re'),
        scheduleId: schedId,
        exerciseId: item.exerciseId,
        exerciseName: ex?.name ?? item.exerciseId,
        muscleGroup: ex?.muscleGroup ?? 'full_body',
        sortOrder: idx,
        targetSets: item.targetSets,
        targetReps: item.targetReps,
        restSeconds: item.restSeconds,
      };
    });

    return {
      id: schedId,
      dayOfWeek: day.dayOfWeek,
      routineTitle: day.routineTitle,
      activityKey: day.activityKey,
      isRestDay: day.isRestDay,
      exercises: routineExercises,
      updatedAt: now,
    };
  });

  return {
    profile,
    exercises,
    weeklySchedule,
    workoutLogs: [],
    cheatUsages: [],
    personalRecords: [],
    bodyWeightLogs: [],
  };
}

async function persistStore(store: WebDbStore): Promise<void> {
  memoryStore = store;
  await AsyncStorage.setItem(WEB_DB_KEY, JSON.stringify(store));
}

async function loadStore(): Promise<WebDbStore> {
  if (memoryStore) return memoryStore;
  const raw = await AsyncStorage.getItem(WEB_DB_KEY);
  if (raw) {
    try {
      memoryStore = JSON.parse(raw) as WebDbStore;
      return memoryStore;
    } catch {
      // Fall through to re-seed if corrupted
    }
  }
  const seeded = buildSeedStore();
  await persistStore(seeded);
  return seeded;
}

export async function fetchUserProfile(): Promise<UserProfile> {
  const store = await loadStore();
  return store.profile;
}

export async function updateUserProfile(patch: Partial<UserProfile>): Promise<UserProfile> {
  const store = await loadStore();
  const merged: UserProfile = {
    ...store.profile,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  await persistStore({ ...store, profile: merged });
  return merged;
}

export async function fetchExercises(): Promise<Exercise[]> {
  const store = await loadStore();
  return [...store.exercises].sort(
    (a, b) => a.muscleGroup.localeCompare(b.muscleGroup) || a.name.localeCompare(b.name)
  );
}

export async function insertCustomExercise(input: {
  name: string;
  muscleGroup: MuscleGroup;
  equipment: string;
  defaultRestSeconds: number;
}): Promise<Exercise> {
  const store = await loadStore();
  const ex: Exercise = {
    id: createId('ex_custom'),
    name: input.name.trim(),
    muscleGroup: input.muscleGroup,
    equipment: input.equipment.trim() || 'Free Weight',
    defaultRestSeconds: input.defaultRestSeconds,
    isCustom: true,
    createdAt: new Date().toISOString(),
  };
  await persistStore({ ...store, exercises: [...store.exercises, ex] });
  return ex;
}

export async function fetchWeeklySchedule(): Promise<WeeklyScheduleDay[]> {
  const store = await loadStore();
  return [...store.weeklySchedule].sort((a, b) => a.dayOfWeek - b.dayOfWeek);
}

export async function saveWeeklyScheduleDay(day: {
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
}): Promise<void> {
  const store = await loadStore();
  const now = new Date().toISOString();
  const existing = store.weeklySchedule.find((d) => d.dayOfWeek === day.dayOfWeek);
  const schedId = existing?.id ?? `sched_day_${day.dayOfWeek}`;
  const exMap = new Map(store.exercises.map((e) => [e.id, e]));

  const nextExercises: RoutineExercise[] = day.isRestDay
    ? []
    : day.exercises.map((ex, idx) => {
        const found = exMap.get(ex.exerciseId);
        return {
          id: createId('re'),
          scheduleId: schedId,
          exerciseId: ex.exerciseId,
          exerciseName: found?.name ?? ex.exerciseId,
          muscleGroup: found?.muscleGroup ?? 'full_body',
          sortOrder: idx,
          targetSets: ex.targetSets,
          targetReps: ex.targetReps,
          restSeconds: ex.restSeconds,
        };
      });

  const updatedDay: WeeklyScheduleDay = {
    id: schedId,
    dayOfWeek: day.dayOfWeek,
    routineTitle: day.routineTitle,
    activityKey: day.activityKey,
    isRestDay: day.isRestDay,
    exercises: nextExercises,
    updatedAt: now,
  };

  const weeklySchedule = existing
    ? store.weeklySchedule.map((d) => (d.dayOfWeek === day.dayOfWeek ? updatedDay : d))
    : [...store.weeklySchedule, updatedDay];

  await persistStore({ ...store, weeklySchedule });
}

export async function fetchWorkoutLogs(): Promise<WorkoutLog[]> {
  const store = await loadStore();
  return [...store.workoutLogs].sort(
    (a, b) => b.date.localeCompare(a.date) || b.startedAt.localeCompare(a.startedAt)
  );
}

export async function saveCompletedWorkout(input: {
  date: string;
  scheduleId: string | null;
  routineTitle: string;
  activityKey: ActivityKey;
  startedAt: string;
  durationSeconds: number;
  notes: string;
  sets: Array<{
    exerciseId: string;
    exerciseName: string;
    setNumber: number;
    weight: number;
    reps: number;
    rpe: number | null;
    isCompleted: boolean;
  }>;
}): Promise<{ workoutLog: WorkoutLog; newPRs: PersonalRecord[] }> {
  const store = await loadStore();
  const now = new Date().toISOString();
  const logId = createId('wlog');

  const completedSets = input.sets.filter((s) => s.isCompleted);
  const totalVolume = completedSets.reduce((sum, s) => sum + s.weight * s.reps, 0);

  const prMap = new Map<string, PersonalRecord>(
    store.personalRecords.map((p) => [p.exerciseId, p])
  );
  const unlockedPRs = new Map<string, PersonalRecord>();

  const persistedSets: WorkoutSetLog[] = input.sets.map((s) => {
    let isPR = false;
    if (s.isCompleted && s.weight > 0 && s.reps > 0) {
      const currentPR = prMap.get(s.exerciseId);
      const check = evaluatePersonalRecord(s.weight, s.reps, currentPR);
      if (check.isWeightPR) {
        isPR = true;
        const updatedPR: PersonalRecord = {
          id: currentPR?.id ?? createId('pr'),
          exerciseId: s.exerciseId,
          exerciseName: s.exerciseName,
          maxWeight: s.weight,
          repsAtMax: s.reps,
          estimated1RM: check.estimated1RM,
          achievedAt: now,
          workoutLogId: logId,
        };
        prMap.set(s.exerciseId, updatedPR);
        unlockedPRs.set(s.exerciseId, updatedPR);
      }
    }

    return {
      id: createId('wset'),
      workoutLogId: logId,
      exerciseId: s.exerciseId,
      exerciseName: s.exerciseName,
      setNumber: s.setNumber,
      weight: s.weight,
      reps: s.reps,
      rpe: s.rpe,
      isCompleted: s.isCompleted,
      isPR,
      completedAt: now,
    };
  });

  const workoutLog: WorkoutLog = {
    id: logId,
    date: input.date,
    scheduleId: input.scheduleId,
    routineTitle: input.routineTitle,
    activityKey: input.activityKey,
    status: 'completed',
    startedAt: input.startedAt,
    completedAt: now,
    durationSeconds: input.durationSeconds,
    totalVolume,
    notes: input.notes,
    sets: persistedSets,
  };

  await persistStore({
    ...store,
    workoutLogs: [workoutLog, ...store.workoutLogs],
    personalRecords: Array.from(prMap.values()),
  });

  return {
    workoutLog,
    newPRs: Array.from(unlockedPRs.values()),
  };
}

export async function fetchCheatUsages(): Promise<CheatDayUsage[]> {
  const store = await loadStore();
  return [...store.cheatUsages].sort((a, b) => b.date.localeCompare(a.date));
}

export async function insertCheatFreeze(
  date: string,
  reason = 'Streak freeze'
): Promise<CheatDayUsage> {
  const store = await loadStore();
  const usage: CheatDayUsage = {
    id: createId('cheat'),
    date,
    monthKey: getMonthKey(date),
    reason,
    createdAt: new Date().toISOString(),
  };
  await persistStore({ ...store, cheatUsages: [usage, ...store.cheatUsages] });
  return usage;
}

export async function fetchPersonalRecords(): Promise<PersonalRecord[]> {
  const store = await loadStore();
  return [...store.personalRecords].sort((a, b) => b.achievedAt.localeCompare(a.achievedAt));
}

export async function fetchBodyWeightLogs(): Promise<BodyWeightEntry[]> {
  const store = await loadStore();
  return [...store.bodyWeightLogs].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  );
}

export async function insertBodyWeightEntry(input: {
  date: string;
  weight: number;
  unit: WeightUnit;
  notes?: string;
}): Promise<BodyWeightEntry> {
  const store = await loadStore();
  const now = new Date().toISOString();
  const entry: BodyWeightEntry = {
    id: createId('bw'),
    date: input.date,
    weight: input.weight,
    unit: input.unit,
    notes: input.notes ?? '',
    createdAt: now,
  };
  await persistStore({
    ...store,
    bodyWeightLogs: [entry, ...store.bodyWeightLogs],
    profile: {
      ...store.profile,
      currentBodyWeight: input.weight,
      updatedAt: now,
    },
  });
  return entry;
}

export async function resetAllUserData(): Promise<void> {
  const seeded = buildSeedStore();
  await persistStore(seeded);
}

export async function restoreFromBackup(payload: GymBackupPayload): Promise<void> {
  await persistStore({
    profile: payload.profile,
    exercises: payload.exercises,
    weeklySchedule: payload.weeklySchedule,
    workoutLogs: payload.workoutLogs,
    cheatUsages: payload.cheatUsages,
    personalRecords: payload.personalRecords,
    bodyWeightLogs: payload.bodyWeightLogs,
  });
}

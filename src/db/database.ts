import * as SQLite from 'expo-sqlite';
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
import { SCHEMA_SQL } from './schema';

const DB_NAME = 'ironpulse_gym.db';

let dbInstance: SQLite.SQLiteDatabase | null = null;

function createId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) return dbInstance;
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  await db.execAsync(SCHEMA_SQL);
  await ensureSeedData(db);
  dbInstance = db;
  return db;
}

async function ensureSeedData(db: SQLite.SQLiteDatabase): Promise<void> {
  const now = new Date().toISOString();

  const existingProfile = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM user_profile LIMIT 1'
  );
  if (!existingProfile) {
    await db.runAsync(
      `INSERT INTO user_profile (
        id, display_name, weight_unit, preferred_gym_time, reminder_lead_minutes,
        gym_reminder_enabled, streak_risk_enabled, streak_risk_time,
        hydration_reminder_enabled, hydration_interval_hours,
        creatine_reminder_enabled, creatine_reminder_time,
        cheat_earn_interval_days, starting_cheat_days, current_body_weight,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['default_user', 'Athlete', 'kg', '18:00', 45, 1, 1, '21:30', 0, 2, 1, '09:00', 7, 1, 75.0, now, now]
    );
  }

  const exerciseCount = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM exercises'
  );
  if (!exerciseCount || exerciseCount.count === 0) {
    for (const ex of SEED_EXERCISES) {
      await db.runAsync(
        `INSERT INTO exercises (id, name, muscle_group, equipment, default_rest_seconds, is_custom, created_at)
         VALUES (?, ?, ?, ?, ?, 0, ?)`,
        [ex.id, ex.name, ex.muscleGroup, ex.equipment, ex.defaultRestSeconds, now]
      );
    }
  }

  const schedCount = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM weekly_schedules'
  );
  if (!schedCount || schedCount.count === 0) {
    for (const day of DEFAULT_WEEKLY_SPLIT) {
      const schedId = `sched_day_${day.dayOfWeek}`;
      await db.runAsync(
        `INSERT INTO weekly_schedules (id, day_of_week, routine_title, activity_key, is_rest_day, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [schedId, day.dayOfWeek, day.routineTitle, day.activityKey, day.isRestDay ? 1 : 0, now]
      );

      for (let idx = 0; idx < day.exercises.length; idx++) {
        const item = day.exercises[idx];
        await db.runAsync(
          `INSERT INTO routine_exercises (id, schedule_id, exercise_id, sort_order, target_sets, target_reps, rest_seconds)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            createId('re'),
            schedId,
            item.exerciseId,
            idx,
            item.targetSets,
            item.targetReps,
            item.restSeconds,
          ]
        );
      }
    }
  }
}

export async function fetchUserProfile(): Promise<UserProfile> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<Record<string, unknown>>(
    'SELECT * FROM user_profile LIMIT 1'
  );
  if (!row) throw new Error('User profile missing after seed.');
  return {
    id: String(row.id),
    displayName: String(row.display_name),
    weightUnit: row.weight_unit as WeightUnit,
    preferredGymTime: String(row.preferred_gym_time),
    reminderLeadMinutes: Number(row.reminder_lead_minutes),
    gymReminderEnabled: Boolean(row.gym_reminder_enabled),
    streakRiskEnabled: Boolean(row.streak_risk_enabled),
    streakRiskTime: String(row.streak_risk_time),
    hydrationReminderEnabled: Boolean(row.hydration_reminder_enabled),
    hydrationIntervalHours: Number(row.hydration_interval_hours),
    creatineReminderEnabled: Boolean(row.creatine_reminder_enabled),
    creatineReminderTime: String(row.creatine_reminder_time),
    cheatEarnIntervalDays: Number(row.cheat_earn_interval_days),
    startingCheatDays: Number(row.starting_cheat_days),
    currentBodyWeight: row.current_body_weight !== null ? Number(row.current_body_weight) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function updateUserProfile(patch: Partial<UserProfile>): Promise<UserProfile> {
  const db = await getDatabase();
  const current = await fetchUserProfile();
  const merged: UserProfile = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  await db.runAsync(
    `UPDATE user_profile SET
      display_name = ?, weight_unit = ?, preferred_gym_time = ?, reminder_lead_minutes = ?,
      gym_reminder_enabled = ?, streak_risk_enabled = ?, streak_risk_time = ?,
      hydration_reminder_enabled = ?, hydration_interval_hours = ?,
      creatine_reminder_enabled = ?, creatine_reminder_time = ?,
      cheat_earn_interval_days = ?, starting_cheat_days = ?, current_body_weight = ?,
      updated_at = ?
     WHERE id = ?`,
    [
      merged.displayName,
      merged.weightUnit,
      merged.preferredGymTime,
      merged.reminderLeadMinutes,
      merged.gymReminderEnabled ? 1 : 0,
      merged.streakRiskEnabled ? 1 : 0,
      merged.streakRiskTime,
      merged.hydrationReminderEnabled ? 1 : 0,
      merged.hydrationIntervalHours,
      merged.creatineReminderEnabled ? 1 : 0,
      merged.creatineReminderTime,
      merged.cheatEarnIntervalDays,
      merged.startingCheatDays,
      merged.currentBodyWeight,
      merged.updatedAt,
      merged.id,
    ]
  );

  return merged;
}

export async function fetchExercises(): Promise<Exercise[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<Record<string, unknown>>(
    'SELECT * FROM exercises ORDER BY muscle_group ASC, name ASC'
  );
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    muscleGroup: r.muscle_group as MuscleGroup,
    equipment: String(r.equipment),
    defaultRestSeconds: Number(r.default_rest_seconds),
    isCustom: Boolean(r.is_custom),
    createdAt: String(r.created_at),
  }));
}

export async function insertCustomExercise(input: {
  name: string;
  muscleGroup: MuscleGroup;
  equipment: string;
  defaultRestSeconds: number;
}): Promise<Exercise> {
  const db = await getDatabase();
  const ex: Exercise = {
    id: createId('ex_custom'),
    name: input.name.trim(),
    muscleGroup: input.muscleGroup,
    equipment: input.equipment.trim() || 'Free Weight',
    defaultRestSeconds: input.defaultRestSeconds,
    isCustom: true,
    createdAt: new Date().toISOString(),
  };

  await db.runAsync(
    `INSERT INTO exercises (id, name, muscle_group, equipment, default_rest_seconds, is_custom, created_at)
     VALUES (?, ?, ?, ?, ?, 1, ?)`,
    [ex.id, ex.name, ex.muscleGroup, ex.equipment, ex.defaultRestSeconds, ex.createdAt]
  );
  return ex;
}

export async function fetchWeeklySchedule(): Promise<WeeklyScheduleDay[]> {
  const db = await getDatabase();
  const dayRows = await db.getAllAsync<Record<string, unknown>>(
    'SELECT * FROM weekly_schedules ORDER BY day_of_week ASC'
  );
  const routineRows = await db.getAllAsync<Record<string, unknown>>(
    `SELECT re.*, e.name as exercise_name, e.muscle_group as muscle_group
     FROM routine_exercises re
     JOIN exercises e ON e.id = re.exercise_id
     ORDER BY re.sort_order ASC`
  );

  const bySchedule = new Map<string, RoutineExercise[]>();
  for (const r of routineRows) {
    const schedId = String(r.schedule_id);
    const list = bySchedule.get(schedId) ?? [];
    list.push({
      id: String(r.id),
      scheduleId: schedId,
      exerciseId: String(r.exercise_id),
      exerciseName: String(r.exercise_name),
      muscleGroup: r.muscle_group as MuscleGroup,
      sortOrder: Number(r.sort_order),
      targetSets: Number(r.target_sets),
      targetReps: String(r.target_reps),
      restSeconds: Number(r.rest_seconds),
    });
    bySchedule.set(schedId, list);
  }

  return dayRows.map((d) => {
    const id = String(d.id);
    return {
      id,
      dayOfWeek: Number(d.day_of_week) as DayOfWeek,
      routineTitle: String(d.routine_title),
      activityKey: d.activity_key as ActivityKey,
      isRestDay: Boolean(d.is_rest_day),
      exercises: bySchedule.get(id) ?? [],
      updatedAt: String(d.updated_at),
    };
  });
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
  const db = await getDatabase();
  const now = new Date().toISOString();
  const existing = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM weekly_schedules WHERE day_of_week = ?',
    [day.dayOfWeek]
  );
  const schedId = existing?.id ?? `sched_day_${day.dayOfWeek}`;

  if (existing) {
    await db.runAsync(
      `UPDATE weekly_schedules SET routine_title = ?, activity_key = ?, is_rest_day = ?, updated_at = ? WHERE id = ?`,
      [day.routineTitle, day.activityKey, day.isRestDay ? 1 : 0, now, schedId]
    );
  } else {
    await db.runAsync(
      `INSERT INTO weekly_schedules (id, day_of_week, routine_title, activity_key, is_rest_day, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [schedId, day.dayOfWeek, day.routineTitle, day.activityKey, day.isRestDay ? 1 : 0, now]
    );
  }

  await db.runAsync('DELETE FROM routine_exercises WHERE schedule_id = ?', [schedId]);

  if (!day.isRestDay) {
    for (let i = 0; i < day.exercises.length; i++) {
      const ex = day.exercises[i];
      await db.runAsync(
        `INSERT INTO routine_exercises (id, schedule_id, exercise_id, sort_order, target_sets, target_reps, rest_seconds)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [createId('re'), schedId, ex.exerciseId, i, ex.targetSets, ex.targetReps, ex.restSeconds]
      );
    }
  }
}

export async function fetchWorkoutLogs(): Promise<WorkoutLog[]> {
  const db = await getDatabase();
  const logRows = await db.getAllAsync<Record<string, unknown>>(
    'SELECT * FROM workout_logs ORDER BY date DESC, started_at DESC'
  );
  const setRows = await db.getAllAsync<Record<string, unknown>>(
    'SELECT * FROM workout_sets ORDER BY set_number ASC, completed_at ASC'
  );

  const setsByLog = new Map<string, WorkoutSetLog[]>();
  for (const s of setRows) {
    const logId = String(s.workout_log_id);
    const list = setsByLog.get(logId) ?? [];
    list.push({
      id: String(s.id),
      workoutLogId: logId,
      exerciseId: String(s.exercise_id),
      exerciseName: String(s.exercise_name),
      setNumber: Number(s.set_number),
      weight: Number(s.weight),
      reps: Number(s.reps),
      rpe: s.rpe !== null ? Number(s.rpe) : null,
      isCompleted: Boolean(s.is_completed),
      isPR: Boolean(s.is_pr),
      completedAt: String(s.completed_at),
    });
    setsByLog.set(logId, list);
  }

  return logRows.map((l) => {
    const id = String(l.id);
    return {
      id,
      date: String(l.date),
      scheduleId: l.schedule_id ? String(l.schedule_id) : null,
      routineTitle: String(l.routine_title),
      activityKey: l.activity_key as ActivityKey,
      status: l.status as 'in_progress' | 'completed',
      startedAt: String(l.started_at),
      completedAt: l.completed_at ? String(l.completed_at) : null,
      durationSeconds: Number(l.duration_seconds),
      totalVolume: Number(l.total_volume),
      notes: String(l.notes ?? ''),
      sets: setsByLog.get(id) ?? [],
    };
  });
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
  const db = await getDatabase();
  const now = new Date().toISOString();
  const logId = createId('wlog');

  const completedSets = input.sets.filter((s) => s.isCompleted);
  const totalVolume = completedSets.reduce((sum, s) => sum + s.weight * s.reps, 0);

  const existingPRs = await fetchPersonalRecords();
  const prMap = new Map<string, PersonalRecord>(existingPRs.map((p) => [p.exerciseId, p]));
  const unlockedPRs = new Map<string, PersonalRecord>();

  const persistedSets: WorkoutSetLog[] = [];

  await db.runAsync(
    `INSERT INTO workout_logs (id, date, schedule_id, routine_title, activity_key, status, started_at, completed_at, duration_seconds, total_volume, notes)
     VALUES (?, ?, ?, ?, ?, 'completed', ?, ?, ?, ?, ?)`,
    [
      logId,
      input.date,
      input.scheduleId,
      input.routineTitle,
      input.activityKey,
      input.startedAt,
      now,
      input.durationSeconds,
      totalVolume,
      input.notes,
    ]
  );

  for (const s of input.sets) {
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

        await db.runAsync(
          `INSERT INTO personal_records (id, exercise_id, exercise_name, max_weight, reps_at_max, estimated_1rm, achieved_at, workout_log_id)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(exercise_id) DO UPDATE SET
             max_weight = excluded.max_weight,
             reps_at_max = excluded.reps_at_max,
             estimated_1rm = excluded.estimated_1rm,
             achieved_at = excluded.achieved_at,
             workout_log_id = excluded.workout_log_id`,
          [
            updatedPR.id,
            updatedPR.exerciseId,
            updatedPR.exerciseName,
            updatedPR.maxWeight,
            updatedPR.repsAtMax,
            updatedPR.estimated1RM,
            updatedPR.achievedAt,
            updatedPR.workoutLogId,
          ]
        );
      }
    }

    const setId = createId('wset');
    await db.runAsync(
      `INSERT INTO workout_sets (id, workout_log_id, exercise_id, exercise_name, set_number, weight, reps, rpe, is_completed, is_pr, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        setId,
        logId,
        s.exerciseId,
        s.exerciseName,
        s.setNumber,
        s.weight,
        s.reps,
        s.rpe,
        s.isCompleted ? 1 : 0,
        isPR ? 1 : 0,
        now,
      ]
    );

    persistedSets.push({
      id: setId,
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
    });
  }

  return {
    workoutLog: {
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
    },
    newPRs: Array.from(unlockedPRs.values()),
  };
}

export async function fetchCheatUsages(): Promise<CheatDayUsage[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<Record<string, unknown>>(
    'SELECT * FROM cheat_day_usages ORDER BY date DESC'
  );
  return rows.map((r) => ({
    id: String(r.id),
    date: String(r.date),
    monthKey: String(r.month_key),
    reason: String(r.reason),
    createdAt: String(r.created_at),
  }));
}

export async function insertCheatFreeze(date: string, reason = 'Streak freeze'): Promise<CheatDayUsage> {
  const db = await getDatabase();
  const usage: CheatDayUsage = {
    id: createId('cheat'),
    date,
    monthKey: getMonthKey(date),
    reason,
    createdAt: new Date().toISOString(),
  };
  await db.runAsync(
    `INSERT INTO cheat_day_usages (id, date, month_key, reason, created_at) VALUES (?, ?, ?, ?, ?)`,
    [usage.id, usage.date, usage.monthKey, usage.reason, usage.createdAt]
  );
  return usage;
}

export async function fetchPersonalRecords(): Promise<PersonalRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<Record<string, unknown>>(
    'SELECT * FROM personal_records ORDER BY achieved_at DESC'
  );
  return rows.map((r) => ({
    id: String(r.id),
    exerciseId: String(r.exercise_id),
    exerciseName: String(r.exercise_name),
    maxWeight: Number(r.max_weight),
    repsAtMax: Number(r.reps_at_max),
    estimated1RM: Number(r.estimated_1rm),
    achievedAt: String(r.achieved_at),
    workoutLogId: String(r.workout_log_id),
  }));
}

export async function fetchBodyWeightLogs(): Promise<BodyWeightEntry[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<Record<string, unknown>>(
    'SELECT * FROM body_weight_logs ORDER BY date DESC, created_at DESC'
  );
  return rows.map((r) => ({
    id: String(r.id),
    date: String(r.date),
    weight: Number(r.weight),
    unit: r.unit as WeightUnit,
    notes: String(r.notes ?? ''),
    createdAt: String(r.created_at),
  }));
}

export async function insertBodyWeightEntry(input: {
  date: string;
  weight: number;
  unit: WeightUnit;
  notes?: string;
}): Promise<BodyWeightEntry> {
  const db = await getDatabase();
  const entry: BodyWeightEntry = {
    id: createId('bw'),
    date: input.date,
    weight: input.weight,
    unit: input.unit,
    notes: input.notes ?? '',
    createdAt: new Date().toISOString(),
  };

  await db.runAsync(
    `INSERT INTO body_weight_logs (id, date, weight, unit, notes, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
    [entry.id, entry.date, entry.weight, entry.unit, entry.notes, entry.createdAt]
  );
  await db.runAsync('UPDATE user_profile SET current_body_weight = ?, updated_at = ?', [
    input.weight,
    entry.createdAt,
  ]);
  return entry;
}

async function clearAllTables(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    DELETE FROM workout_sets;
    DELETE FROM workout_logs;
    DELETE FROM routine_exercises;
    DELETE FROM weekly_schedules;
    DELETE FROM exercises;
    DELETE FROM cheat_day_usages;
    DELETE FROM personal_records;
    DELETE FROM body_weight_logs;
    DELETE FROM user_profile;
  `);
}

export async function resetAllUserData(): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await clearAllTables(db);
    await ensureSeedData(db);
  });
}

export async function restoreFromBackup(payload: GymBackupPayload): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await clearAllTables(db);

    const p = payload.profile;
    await db.runAsync(
      `INSERT INTO user_profile (
        id, display_name, weight_unit, preferred_gym_time, reminder_lead_minutes,
        gym_reminder_enabled, streak_risk_enabled, streak_risk_time,
        hydration_reminder_enabled, hydration_interval_hours,
        creatine_reminder_enabled, creatine_reminder_time,
        cheat_earn_interval_days, starting_cheat_days, current_body_weight,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        p.id,
        p.displayName,
        p.weightUnit,
        p.preferredGymTime,
        p.reminderLeadMinutes,
        p.gymReminderEnabled ? 1 : 0,
        p.streakRiskEnabled ? 1 : 0,
        p.streakRiskTime,
        p.hydrationReminderEnabled ? 1 : 0,
        p.hydrationIntervalHours,
        p.creatineReminderEnabled ? 1 : 0,
        p.creatineReminderTime,
        p.cheatEarnIntervalDays,
        p.startingCheatDays,
        p.currentBodyWeight,
        p.createdAt,
        p.updatedAt,
      ]
    );

    for (const ex of payload.exercises) {
      await db.runAsync(
        `INSERT INTO exercises (id, name, muscle_group, equipment, default_rest_seconds, is_custom, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [ex.id, ex.name, ex.muscleGroup, ex.equipment, ex.defaultRestSeconds, ex.isCustom ? 1 : 0, ex.createdAt]
      );
    }

    for (const day of payload.weeklySchedule) {
      await db.runAsync(
        `INSERT INTO weekly_schedules (id, day_of_week, routine_title, activity_key, is_rest_day, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [day.id, day.dayOfWeek, day.routineTitle, day.activityKey, day.isRestDay ? 1 : 0, day.updatedAt]
      );
      for (const re of day.exercises) {
        await db.runAsync(
          `INSERT INTO routine_exercises (id, schedule_id, exercise_id, sort_order, target_sets, target_reps, rest_seconds)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [re.id, day.id, re.exerciseId, re.sortOrder, re.targetSets, re.targetReps, re.restSeconds]
        );
      }
    }

    for (const log of payload.workoutLogs) {
      await db.runAsync(
        `INSERT INTO workout_logs (id, date, schedule_id, routine_title, activity_key, status, started_at, completed_at, duration_seconds, total_volume, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          log.id,
          log.date,
          log.scheduleId,
          log.routineTitle,
          log.activityKey,
          log.status,
          log.startedAt,
          log.completedAt,
          log.durationSeconds,
          log.totalVolume,
          log.notes,
        ]
      );
      for (const s of log.sets) {
        await db.runAsync(
          `INSERT INTO workout_sets (id, workout_log_id, exercise_id, exercise_name, set_number, weight, reps, rpe, is_completed, is_pr, completed_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            s.id,
            log.id,
            s.exerciseId,
            s.exerciseName,
            s.setNumber,
            s.weight,
            s.reps,
            s.rpe,
            s.isCompleted ? 1 : 0,
            s.isPR ? 1 : 0,
            s.completedAt,
          ]
        );
      }
    }

    for (const c of payload.cheatUsages) {
      await db.runAsync(
        `INSERT INTO cheat_day_usages (id, date, month_key, reason, created_at) VALUES (?, ?, ?, ?, ?)`,
        [c.id, c.date, c.monthKey, c.reason, c.createdAt]
      );
    }

    for (const pr of payload.personalRecords) {
      await db.runAsync(
        `INSERT INTO personal_records (id, exercise_id, exercise_name, max_weight, reps_at_max, estimated_1rm, achieved_at, workout_log_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [pr.id, pr.exerciseId, pr.exerciseName, pr.maxWeight, pr.repsAtMax, pr.estimated1RM, pr.achievedAt, pr.workoutLogId]
      );
    }

    for (const bw of payload.bodyWeightLogs) {
      await db.runAsync(
        `INSERT INTO body_weight_logs (id, date, weight, unit, notes, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
        [bw.id, bw.date, bw.weight, bw.unit, bw.notes, bw.createdAt]
      );
    }
  });
}

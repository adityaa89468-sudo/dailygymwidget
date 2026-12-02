import { saveCompletedWorkout } from '../db/database';
import { PersonalRecord, WeeklyScheduleDay, WorkoutLog } from '../types/models';
import { getDayOfWeek } from '../utils/dateUtils';
import { writeDailyChecks } from '../widget/widgetBridge';

/**
 * Logs a completed workout for `today` from ticked exercise IDs.
 * Shared by both the in-app Today checklist and the Android Home Screen Widget.
 */
export async function logCheckedExercisesWorkout(params: {
  today: string;
  weeklySchedule: WeeklyScheduleDay[];
  checkedExerciseIds: string[];
  workoutLogs: WorkoutLog[];
}): Promise<{ workoutLog: WorkoutLog; newPRs: PersonalRecord[] } | null> {
  const { today, weeklySchedule, checkedExerciseIds, workoutLogs } = params;
  const dow = getDayOfWeek(today);
  const todaySched = weeklySchedule.find((d) => d.dayOfWeek === dow) ?? null;
  if (!todaySched) return null;

  const checkedExercises = todaySched.exercises.filter((ex) =>
    checkedExerciseIds.includes(ex.exerciseId)
  );
  if (checkedExercises.length === 0) return null;

  const latestWeightByExercise = new Map<string, number>();
  for (const log of workoutLogs) {
    for (const s of log.sets) {
      if (s.isCompleted && s.weight > 0 && !latestWeightByExercise.has(s.exerciseId)) {
        latestWeightByExercise.set(s.exerciseId, s.weight);
      }
    }
  }

  const sets: Array<{
    exerciseId: string;
    exerciseName: string;
    setNumber: number;
    weight: number;
    reps: number;
    rpe: number | null;
    isCompleted: boolean;
  }> = [];

  for (const ex of checkedExercises) {
    const weight = latestWeightByExercise.get(ex.exerciseId) ?? 0;
    const reps = parseInt(ex.targetReps, 10) || 10;
    for (let i = 1; i <= ex.targetSets; i++) {
      sets.push({
        exerciseId: ex.exerciseId,
        exerciseName: ex.exerciseName,
        setNumber: i,
        weight,
        reps,
        rpe: null,
        isCompleted: true,
      });
    }
  }

  const now = new Date().toISOString();
  const result = await saveCompletedWorkout({
    date: today,
    scheduleId: todaySched.id,
    routineTitle: todaySched.routineTitle,
    activityKey: todaySched.activityKey,
    startedAt: now,
    durationSeconds: Math.max(600, checkedExercises.length * 420),
    notes: '',
    sets,
  });

  await writeDailyChecks(today, []);
  return result;
}

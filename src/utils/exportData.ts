import {
  BodyWeightEntry,
  CheatDayUsage,
  Exercise,
  PersonalRecord,
  UserProfile,
  WeeklyScheduleDay,
  WorkoutLog,
} from '../types/models';

export interface GymBackupPayload {
  version: 1;
  exportedAt: string;
  profile: UserProfile;
  exercises: Exercise[];
  weeklySchedule: WeeklyScheduleDay[];
  workoutLogs: WorkoutLog[];
  cheatUsages: CheatDayUsage[];
  personalRecords: PersonalRecord[];
  bodyWeightLogs: BodyWeightEntry[];
}

export function serializeBackupJSON(payload: GymBackupPayload): string {
  return JSON.stringify(payload, null, 2);
}

export function parseBackupJSON(raw: string): GymBackupPayload {
  const parsed = JSON.parse(raw) as Partial<GymBackupPayload>;
  if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.workoutLogs)) {
    throw new Error('Invalid GymPulse backup JSON format.');
  }
  return parsed as GymBackupPayload;
}

export function workoutLogsToCSV(logs: WorkoutLog[]): string {
  const headers = [
    'date',
    'routine_title',
    'activity_key',
    'status',
    'duration_seconds',
    'total_volume',
    'exercise_name',
    'set_number',
    'weight',
    'reps',
    'rpe',
    'is_pr',
  ];
  const rows: string[] = [headers.join(',')];

  const escapeCsv = (val: string | number | boolean | null): string => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  for (const log of logs) {
    if (log.sets.length === 0) {
      rows.push(
        [
          log.date,
          log.routineTitle,
          log.activityKey,
          log.status,
          log.durationSeconds,
          log.totalVolume,
          '',
          '',
          '',
          '',
          '',
          '',
        ]
          .map(escapeCsv)
          .join(',')
      );
      continue;
    }

    for (const set of log.sets) {
      rows.push(
        [
          log.date,
          log.routineTitle,
          log.activityKey,
          log.status,
          log.durationSeconds,
          log.totalVolume,
          set.exerciseName,
          set.setNumber,
          set.weight,
          set.reps,
          set.rpe,
          set.isPR,
        ]
          .map(escapeCsv)
          .join(',')
      );
    }
  }

  return rows.join('\n');
}

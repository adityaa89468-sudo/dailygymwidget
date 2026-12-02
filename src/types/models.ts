export type WeightUnit = 'kg' | 'lbs';

export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Sun ... 6 = Sat

export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'legs'
  | 'arms'
  | 'core'
  | 'cardio'
  | 'full_body';

export type ActivityKey =
  | 'push'
  | 'pull'
  | 'legs'
  | 'upper'
  | 'lower'
  | 'cardio'
  | 'full_body'
  | 'rest';

export type DayOutcomeStatus =
  | 'completed'
  | 'cheat_freeze'
  | 'planned_rest'
  | 'missed'
  | 'scheduled_pending'
  | 'future';

export interface UserProfile {
  id: string;
  displayName: string;
  weightUnit: WeightUnit;
  preferredGymTime: string; // "HH:MM" 24h format, e.g. "18:00"
  reminderLeadMinutes: number; // 30-60 minutes before preferredGymTime
  gymReminderEnabled: boolean;
  streakRiskEnabled: boolean;
  streakRiskTime: string; // "HH:MM", e.g. "21:30"
  hydrationReminderEnabled: boolean;
  hydrationIntervalHours: number;
  creatineReminderEnabled: boolean;
  creatineReminderTime: string; // "HH:MM", e.g. "09:00"
  cheatEarnIntervalDays: number; // Default 7 (1 cheat day per 7-day overall streak)
  startingCheatDays: number; // Base cheat day buffer (e.g., 1)
  currentBodyWeight: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  equipment: string;
  defaultRestSeconds: number;
  isCustom: boolean;
  createdAt: string;
}

export interface RoutineExercise {
  id: string;
  scheduleId: string;
  exerciseId: string;
  exerciseName: string;
  muscleGroup: MuscleGroup;
  sortOrder: number;
  targetSets: number;
  targetReps: string; // e.g. "8-12" or "5"
  restSeconds: number;
}

export interface WeeklyScheduleDay {
  id: string;
  dayOfWeek: DayOfWeek;
  routineTitle: string;
  activityKey: ActivityKey;
  isRestDay: boolean;
  exercises: RoutineExercise[];
  updatedAt: string;
}

export interface WorkoutSetLog {
  id: string;
  workoutLogId: string;
  exerciseId: string;
  exerciseName: string;
  setNumber: number;
  weight: number;
  reps: number;
  rpe: number | null; // 1-10
  isCompleted: boolean;
  isPR: boolean;
  completedAt: string;
}

export interface WorkoutLog {
  id: string;
  date: string; // "YYYY-MM-DD" local calendar date
  scheduleId: string | null;
  routineTitle: string;
  activityKey: ActivityKey;
  status: 'in_progress' | 'completed';
  startedAt: string;
  completedAt: string | null;
  durationSeconds: number;
  totalVolume: number; // sum(weight * reps) for completed sets
  notes: string;
  sets: WorkoutSetLog[];
}

export interface CheatDayUsage {
  id: string;
  date: string; // "YYYY-MM-DD" day protected by cheat freeze
  monthKey: string; // "YYYY-MM"
  reason: string;
  createdAt: string;
}

export interface PersonalRecord {
  id: string;
  exerciseId: string;
  exerciseName: string;
  maxWeight: number;
  repsAtMax: number;
  estimated1RM: number;
  achievedAt: string;
  workoutLogId: string;
}

export interface BodyWeightEntry {
  id: string;
  date: string; // "YYYY-MM-DD"
  weight: number;
  unit: WeightUnit;
  notes: string;
  createdAt: string;
}

export interface ActivityStreakInfo {
  activityKey: ActivityKey;
  label: string;
  currentWeeks: number;
  currentSessions: number;
  longestSessions: number;
  lastCompletedDate: string | null;
}

export interface CheatDaySummary {
  totalEarned: number;
  totalUsed: number;
  available: number;
  usedThisMonth: number;
  nextEarnInDays: number;
  progressToNextFraction: number; // 0..1
}

export interface HeatmapCell {
  date: string; // "YYYY-MM-DD"
  status: DayOutcomeStatus;
  routineTitle: string;
  totalVolume: number;
}

export interface StreakAnalytics {
  overallStreakDays: number;
  longestOverallStreakDays: number;
  totalWorkoutsCompleted: number;
  isTodayAtRisk: boolean;
  todayStatus: DayOutcomeStatus;
  canFreezeToday: boolean;
  activityStreaks: ActivityStreakInfo[];
  cheatDays: CheatDaySummary;
  heatmap: HeatmapCell[];
}

export interface WidgetSnapshot {
  date: string;
  dayName: string;
  routineTitle: string;
  activityKey: ActivityKey;
  isRestDay: boolean;
  isCompleted: boolean;
  isCheatFrozen: boolean;
  topExercises: Array<{
    exerciseId: string;
    name: string;
    target: string;
    isChecked: boolean;
  }>;
  overallStreakDays: number;
  availableCheatDays: number;
  deepLinkUrl: string;
  updatedAt: string;
}

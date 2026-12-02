export const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS user_profile (
  id TEXT PRIMARY KEY NOT NULL,
  display_name TEXT NOT NULL DEFAULT 'Athlete',
  weight_unit TEXT NOT NULL DEFAULT 'kg',
  preferred_gym_time TEXT NOT NULL DEFAULT '18:00',
  reminder_lead_minutes INTEGER NOT NULL DEFAULT 45,
  gym_reminder_enabled INTEGER NOT NULL DEFAULT 1,
  streak_risk_enabled INTEGER NOT NULL DEFAULT 1,
  streak_risk_time TEXT NOT NULL DEFAULT '21:30',
  hydration_reminder_enabled INTEGER NOT NULL DEFAULT 0,
  hydration_interval_hours INTEGER NOT NULL DEFAULT 2,
  creatine_reminder_enabled INTEGER NOT NULL DEFAULT 1,
  creatine_reminder_time TEXT NOT NULL DEFAULT '09:00',
  cheat_earn_interval_days INTEGER NOT NULL DEFAULT 7,
  starting_cheat_days INTEGER NOT NULL DEFAULT 1,
  current_body_weight REAL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS exercises (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  muscle_group TEXT NOT NULL,
  equipment TEXT NOT NULL,
  default_rest_seconds INTEGER NOT NULL DEFAULT 90,
  is_custom INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS weekly_schedules (
  id TEXT PRIMARY KEY NOT NULL,
  day_of_week INTEGER NOT NULL UNIQUE,
  routine_title TEXT NOT NULL,
  activity_key TEXT NOT NULL,
  is_rest_day INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS routine_exercises (
  id TEXT PRIMARY KEY NOT NULL,
  schedule_id TEXT NOT NULL,
  exercise_id TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  target_sets INTEGER NOT NULL DEFAULT 3,
  target_reps TEXT NOT NULL DEFAULT '8-12',
  rest_seconds INTEGER NOT NULL DEFAULT 90,
  FOREIGN KEY (schedule_id) REFERENCES weekly_schedules(id) ON DELETE CASCADE,
  FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS workout_logs (
  id TEXT PRIMARY KEY NOT NULL,
  date TEXT NOT NULL,
  schedule_id TEXT,
  routine_title TEXT NOT NULL,
  activity_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'in_progress',
  started_at TEXT NOT NULL,
  completed_at TEXT,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  total_volume REAL NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_workout_logs_date ON workout_logs(date);

CREATE TABLE IF NOT EXISTS workout_sets (
  id TEXT PRIMARY KEY NOT NULL,
  workout_log_id TEXT NOT NULL,
  exercise_id TEXT NOT NULL,
  exercise_name TEXT NOT NULL,
  set_number INTEGER NOT NULL,
  weight REAL NOT NULL,
  reps INTEGER NOT NULL,
  rpe REAL,
  is_completed INTEGER NOT NULL DEFAULT 0,
  is_pr INTEGER NOT NULL DEFAULT 0,
  completed_at TEXT NOT NULL,
  FOREIGN KEY (workout_log_id) REFERENCES workout_logs(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_workout_sets_log ON workout_sets(workout_log_id);
CREATE INDEX IF NOT EXISTS idx_workout_sets_exercise ON workout_sets(exercise_id);

CREATE TABLE IF NOT EXISTS cheat_day_usages (
  id TEXT PRIMARY KEY NOT NULL,
  date TEXT NOT NULL UNIQUE,
  month_key TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT 'Streak freeze',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS personal_records (
  id TEXT PRIMARY KEY NOT NULL,
  exercise_id TEXT NOT NULL UNIQUE,
  exercise_name TEXT NOT NULL,
  max_weight REAL NOT NULL,
  reps_at_max INTEGER NOT NULL,
  estimated_1rm REAL NOT NULL,
  achieved_at TEXT NOT NULL,
  workout_log_id TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS body_weight_logs (
  id TEXT PRIMARY KEY NOT NULL,
  date TEXT NOT NULL,
  weight REAL NOT NULL,
  unit TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
`;

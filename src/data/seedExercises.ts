import { ActivityKey, DayOfWeek, MuscleGroup } from '../types/models';

export interface SeedExercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  equipment: string;
  defaultRestSeconds: number;
}

export const SEED_EXERCISES: SeedExercise[] = [
  // Chest
  { id: 'ex_bench_press', name: 'Barbell Bench Press', muscleGroup: 'chest', equipment: 'Barbell', defaultRestSeconds: 120 },
  { id: 'ex_incline_db', name: 'Incline Dumbbell Press', muscleGroup: 'chest', equipment: 'Dumbbell', defaultRestSeconds: 90 },
  { id: 'ex_cable_fly', name: 'Cable Chest Fly', muscleGroup: 'chest', equipment: 'Cable', defaultRestSeconds: 60 },
  { id: 'ex_chest_dip', name: 'Weighted Chest Dips', muscleGroup: 'chest', equipment: 'Bodyweight', defaultRestSeconds: 90 },

  // Back
  { id: 'ex_deadlift', name: 'Barbell Deadlift', muscleGroup: 'back', equipment: 'Barbell', defaultRestSeconds: 150 },
  { id: 'ex_pull_up', name: 'Weighted Pull-Ups', muscleGroup: 'back', equipment: 'Bodyweight', defaultRestSeconds: 120 },
  { id: 'ex_barbell_row', name: 'Bent-Over Barbell Row', muscleGroup: 'back', equipment: 'Barbell', defaultRestSeconds: 90 },
  { id: 'ex_lat_pulldown', name: 'Lat Pulldown', muscleGroup: 'back', equipment: 'Cable', defaultRestSeconds: 75 },
  { id: 'ex_seated_row', name: 'Seated Cable Row', muscleGroup: 'back', equipment: 'Cable', defaultRestSeconds: 75 },

  // Shoulders
  { id: 'ex_ohp', name: 'Overhead Barbell Press', muscleGroup: 'shoulders', equipment: 'Barbell', defaultRestSeconds: 120 },
  { id: 'ex_lateral_raise', name: 'Dumbbell Lateral Raise', muscleGroup: 'shoulders', equipment: 'Dumbbell', defaultRestSeconds: 60 },
  { id: 'ex_face_pull', name: 'Cable Face Pull', muscleGroup: 'shoulders', equipment: 'Cable', defaultRestSeconds: 60 },

  // Legs
  { id: 'ex_squat', name: 'Barbell Back Squat', muscleGroup: 'legs', equipment: 'Barbell', defaultRestSeconds: 150 },
  { id: 'ex_rdl', name: 'Romanian Deadlift', muscleGroup: 'legs', equipment: 'Barbell', defaultRestSeconds: 120 },
  { id: 'ex_leg_press', name: '45° Leg Press', muscleGroup: 'legs', equipment: 'Machine', defaultRestSeconds: 90 },
  { id: 'ex_leg_curl', name: 'Seated Hamstring Curl', muscleGroup: 'legs', equipment: 'Machine', defaultRestSeconds: 60 },
  { id: 'ex_calf_raise', name: 'Standing Calf Raise', muscleGroup: 'legs', equipment: 'Machine', defaultRestSeconds: 60 },

  // Arms
  { id: 'ex_tricep_pushdown', name: 'Rope Tricep Pushdown', muscleGroup: 'arms', equipment: 'Cable', defaultRestSeconds: 60 },
  { id: 'ex_skull_crusher', name: 'EZ-Bar Skull Crusher', muscleGroup: 'arms', equipment: 'Barbell', defaultRestSeconds: 75 },
  { id: 'ex_barbell_curl', name: 'EZ-Bar Bicep Curl', muscleGroup: 'arms', equipment: 'Barbell', defaultRestSeconds: 60 },
  { id: 'ex_hammer_curl', name: 'Incline Hammer Curl', muscleGroup: 'arms', equipment: 'Dumbbell', defaultRestSeconds: 60 },

  // Core
  { id: 'ex_hanging_leg_raise', name: 'Hanging Leg Raise', muscleGroup: 'core', equipment: 'Bodyweight', defaultRestSeconds: 60 },
  { id: 'ex_cable_crunch', name: 'Weighted Cable Crunch', muscleGroup: 'core', equipment: 'Cable', defaultRestSeconds: 60 },

  // Cardio
  { id: 'ex_incline_walk', name: 'Incline Treadmill Walk (12-3-30)', muscleGroup: 'cardio', equipment: 'Treadmill', defaultRestSeconds: 60 },
  { id: 'ex_hiit_row', name: 'HIIT Rowing Intervals', muscleGroup: 'cardio', equipment: 'Rower', defaultRestSeconds: 60 },
  { id: 'ex_stairmaster', name: 'StairMaster Climb', muscleGroup: 'cardio', equipment: 'Machine', defaultRestSeconds: 60 },
];

export interface SeedScheduleDay {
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
}

export const DEFAULT_WEEKLY_SPLIT: SeedScheduleDay[] = [
  {
    dayOfWeek: 1, // Monday
    routineTitle: 'Push Day: Chest & Triceps',
    activityKey: 'push',
    isRestDay: false,
    exercises: [
      { exerciseId: 'ex_bench_press', targetSets: 4, targetReps: '6-8', restSeconds: 120 },
      { exerciseId: 'ex_incline_db', targetSets: 3, targetReps: '8-12', restSeconds: 90 },
      { exerciseId: 'ex_lateral_raise', targetSets: 4, targetReps: '12-15', restSeconds: 60 },
      { exerciseId: 'ex_tricep_pushdown', targetSets: 3, targetReps: '10-12', restSeconds: 60 },
    ],
  },
  {
    dayOfWeek: 2, // Tuesday
    routineTitle: 'Pull Day: Back & Biceps',
    activityKey: 'pull',
    isRestDay: false,
    exercises: [
      { exerciseId: 'ex_pull_up', targetSets: 4, targetReps: '6-10', restSeconds: 120 },
      { exerciseId: 'ex_barbell_row', targetSets: 4, targetReps: '8-10', restSeconds: 90 },
      { exerciseId: 'ex_face_pull', targetSets: 3, targetReps: '12-15', restSeconds: 60 },
      { exerciseId: 'ex_barbell_curl', targetSets: 3, targetReps: '10-12', restSeconds: 60 },
    ],
  },
  {
    dayOfWeek: 3, // Wednesday
    routineTitle: 'Active Recovery & Cardio',
    activityKey: 'cardio',
    isRestDay: false,
    exercises: [
      { exerciseId: 'ex_incline_walk', targetSets: 1, targetReps: '30m', restSeconds: 60 },
      { exerciseId: 'ex_hanging_leg_raise', targetSets: 3, targetReps: '12-15', restSeconds: 60 },
      { exerciseId: 'ex_cable_crunch', targetSets: 3, targetReps: '15-20', restSeconds: 60 },
    ],
  },
  {
    dayOfWeek: 4, // Thursday
    routineTitle: 'Leg Day: Quads & Hamstrings',
    activityKey: 'legs',
    isRestDay: false,
    exercises: [
      { exerciseId: 'ex_squat', targetSets: 4, targetReps: '5-8', restSeconds: 150 },
      { exerciseId: 'ex_rdl', targetSets: 3, targetReps: '8-10', restSeconds: 120 },
      { exerciseId: 'ex_leg_press', targetSets: 3, targetReps: '10-12', restSeconds: 90 },
      { exerciseId: 'ex_calf_raise', targetSets: 4, targetReps: '12-15', restSeconds: 60 },
    ],
  },
  {
    dayOfWeek: 5, // Friday
    routineTitle: 'Upper Hypertrophy',
    activityKey: 'upper',
    isRestDay: false,
    exercises: [
      { exerciseId: 'ex_ohp', targetSets: 4, targetReps: '6-8', restSeconds: 120 },
      { exerciseId: 'ex_lat_pulldown', targetSets: 3, targetReps: '10-12', restSeconds: 75 },
      { exerciseId: 'ex_cable_fly', targetSets: 3, targetReps: '12-15', restSeconds: 60 },
      { exerciseId: 'ex_hammer_curl', targetSets: 3, targetReps: '10-12', restSeconds: 60 },
    ],
  },
  {
    dayOfWeek: 6, // Saturday
    routineTitle: 'Lower Power & Conditioning',
    activityKey: 'lower',
    isRestDay: false,
    exercises: [
      { exerciseId: 'ex_deadlift', targetSets: 3, targetReps: '5', restSeconds: 150 },
      { exerciseId: 'ex_leg_curl', targetSets: 3, targetReps: '10-12', restSeconds: 60 },
      { exerciseId: 'ex_hiit_row', targetSets: 5, targetReps: '2m', restSeconds: 60 },
    ],
  },
  {
    dayOfWeek: 0, // Sunday
    routineTitle: 'Planned Rest & Mobility',
    activityKey: 'rest',
    isRestDay: true,
    exercises: [],
  },
];

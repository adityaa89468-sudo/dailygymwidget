import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  ActivityKey,
  CheatDayUsage,
  DayOfWeek,
  WeeklyScheduleDay,
  WorkoutLog,
} from '../../types/models';
import { calculateStreakAnalytics, canApplyCheatFreeze } from '../streakEngine';
import { evaluatePersonalRecord } from '../prEngine';
import { workoutLogsToCSV } from '../exportData';

function makeSchedule(): WeeklyScheduleDay[] {
  // Sun: Rest, Mon: Push, Tue: Pull, Wed: Cardio, Thu: Legs, Fri: Push, Sat: Pull
  const days: Array<{ d: DayOfWeek; key: ActivityKey; title: string; rest: boolean }> = [
    { d: 0, key: 'rest', title: 'Rest Day', rest: true },
    { d: 1, key: 'push', title: 'Push Day', rest: false },
    { d: 2, key: 'pull', title: 'Pull Day', rest: false },
    { d: 3, key: 'cardio', title: 'Cardio', rest: false },
    { d: 4, key: 'legs', title: 'Leg Day', rest: false },
    { d: 5, key: 'push', title: 'Push Day', rest: false },
    { d: 6, key: 'pull', title: 'Pull Day', rest: false },
  ];

  return days.map((item) => ({
    id: `sched_${item.d}`,
    dayOfWeek: item.d,
    routineTitle: item.title,
    activityKey: item.key,
    isRestDay: item.rest,
    exercises: [],
    updatedAt: '2026-11-01T00:00:00.000Z',
  }));
}

function makeLog(date: string, activityKey: ActivityKey, routineTitle: string): WorkoutLog {
  return {
    id: `log_${date}`,
    date,
    scheduleId: null,
    routineTitle,
    activityKey,
    status: 'completed',
    startedAt: `${date}T18:00:00.000Z`,
    completedAt: `${date}T19:00:00.000Z`,
    durationSeconds: 3600,
    totalVolume: 5000,
    notes: '',
    sets: [],
  };
}

test('planned rest days do not break overall streak and pending today keeps prior streak alive', () => {
  const schedules = makeSchedule();
  // 2026-11-30 is Monday.
  // Sun 2026-11-29 is Rest Day.
  // Fri 27 (push), Sat 28 (pull), Mon 30 (today, not logged yet -> at risk)
  const logs: WorkoutLog[] = [
    makeLog('2026-11-27', 'push', 'Push Day'),
    makeLog('2026-11-28', 'pull', 'Pull Day'),
  ];

  const analytics = calculateStreakAnalytics({
    today: '2026-11-30',
    schedules,
    workoutLogs: logs,
    cheatUsages: [],
    cheatEarnIntervalDays: 7,
    startingCheatDays: 1,
  });

  assert.equal(analytics.overallStreakDays, 2);
  assert.equal(analytics.isTodayAtRisk, true);
  assert.equal(analytics.todayStatus, 'scheduled_pending');
  assert.equal(analytics.canFreezeToday, true);
});

test('earned cheat day unlocks per 7-day streak and protects streak on missed workout', () => {
  const schedules = makeSchedule();
  // Build 7 consecutive scheduled workouts ending Sat 2026-11-28:
  // Fri 20, Sat 21, (Sun 22 rest), Mon 23, Tue 24, Wed 25, Thu 26, Fri 27 -> 7 workouts!
  // Sat 28 missed -> frozen with cheat day!
  // Mon 30 (today) completed!
  const logs: WorkoutLog[] = [
    makeLog('2026-11-20', 'push', 'Push Day'),
    makeLog('2026-11-21', 'pull', 'Pull Day'),
    makeLog('2026-11-23', 'push', 'Push Day'),
    makeLog('2026-11-24', 'pull', 'Pull Day'),
    makeLog('2026-11-25', 'cardio', 'Cardio'),
    makeLog('2026-11-26', 'legs', 'Leg Day'),
    makeLog('2026-11-27', 'push', 'Push Day'),
    makeLog('2026-11-30', 'push', 'Push Day'),
  ];

  const cheats: CheatDayUsage[] = [
    {
      id: 'cheat_1',
      date: '2026-11-28',
      monthKey: '2026-11',
      reason: 'Streak freeze',
      createdAt: '2026-11-28T22:00:00.000Z',
    },
  ];

  const analytics = calculateStreakAnalytics({
    today: '2026-11-30',
    schedules,
    workoutLogs: logs,
    cheatUsages: cheats,
    cheatEarnIntervalDays: 7,
    startingCheatDays: 1,
  });

  // 7 workouts before freeze + 1 today = 8 completed workouts in unbroken streak
  assert.equal(analytics.overallStreakDays, 8);
  assert.equal(analytics.isTodayAtRisk, false);
  // Starting 1 + 1 earned at 7-day streak = 2 earned; 1 used -> 1 available
  assert.equal(analytics.cheatDays.totalEarned, 2);
  assert.equal(analytics.cheatDays.totalUsed, 1);
  assert.equal(analytics.cheatDays.available, 1);
  assert.equal(analytics.cheatDays.usedThisMonth, 1);

  // Push streak: Nov 20, Nov 23, Nov 27, Nov 30 = 4 sessions
  const pushStreak = analytics.activityStreaks.find((a) => a.activityKey === 'push');
  assert.ok(pushStreak);
  assert.equal(pushStreak.currentSessions, 4);
  assert.equal(pushStreak.currentWeeks, 2); // 2 push days per week
});

test('unfrozen missed scheduled workout resets overall streak and blocks cheat freeze on rest day', () => {
  const schedules = makeSchedule();
  const logs: WorkoutLog[] = [
    makeLog('2026-11-26', 'legs', 'Leg Day'),
    // Missed Fri 27 and Sat 28!
    makeLog('2026-11-30', 'push', 'Push Day'),
  ];

  const analytics = calculateStreakAnalytics({
    today: '2026-11-30',
    schedules,
    workoutLogs: logs,
    cheatUsages: [],
  });

  assert.equal(analytics.overallStreakDays, 1);

  const restCheck = canApplyCheatFreeze(
    '2026-11-29',
    '2026-11-30',
    analytics.cheatDays,
    schedules,
    logs,
    []
  );
  assert.equal(restCheck.allowed, false);
});

test('PR detection celebrates strictly higher weight and computes Epley 1RM', () => {
  const prCheck1 = evaluatePersonalRecord(100, 5, undefined);
  assert.equal(prCheck1.isWeightPR, true);
  assert.equal(prCheck1.estimated1RM, 116.7);

  const prCheck2 = evaluatePersonalRecord(100, 8, {
    id: 'pr1',
    exerciseId: 'ex_bench_press',
    exerciseName: 'Bench Press',
    maxWeight: 100,
    repsAtMax: 5,
    estimated1RM: 116.7,
    achievedAt: '2026-11-20',
    workoutLogId: 'log1',
  });
  assert.equal(prCheck2.isWeightPR, false);
  assert.equal(prCheck2.isEstimated1RMPR, true);

  const prCheck3 = evaluatePersonalRecord(102.5, 5, {
    id: 'pr1',
    exerciseId: 'ex_bench_press',
    exerciseName: 'Bench Press',
    maxWeight: 100,
    repsAtMax: 5,
    estimated1RM: 116.7,
    achievedAt: '2026-11-20',
    workoutLogId: 'log1',
  });
  assert.equal(prCheck3.isWeightPR, true);
  assert.equal(prCheck3.newMaxWeight, 102.5);
});

test('CSV export formats workout sets cleanly', () => {
  const csv = workoutLogsToCSV([
    {
      ...makeLog('2026-11-30', 'push', 'Push, Heavy'),
      sets: [
        {
          id: 's1',
          workoutLogId: 'log_2026-11-30',
          exerciseId: 'ex_bench_press',
          exerciseName: 'Barbell Bench Press',
          setNumber: 1,
          weight: 100,
          reps: 8,
          rpe: 8.5,
          isCompleted: true,
          isPR: true,
          completedAt: '2026-11-30T18:10:00.000Z',
        },
      ],
    },
  ]);

  assert.match(csv, /^date,routine_title,/);
  assert.match(csv, /"Push, Heavy"/);
  assert.match(csv, /Barbell Bench Press,1,100,8,8.5,true/);
});

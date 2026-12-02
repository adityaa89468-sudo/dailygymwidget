import {
  ActivityKey,
  ActivityStreakInfo,
  CheatDaySummary,
  CheatDayUsage,
  DayOfWeek,
  DayOutcomeStatus,
  HeatmapCell,
  StreakAnalytics,
  WeeklyScheduleDay,
  WorkoutLog,
} from '../types/models';
import { addDays, enumerateDates, getDayOfWeek, getMonthKey, toLocalDateString } from './dateUtils';

const ACTIVITY_LABELS: Record<ActivityKey, string> = {
  push: 'Push Day',
  pull: 'Pull Day',
  legs: 'Leg Day',
  upper: 'Upper Body',
  lower: 'Lower Body',
  cardio: 'Cardio & Core',
  full_body: 'Full Body',
  rest: 'Rest Day',
};

export interface StreakCalculationInput {
  today: string; // YYYY-MM-DD
  schedules: WeeklyScheduleDay[];
  workoutLogs: WorkoutLog[];
  cheatUsages: CheatDayUsage[];
  cheatEarnIntervalDays?: number;
  startingCheatDays?: number;
  heatmapDays?: number; // Default 140 (20 weeks)
}

function buildScheduleMap(schedules: WeeklyScheduleDay[]): Map<DayOfWeek, WeeklyScheduleDay> {
  const map = new Map<DayOfWeek, WeeklyScheduleDay>();
  for (const s of schedules) {
    map.set(s.dayOfWeek, s);
  }
  return map;
}

/**
 * Evaluates a single calendar date's workout/rest/cheat/missed status.
 */
export function resolveDayStatus(
  dateStr: string,
  today: string,
  scheduleMap: Map<DayOfWeek, WeeklyScheduleDay>,
  completedByDate: Map<string, WorkoutLog>,
  cheatByDate: Map<string, CheatDayUsage>
): { status: DayOutcomeStatus; routineTitle: string; totalVolume: number } {
  if (dateStr > today) {
    const sched = scheduleMap.get(getDayOfWeek(dateStr));
    return {
      status: 'future',
      routineTitle: sched?.routineTitle ?? 'Scheduled',
      totalVolume: 0,
    };
  }

  const completed = completedByDate.get(dateStr);
  if (completed) {
    return {
      status: 'completed',
      routineTitle: completed.routineTitle,
      totalVolume: completed.totalVolume,
    };
  }

  if (cheatByDate.has(dateStr)) {
    const sched = scheduleMap.get(getDayOfWeek(dateStr));
    return {
      status: 'cheat_freeze',
      routineTitle: sched?.routineTitle ? `${sched.routineTitle} (Cheat Freeze)` : 'Cheat Day Freeze',
      totalVolume: 0,
    };
  }

  const sched = scheduleMap.get(getDayOfWeek(dateStr));
  if (!sched || sched.isRestDay || sched.activityKey === 'rest') {
    return {
      status: 'planned_rest',
      routineTitle: sched?.routineTitle ?? 'Planned Rest Day',
      totalVolume: 0,
    };
  }

  if (dateStr === today) {
    return {
      status: 'scheduled_pending',
      routineTitle: sched.routineTitle,
      totalVolume: 0,
    };
  }

  return {
    status: 'missed',
    routineTitle: sched.routineTitle,
    totalVolume: 0,
  };
}

/**
 * Calculates overall gym streak, per-activity streaks, cheat day balance,
 * and GitHub-style calendar heatmap data.
 */
export function calculateStreakAnalytics(input: StreakCalculationInput): StreakAnalytics {
  const {
    today,
    schedules,
    workoutLogs,
    cheatUsages,
    cheatEarnIntervalDays = 7,
    startingCheatDays = 1,
    heatmapDays = 140,
  } = input;

  const scheduleMap = buildScheduleMap(schedules);

  const completedLogs = workoutLogs.filter((w) => w.status === 'completed');
  const completedByDate = new Map<string, WorkoutLog>();
  for (const log of completedLogs) {
    const existing = completedByDate.get(log.date);
    if (!existing || log.totalVolume >= existing.totalVolume) {
      completedByDate.set(log.date, log);
    }
  }

  const cheatByDate = new Map<string, CheatDayUsage>();
  for (const usage of cheatUsages) {
    cheatByDate.set(usage.date, usage);
  }

  // Determine earliest tracked date across logs & cheats (bounded to at least heatmap window)
  const allDates = [
    ...completedLogs.map((l) => l.date),
    ...cheatUsages.map((c) => c.date),
  ].filter((d) => d <= today);

  const earliestRecordDate = allDates.length > 0 ? allDates.reduce((a, b) => (a < b ? a : b)) : today;
  const heatmapStart = addDays(today, -(heatmapDays - 1));
  const scanStart = earliestRecordDate < heatmapStart ? earliestRecordDate : heatmapStart;

  const timelineDates = enumerateDates(scanStart, today);

  // Forward pass over timeline for longest streak and earned cheat day milestones
  let runningCompletedStreak = 0;
  let longestOverallStreakDays = 0;
  let totalEarnedFromStreaks = 0;
  let currentStreakRunForEarn = 0;

  for (const d of timelineDates) {
    const resolved = resolveDayStatus(d, today, scheduleMap, completedByDate, cheatByDate);
    if (resolved.status === 'completed') {
      runningCompletedStreak += 1;
      currentStreakRunForEarn += 1;
      if (runningCompletedStreak > longestOverallStreakDays) {
        longestOverallStreakDays = runningCompletedStreak;
      }
      if (currentStreakRunForEarn > 0 && currentStreakRunForEarn % cheatEarnIntervalDays === 0) {
        totalEarnedFromStreaks += 1;
      }
    } else if (resolved.status === 'cheat_freeze' || resolved.status === 'planned_rest') {
      // Preserves streak without breaking or incrementing workout count
    } else if (resolved.status === 'scheduled_pending') {
      // Today is still open until midnight
    } else if (resolved.status === 'missed') {
      runningCompletedStreak = 0;
      currentStreakRunForEarn = 0;
    }
  }

  // Backward pass from today to get exact current overall streak
  let overallStreakDays = 0;
  for (let i = timelineDates.length - 1; i >= 0; i--) {
    const d = timelineDates[i];
    const resolved = resolveDayStatus(d, today, scheduleMap, completedByDate, cheatByDate);
    if (resolved.status === 'completed') {
      overallStreakDays += 1;
    } else if (resolved.status === 'cheat_freeze' || resolved.status === 'planned_rest') {
      continue;
    } else if (resolved.status === 'scheduled_pending') {
      continue;
    } else if (resolved.status === 'missed') {
      break;
    }
  }

  const todayResolved = resolveDayStatus(today, today, scheduleMap, completedByDate, cheatByDate);
  const isTodayAtRisk = todayResolved.status === 'scheduled_pending';

  // Cheat Day summary
  const totalEarned = startingCheatDays + totalEarnedFromStreaks;
  const totalUsed = cheatUsages.length;
  const available = Math.max(0, totalEarned - totalUsed);
  const currentMonth = getMonthKey(today);
  const usedThisMonth = cheatUsages.filter((c) => c.monthKey === currentMonth).length;

  const remainder = overallStreakDays % cheatEarnIntervalDays;
  const nextEarnInDays = cheatEarnIntervalDays - remainder;
  const progressToNextFraction = remainder / cheatEarnIntervalDays;

  const cheatDays: CheatDaySummary = {
    totalEarned,
    totalUsed,
    available,
    usedThisMonth,
    nextEarnInDays,
    progressToNextFraction,
  };

  // Can user freeze today?
  const canFreezeToday = available > 0 && todayResolved.status === 'scheduled_pending';

  // Per-Activity / Muscle-Group Streaks
  const activityStreaks = calculateActivityStreaks(
    timelineDates,
    today,
    scheduleMap,
    completedLogs,
    cheatByDate
  );

  // Build Heatmap cells for the requested window
  const heatmap: HeatmapCell[] = enumerateDates(heatmapStart, today).map((d) => {
    const res = resolveDayStatus(d, today, scheduleMap, completedByDate, cheatByDate);
    return {
      date: d,
      status: res.status,
      routineTitle: res.routineTitle,
      totalVolume: res.totalVolume,
    };
  });

  return {
    overallStreakDays,
    longestOverallStreakDays,
    totalWorkoutsCompleted: completedLogs.length,
    isTodayAtRisk,
    todayStatus: todayResolved.status,
    canFreezeToday,
    activityStreaks,
    cheatDays,
    heatmap,
  };
}

function calculateActivityStreaks(
  timelineDates: string[],
  today: string,
  scheduleMap: Map<DayOfWeek, WeeklyScheduleDay>,
  completedLogs: WorkoutLog[],
  cheatByDate: Map<string, CheatDayUsage>
): ActivityStreakInfo[] {
  // Collect all active activity keys from the weekly schedule + logs
  const activeKeys = new Set<ActivityKey>();
  const weeklyFreq = new Map<ActivityKey, number>();

  for (const sched of scheduleMap.values()) {
    if (!sched.isRestDay && sched.activityKey !== 'rest') {
      activeKeys.add(sched.activityKey);
      weeklyFreq.set(sched.activityKey, (weeklyFreq.get(sched.activityKey) ?? 0) + 1);
    }
  }
  for (const log of completedLogs) {
    if (log.activityKey !== 'rest') {
      activeKeys.add(log.activityKey);
    }
  }

  const completedByDateActivity = new Set<string>();
  const lastCompletedByActivity = new Map<ActivityKey, string>();

  for (const log of completedLogs) {
    completedByDateActivity.add(`${log.date}::${log.activityKey}`);
    const prev = lastCompletedByActivity.get(log.activityKey);
    if (!prev || log.date > prev) {
      lastCompletedByActivity.set(log.activityKey, log.date);
    }
  }

  const results: ActivityStreakInfo[] = [];

  for (const key of activeKeys) {
    let running = 0;
    let longest = 0;

    // Only begin penalizing misses once the user has started tracking (earliest log/cheat overall)
    const hasLogs = completedLogs.length > 0 || cheatByDate.size > 0;
    const earliestRelevant = hasLogs
      ? [
          ...completedLogs.map((l) => l.date),
          ...Array.from(cheatByDate.keys()),
        ].reduce((a, b) => (a < b ? a : b))
      : today;

    const activityDates = timelineDates.filter((d) => d >= earliestRelevant);

    for (const d of activityDates) {
      const sched = scheduleMap.get(getDayOfWeek(d));
      const isCompletedToday = completedByDateActivity.has(`${d}::${key}`);
      const isScheduledForKey = Boolean(sched && !sched.isRestDay && sched.activityKey === key);
      const isCheatFrozen = cheatByDate.has(d);

      if (isCompletedToday) {
        running += 1;
        if (running > longest) longest = running;
      } else if (isScheduledForKey) {
        if (isCheatFrozen || d === today) {
          // Cheat freeze or today still open protects this activity streak
        } else {
          running = 0;
        }
      }
    }

    const freqPerWeek = Math.max(1, weeklyFreq.get(key) ?? 1);
    const currentWeeks = Math.floor(running / freqPerWeek);

    results.push({
      activityKey: key,
      label: ACTIVITY_LABELS[key] ?? key,
      currentWeeks,
      currentSessions: running,
      longestSessions: longest,
      lastCompletedDate: lastCompletedByActivity.get(key) ?? null,
    });
  }

  return results.sort((a, b) => b.currentSessions - a.currentSessions);
}

/** Checks whether a date can be frozen with a cheat day right now. */
export function canApplyCheatFreeze(
  dateStr: string,
  today: string,
  summary: CheatDaySummary,
  schedules: WeeklyScheduleDay[],
  workoutLogs: WorkoutLog[],
  cheatUsages: CheatDayUsage[]
): { allowed: boolean; reason?: string } {
  if (summary.available <= 0) {
    return { allowed: false, reason: 'No cheat days available. Complete a 7-day streak to earn one!' };
  }
  if (dateStr > today) {
    return { allowed: false, reason: 'Cannot apply a cheat freeze to a future date.' };
  }
  if (workoutLogs.some((w) => w.date === dateStr && w.status === 'completed')) {
    return { allowed: false, reason: 'This day already has a completed workout.' };
  }
  if (cheatUsages.some((c) => c.date === dateStr)) {
    return { allowed: false, reason: 'This day is already protected by a cheat freeze.' };
  }
  const sched = schedules.find((s) => s.dayOfWeek === getDayOfWeek(dateStr));
  if (!sched || sched.isRestDay || sched.activityKey === 'rest') {
    return { allowed: false, reason: 'Planned rest days do not require a cheat freeze.' };
  }
  return { allowed: true };
}

export function getTodayDateString(): string {
  return toLocalDateString(new Date());
}

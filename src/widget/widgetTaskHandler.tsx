import AsyncStorage from '@react-native-async-storage/async-storage';
import { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { DEFAULT_WEEKLY_SPLIT, SEED_EXERCISES } from '../data/seedExercises';
import {
  fetchCheatUsages,
  fetchUserProfile,
  fetchWeeklySchedule,
  fetchWorkoutLogs,
} from '../db/database';
import { logCheckedExercisesWorkout } from '../services/checkedWorkout';
import { DayOfWeek, WidgetSnapshot } from '../types/models';
import { getDayName, toLocalDateString } from '../utils/dateUtils';
import { calculateStreakAnalytics } from '../utils/streakEngine';
import { renderDailyGymWidget } from './DailyGymWidget';
import {
  buildWidgetSnapshot,
  readCachedWidgetSnapshot,
  readDailyChecks,
  WIDGET_SNAPSHOT_STORAGE_KEY,
  writeDailyChecks,
} from './widgetBridge';

function createFallbackSnapshot(checkedIds: string[] = []): WidgetSnapshot {
  const today = toLocalDateString(new Date());
  const dow = new Date().getDay() as DayOfWeek;
  const sched = DEFAULT_WEEKLY_SPLIT.find((d) => d.dayOfWeek === dow) ?? DEFAULT_WEEKLY_SPLIT[0];
  const checkedSet = new Set(checkedIds);

  return {
    date: today,
    dayName: getDayName(dow),
    routineTitle: sched.routineTitle,
    activityKey: sched.activityKey,
    isRestDay: sched.isRestDay,
    isCompleted: false,
    isCheatFrozen: false,
    topExercises: sched.exercises.slice(0, 4).map((e) => {
      const ex = SEED_EXERCISES.find((s) => s.id === e.exerciseId);
      return {
        exerciseId: e.exerciseId,
        name: ex?.name ?? 'Exercise',
        target: `${e.targetSets}×${e.targetReps}`,
        isChecked: checkedSet.has(e.exerciseId),
      };
    }),
    overallStreakDays: 0,
    availableCheatDays: 1,
    deepLinkUrl: 'gympulse://workout',
    updatedAt: new Date().toISOString(),
  };
}

async function loadTodaySnapshot(): Promise<WidgetSnapshot> {
  const today = toLocalDateString(new Date());
  const [cached, checkedIds] = await Promise.all([
    readCachedWidgetSnapshot(),
    readDailyChecks(today),
  ]);

  if (cached && cached.date === today) {
    const checkedSet = new Set(checkedIds);
    return {
      ...cached,
      topExercises: cached.topExercises.map((ex) => ({
        ...ex,
        isChecked: cached.isCompleted || checkedSet.has(ex.exerciseId),
      })),
    };
  }
  return createFallbackSnapshot(checkedIds);
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  const today = toLocalDateString(new Date());

  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED': {
      const snapshot = await loadTodaySnapshot();
      props.renderWidget(renderDailyGymWidget(snapshot));
      break;
    }

    case 'WIDGET_CLICK': {
      if (props.clickAction === 'TOGGLE_EXERCISE') {
        const exerciseId = String(props.clickActionData?.exerciseId ?? '');
        if (!exerciseId) return;

        const currentChecks = await readDailyChecks(today);
        const nextChecks = currentChecks.includes(exerciseId)
          ? currentChecks.filter((id) => id !== exerciseId)
          : [...currentChecks, exerciseId];
        await writeDailyChecks(today, nextChecks);

        const base = await loadTodaySnapshot();
        const checkedSet = new Set(nextChecks);
        const updated: WidgetSnapshot = {
          ...base,
          topExercises: base.topExercises.map((ex) => ({
            ...ex,
            isChecked: base.isCompleted || checkedSet.has(ex.exerciseId),
          })),
          updatedAt: new Date().toISOString(),
        };

        await AsyncStorage.setItem(WIDGET_SNAPSHOT_STORAGE_KEY, JSON.stringify(updated)).catch(
          () => undefined
        );
        props.renderWidget(renderDailyGymWidget(updated));
        break;
      }

      if (props.clickAction === 'COMPLETE_WORKOUT') {
        const [checkedIds, profile, schedules, logs, cheats] = await Promise.all([
          readDailyChecks(today),
          fetchUserProfile(),
          fetchWeeklySchedule(),
          fetchWorkoutLogs(),
          fetchCheatUsages(),
        ]);

        const saved = await logCheckedExercisesWorkout({
          today,
          weeklySchedule: schedules,
          checkedExerciseIds: checkedIds,
          workoutLogs: logs,
        });

        const nextLogs = saved ? [saved.workoutLog, ...logs] : logs;
        const analytics = calculateStreakAnalytics({
          today,
          schedules,
          workoutLogs: nextLogs,
          cheatUsages: cheats,
          cheatEarnIntervalDays: profile.cheatEarnIntervalDays,
          startingCheatDays: profile.startingCheatDays,
        });

        const updated = buildWidgetSnapshot(today, schedules, analytics, []);
        await AsyncStorage.setItem(WIDGET_SNAPSHOT_STORAGE_KEY, JSON.stringify(updated)).catch(
          () => undefined
        );
        props.renderWidget(renderDailyGymWidget(updated));
        break;
      }
      break;
    }

    case 'WIDGET_DELETED':
    default:
      break;
  }
}

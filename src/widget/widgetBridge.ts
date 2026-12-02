import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { StreakAnalytics, WeeklyScheduleDay, WidgetSnapshot } from '../types/models';
import { getDayName, getDayOfWeek } from '../utils/dateUtils';

export const WIDGET_SNAPSHOT_STORAGE_KEY = '@ironpulse/widget_snapshot_v1';
export const DAILY_CHECKS_STORAGE_KEY = '@ironpulse/daily_checks_v1';
export const IOS_APP_GROUP = 'group.com.ironpulse.gym.widget';

export async function readDailyChecks(today: string): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(DAILY_CHECKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { date?: string; ids?: string[] };
    if (parsed.date === today && Array.isArray(parsed.ids)) {
      return parsed.ids;
    }
    return [];
  } catch {
    return [];
  }
}

export async function writeDailyChecks(today: string, ids: string[]): Promise<void> {
  try {
    if (ids.length === 0) {
      await AsyncStorage.removeItem(DAILY_CHECKS_STORAGE_KEY);
    } else {
      await AsyncStorage.setItem(
        DAILY_CHECKS_STORAGE_KEY,
        JSON.stringify({ date: today, ids })
      );
    }
  } catch {
    // Non-fatal
  }
}

export function buildWidgetSnapshot(
  today: string,
  schedules: WeeklyScheduleDay[],
  analytics: StreakAnalytics,
  checkedExerciseIds: string[] = []
): WidgetSnapshot {
  const dow = getDayOfWeek(today);
  const todaySched = schedules.find((s) => s.dayOfWeek === dow);

  const isRestDay = !todaySched || todaySched.isRestDay || todaySched.activityKey === 'rest';
  const isCompleted = analytics.todayStatus === 'completed';
  const isCheatFrozen = analytics.todayStatus === 'cheat_freeze';
  const checkedSet = new Set(checkedExerciseIds);

  return {
    date: today,
    dayName: getDayName(dow),
    routineTitle: todaySched?.routineTitle ?? 'Rest & Recovery',
    activityKey: todaySched?.activityKey ?? 'rest',
    isRestDay,
    isCompleted,
    isCheatFrozen,
    topExercises: (todaySched?.exercises ?? []).slice(0, 4).map((ex) => ({
      exerciseId: ex.exerciseId,
      name: ex.exerciseName,
      target: `${ex.targetSets}×${ex.targetReps}`,
      isChecked: isCompleted || checkedSet.has(ex.exerciseId),
    })),
    overallStreakDays: analytics.overallStreakDays,
    availableCheatDays: analytics.cheatDays.available,
    deepLinkUrl: 'gympulse://workout',
    updatedAt: new Date().toISOString(),
  };
}

export async function syncWidgetSnapshot(snapshot: WidgetSnapshot): Promise<void> {
  try {
    await AsyncStorage.setItem(WIDGET_SNAPSHOT_STORAGE_KEY, JSON.stringify(snapshot));

    if (Platform.OS === 'android') {
      // Trigger Android AppWidget refresh if running in a native build
      const widgetModule = await import('react-native-android-widget').catch(() => null);
      if (widgetModule?.requestWidgetUpdate) {
        const { renderDailyGymWidget } = await import('./DailyGymWidget');
        await widgetModule.requestWidgetUpdate({
          widgetName: 'DailyGymWidget',
          renderWidget: () => renderDailyGymWidget(snapshot),
        });
      }
    }
  } catch (err) {
    // Non-fatal in Expo Go / headless test runs
    console.warn('[WidgetBridge] Sync skipped:', err);
  }
}

export async function readCachedWidgetSnapshot(): Promise<WidgetSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(WIDGET_SNAPSHOT_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as WidgetSnapshot;
  } catch {
    return null;
  }
}

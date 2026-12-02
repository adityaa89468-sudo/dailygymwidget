import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { StreakAnalytics, UserProfile, WeeklyScheduleDay } from '../types/models';
import { getDayOfWeek, toLocalDateString } from '../utils/dateUtils';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

function parseTimeHHMM(hhmm: string): { hour: number; minute: number } {
  const [h, m] = hhmm.split(':').map(Number);
  return {
    hour: Number.isFinite(h) ? Math.min(23, Math.max(0, h)) : 18,
    minute: Number.isFinite(m) ? Math.min(59, Math.max(0, m)) : 0,
  };
}

function subtractMinutes(hour: number, minute: number, delta: number): { hour: number; minute: number } {
  let total = hour * 60 + minute - delta;
  if (total < 0) total += 24 * 60;
  return {
    hour: Math.floor(total / 60) % 24,
    minute: total % 60,
  };
}

export async function requestNotificationPermissions(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('gym-reminders', {
      name: 'Workout & Streak Alerts',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#CCFF00',
    });
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

/**
 * Rebuilds all local scheduled reminders:
 * 1. Pre-gym workout alerts (30-60 mins before preferred time, routine-aware)
 * 2. Evening streak-at-risk warning if today's workout is still unlogged
 * 3. Optional Hydration & Creatine/Supplement reminders
 */
export async function syncSmartNotifications(
  profile: UserProfile,
  schedules: WeeklyScheduleDay[],
  analytics: StreakAnalytics
): Promise<void> {
  try {
    const granted = await requestNotificationPermissions();
    if (!granted) return;

    await Notifications.cancelAllScheduledNotificationsAsync();

    // 1. Weekly routine-aware pre-workout reminders
    if (profile.gymReminderEnabled) {
      const gymTime = parseTimeHHMM(profile.preferredGymTime);
      const alertTime = subtractMinutes(
        gymTime.hour,
        gymTime.minute,
        profile.reminderLeadMinutes
      );

      for (const day of schedules) {
        if (day.isRestDay || day.activityKey === 'rest') continue;

        // Expo weekday: 1 = Sunday ... 7 = Saturday
        const expoWeekday = day.dayOfWeek + 1;
        const streakLabel =
          analytics.overallStreakDays > 0
            ? `Keep your ${analytics.overallStreakDays}-day streak alive!`
            : 'Start your streak today!';

        await Notifications.scheduleNotificationAsync({
          content: {
            title: `🏋️ ${day.routineTitle}`,
            body: `${day.routineTitle} starts in ${profile.reminderLeadMinutes} mins! ${streakLabel}`,
            data: { url: 'gympulse://workout' },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
            weekday: expoWeekday,
            hour: alertTime.hour,
            minute: alertTime.minute,
          },
        });
      }
    }

    // 2. Evening Streak-at-Risk Alert for today (only if today is pending & not frozen)
    const today = toLocalDateString(new Date());
    const todayDow = getDayOfWeek(today);
    const todaySched = schedules.find((s) => s.dayOfWeek === todayDow);

    if (
      profile.streakRiskEnabled &&
      analytics.isTodayAtRisk &&
      todaySched &&
      !todaySched.isRestDay
    ) {
      const riskTime = parseTimeHHMM(profile.streakRiskTime);
      const now = new Date();
      const target = new Date();
      target.setHours(riskTime.hour, riskTime.minute, 0, 0);

      if (target > now) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: '⚠️ Streak at Risk!',
            body:
              analytics.cheatDays.available > 0
                ? `${todaySched.routineTitle} isn't logged yet. Log it or spend 1 of your ${analytics.cheatDays.available} Cheat Days before midnight!`
                : `You haven't logged ${todaySched.routineTitle} yet. Complete it before midnight to protect your ${analytics.overallStreakDays}-day streak!`,
            data: { url: 'gympulse://workout' },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: target,
          },
        });
      }
    }

    // 3. Creatine / Supplement Daily Reminder
    if (profile.creatineReminderEnabled) {
      const suppTime = parseTimeHHMM(profile.creatineReminderTime);
      await Notifications.scheduleNotificationAsync({
        content: {
          title: '💊 Daily Creatine & Supplements',
          body: 'Take 5g creatine + hydrate to maximize recovery and strength.',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: suppTime.hour,
          minute: suppTime.minute,
        },
      });
    }

    // 4. Hydration Reminder (recurring interval)
    if (profile.hydrationReminderEnabled) {
      const seconds = Math.max(1, profile.hydrationIntervalHours) * 3600;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: '💧 Hydration Check',
          body: 'Drink 300–500ml of water to stay primed for your session.',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds,
          repeats: true,
        },
      });
    }
  } catch (err) {
    console.warn('[Notifications] Schedule skipped:', err);
  }
}

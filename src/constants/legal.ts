import { BRANDING } from './branding';

export interface LegalSection {
  heading: string;
  body: string[];
}

export const PRIVACY_POLICY_SECTIONS: LegalSection[] = [
  {
    heading: '1. Overview',
    body: [
      `${BRANDING.appName} ("we", "our", or "the app") is an offline-first gym workout tracker, streak monitor, and home-screen widget. Your privacy is central to how ${BRANDING.appName} is built: your workout logs, sets, personal records, body weight entries, and weekly splits are stored locally on your device.`,
    ],
  },
  {
    heading: '2. Information We Collect & Store',
    body: [
      '• Local Fitness & App Data (On-Device Only): Exercise history, sets, weights, reps, RPE, workout duration, streaks, Cheat Day freeze usage, custom exercises, body weight logs, and reminder preferences are stored locally in an on-device SQLite database and AsyncStorage (for your home-screen widget snapshot).',
      '• Optional Account Information (Firebase Authentication): If you choose to sign in with Google, we receive your Firebase User ID (UID), email address, display name, and profile photo URL solely to authenticate your session. If you choose "Continue as Guest", an anonymous Firebase session ID is created without collecting your name or email.',
      '• Notifications: Scheduled gym, streak-at-risk, supplement, and hydration alerts are scheduled locally on your device via Android/iOS notification APIs.',
    ],
  },
  {
    heading: '3. How We Use Information',
    body: [
      '• Display today’s scheduled workout, streak count, and Cheat Day shields inside the app and on your home-screen widget.',
      '• Compute personal records (PRs), volume analytics, and your calendar consistency heatmap locally.',
      '• Send user-configured local reminders when enabled in Settings.',
      '• Authenticate your account session when you sign in via Google or Guest mode.',
    ],
  },
  {
    heading: '4. Data Sharing & Third-Party Services',
    body: [
      'We do not sell, rent, or trade your personal or fitness data to advertisers or third parties. The app uses Google Firebase Authentication / Google Sign-In strictly for optional user authentication. When you manually export a JSON or CSV backup from Settings, that file is shared only with the destination you select.',
    ],
  },
  {
    heading: '5. Data Retention, Export & Deletion',
    body: [
      'Your workout data stays on your device until you delete it or uninstall the app. You can export a full JSON backup or CSV workout history at any time from Settings. To request deletion of your Firebase authentication account, contact us at the email below or manage your connected Google account permissions.',
    ],
  },
  {
    heading: '6. Children’s Privacy',
    body: [
      `${BRANDING.appName} is not directed to children under 13 (or the applicable minimum age in your jurisdiction), and we do not knowingly collect personal information from children.`,
    ],
  },
  {
    heading: '7. Changes & Contact Us',
    body: [
      `We may update this Privacy Policy from time to time. Changes take effect when posted in the app or on our store listing. Questions or privacy requests? Contact us at ${BRANDING.supportEmail}.`,
    ],
  },
];

export const TERMS_SECTIONS: LegalSection[] = [
  {
    heading: '1. Acceptance of Terms',
    body: [
      `By downloading or using ${BRANDING.appName}, you agree to these Terms & Conditions. If you do not agree, please discontinue use of the app.`,
    ],
  },
  {
    heading: '2. Fitness & Health Disclaimer',
    body: [
      `${BRANDING.appName} is a workout logging, scheduling, and habit-tracking tool for informational purposes only. It is not a medical device and does not provide medical, nutritional, or professional coaching advice. Always consult a qualified healthcare or fitness professional before starting or modifying an exercise program, and stop immediately if you experience pain, dizziness, or injury.`,
    ],
  },
  {
    heading: '3. License & Acceptable Use',
    body: [
      `We grant you a personal, non-exclusive, non-transferable, revocable license to use ${BRANDING.appName} for personal fitness tracking. You agree not to reverse-engineer, redistribute, resell, or misuse the app or its authentication services.`,
    ],
  },
  {
    heading: '4. Accounts & Local Data Responsibility',
    body: [
      `Because ${BRANDING.appName} is offline-first, your workout history is stored locally on your device. Uninstalling the app or clearing app storage can permanently erase local logs unless you export a JSON backup in Settings beforehand. You are responsible for maintaining your own backups and securing your device.`,
    ],
  },
  {
    heading: '5. Notifications & Home-Screen Widgets',
    body: [
      'Workout reminders, streak-at-risk alerts, and home-screen widget refresh intervals depend on device operating system policies, battery optimization settings, and granted permissions. We do not guarantee exact delivery timing of local alerts or background widget refreshes.',
    ],
  },
  {
    heading: '6. Disclaimer of Warranties & Limitation of Liability',
    body: [
      `${BRANDING.appName} is provided on an "AS IS" and "AS AVAILABLE" basis without warranties of any kind. To the maximum extent permitted by law, the developer shall not be liable for any indirect, incidental, or consequential damages, personal injury, or data loss arising from your use of the app.`,
    ],
  },
  {
    heading: '7. Updates & Contact',
    body: [
      `We may update these Terms & Conditions as new features are introduced. Continued use after updates constitutes acceptance of the revised terms. Contact: ${BRANDING.supportEmail}.`,
    ],
  },
];

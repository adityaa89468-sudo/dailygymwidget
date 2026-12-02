export const ADMOB_IDS = {
  appId: 'ca-app-pub-9364231981895017~8315283879',
  interstitial: 'ca-app-pub-9364231981895017/5253161713',
  nativeAdvanced: 'ca-app-pub-9364231981895017/3532226793',
  appOpen: 'ca-app-pub-9364231981895017/4702050260',
} as const;

// Generous cooldowns so ads never interrupt or disturb the user
export const AD_COOLDOWNS_MS = {
  appOpen: 4 * 60 * 60 * 1000, // At most once every 4 hours on warm resume
  interstitial: 12 * 60 * 60 * 1000, // At most once every 12 hours post-workout
  minBackgroundBeforeAppOpen: 30 * 1000, // Only after 30s+ in background
} as const;

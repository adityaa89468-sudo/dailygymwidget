export function getGoogleMobileAdsModule(): null {
  return null;
}

export function getAdUnitId(_kind: 'appOpen' | 'interstitial' | 'nativeAdvanced'): string | null {
  return null;
}

export async function initAdMob(): Promise<void> {
  // No-op on web
}

export async function maybeShowAppOpenAd(_options: {
  currentSegment?: string;
  backgroundDurationMs: number;
}): Promise<boolean> {
  return false;
}

export async function maybeShowPostWorkoutInterstitial(_options: {
  hasPR: boolean;
  totalWorkoutsCompleted: number;
}): Promise<boolean> {
  return false;
}

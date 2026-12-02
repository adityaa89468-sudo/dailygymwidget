import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform, TurboModuleRegistry } from 'react-native';
import type * as GoogleMobileAdsModule from 'react-native-google-mobile-ads';
import { AD_COOLDOWNS_MS, ADMOB_IDS } from '../config/admob';

const LAST_APP_OPEN_KEY = '@ironpulse/last_app_open_ad_ts';
const LAST_INTERSTITIAL_KEY = '@ironpulse/last_interstitial_ad_ts';

let initialized = false;
let appOpenAd: GoogleMobileAdsModule.AppOpenAd | null = null;
let appOpenLoaded = false;
let interstitialAd: GoogleMobileAdsModule.InterstitialAd | null = null;
let interstitialLoaded = false;

export function getGoogleMobileAdsModule(): typeof GoogleMobileAdsModule | null {
  if (Platform.OS === 'web') return null;
  try {
    // Only require when the native module is compiled into the binary (skips Expo Go safely)
    if (!TurboModuleRegistry.get('RNGoogleMobileAdsModule')) {
      return null;
    }
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('react-native-google-mobile-ads') as typeof GoogleMobileAdsModule;
  } catch {
    return null;
  }
}

export function getAdUnitId(kind: 'appOpen' | 'interstitial' | 'nativeAdvanced'): string | null {
  const ads = getGoogleMobileAdsModule();
  if (!ads) return null;
  if (__DEV__) {
    switch (kind) {
      case 'appOpen':
        return ads.TestIds.APP_OPEN;
      case 'interstitial':
        return ads.TestIds.INTERSTITIAL;
      case 'nativeAdvanced':
        return ads.TestIds.NATIVE;
    }
  }
  return ADMOB_IDS[kind];
}

function preloadAppOpenAd(): void {
  const ads = getGoogleMobileAdsModule();
  const unitId = getAdUnitId('appOpen');
  if (!ads || !unitId) return;

  try {
    appOpenLoaded = false;
    const ad = ads.AppOpenAd.createForAdRequest(unitId, {
      requestNonPersonalizedAdsOnly: true,
    });

    ad.addAdEventListener(ads.AdEventType.LOADED, () => {
      appOpenLoaded = true;
    });
    ad.addAdEventListener(ads.AdEventType.CLOSED, () => {
      appOpenLoaded = false;
      preloadAppOpenAd();
    });
    ad.addAdEventListener(ads.AdEventType.ERROR, () => {
      appOpenLoaded = false;
    });

    appOpenAd = ad;
    ad.load();
  } catch {
    appOpenLoaded = false;
  }
}

function preloadInterstitialAd(): void {
  const ads = getGoogleMobileAdsModule();
  const unitId = getAdUnitId('interstitial');
  if (!ads || !unitId) return;

  try {
    interstitialLoaded = false;
    const ad = ads.InterstitialAd.createForAdRequest(unitId, {
      requestNonPersonalizedAdsOnly: true,
    });

    ad.addAdEventListener(ads.AdEventType.LOADED, () => {
      interstitialLoaded = true;
    });
    ad.addAdEventListener(ads.AdEventType.CLOSED, () => {
      interstitialLoaded = false;
      preloadInterstitialAd();
    });
    ad.addAdEventListener(ads.AdEventType.ERROR, () => {
      interstitialLoaded = false;
    });

    interstitialAd = ad;
    ad.load();
  } catch {
    interstitialLoaded = false;
  }
}

export async function initAdMob(): Promise<void> {
  if (initialized) return;
  const ads = getGoogleMobileAdsModule();
  if (!ads) return;

  initialized = true;
  try {
    await ads.default().initialize();
    preloadAppOpenAd();
    preloadInterstitialAd();
  } catch {
    // Non-fatal if AdMob fails to initialize offline
  }
}

async function isCooldownPassed(storageKey: string, cooldownMs: number): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(storageKey);
    if (!raw) return true;
    const lastTs = Number(raw);
    if (!Number.isFinite(lastTs)) return true;
    return Date.now() - lastTs >= cooldownMs;
  } catch {
    return false;
  }
}

export async function maybeShowAppOpenAd(options: {
  currentSegment?: string;
  backgroundDurationMs: number;
}): Promise<boolean> {
  if (options.backgroundDurationMs < AD_COOLDOWNS_MS.minBackgroundBeforeAppOpen) {
    return false;
  }

  // Never disturb during sign-in, weekly setup, or active workout logging
  if (
    options.currentSegment === 'login' ||
    options.currentSegment === 'setup-split' ||
    options.currentSegment === 'workout' ||
    options.currentSegment === 'legal'
  ) {
    return false;
  }

  if (!appOpenLoaded || !appOpenAd) {
    preloadAppOpenAd();
    return false;
  }

  const allowed = await isCooldownPassed(LAST_APP_OPEN_KEY, AD_COOLDOWNS_MS.appOpen);
  if (!allowed) return false;

  try {
    await AsyncStorage.setItem(LAST_APP_OPEN_KEY, String(Date.now()));
    appOpenLoaded = false;
    await appOpenAd.show();
    return true;
  } catch {
    return false;
  }
}

export async function maybeShowPostWorkoutInterstitial(options: {
  hasPR: boolean;
  totalWorkoutsCompleted: number;
}): Promise<boolean> {
  // Never interrupt PR celebrations or first-time workout completion
  if (options.hasPR || options.totalWorkoutsCompleted < 2) {
    return false;
  }

  if (!interstitialLoaded || !interstitialAd) {
    preloadInterstitialAd();
    return false;
  }

  const allowed = await isCooldownPassed(
    LAST_INTERSTITIAL_KEY,
    AD_COOLDOWNS_MS.interstitial
  );
  if (!allowed) return false;

  try {
    await AsyncStorage.setItem(LAST_INTERSTITIAL_KEY, String(Date.now()));
    interstitialLoaded = false;
    await interstitialAd.show();
    return true;
  } catch {
    return false;
  }
}

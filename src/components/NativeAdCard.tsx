import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import type { NativeAd as NativeAdType } from 'react-native-google-mobile-ads';
import { getAdUnitId, getGoogleMobileAdsModule } from '../services/ads';
import { COLORS, RADII, SPACING } from '../theme/tokens';

/**
 * Quiet, unobtrusive Native Advanced Ad card.
 * Renders null when no ad is loaded, offline, on web, or in Expo Go.
 */
export function NativeAdCard() {
  const [nativeAd, setNativeAd] = useState<NativeAdType | null>(null);
  const ads = getGoogleMobileAdsModule();

  useEffect(() => {
    const unitId = getAdUnitId('nativeAdvanced');
    if (!ads || !unitId) return;

    let mounted = true;
    let loadedAd: NativeAdType | null = null;

    ads.NativeAd.createForAdRequest(unitId, {
      requestNonPersonalizedAdsOnly: true,
    })
      .then((ad) => {
        if (!mounted) {
          ad.destroy();
          return;
        }
        loadedAd = ad;
        setNativeAd(ad);
      })
      .catch(() => {
        // Silently ignore load failures so UI is never disturbed
      });

    return () => {
      mounted = false;
      loadedAd?.destroy();
    };
  }, [ads]);

  if (!ads || !nativeAd) {
    return null;
  }

  const { NativeAdView, NativeAsset, NativeAssetType } = ads;

  return (
    <View style={styles.wrapper}>
      <NativeAdView nativeAd={nativeAd} style={styles.card}>
        <View style={styles.topRow}>
          <View style={styles.adBadge}>
            <Text style={styles.adBadgeText}>AD</Text>
          </View>
          {nativeAd.advertiser ? (
            <NativeAsset assetType={NativeAssetType.ADVERTISER}>
              <Text style={styles.advertiser} numberOfLines={1}>
                {nativeAd.advertiser}
              </Text>
            </NativeAsset>
          ) : null}
        </View>

        <View style={styles.bodyRow}>
          {nativeAd.icon?.url ? (
            <NativeAsset assetType={NativeAssetType.ICON}>
              <Image source={{ uri: nativeAd.icon.url }} style={styles.icon} />
            </NativeAsset>
          ) : null}

          <View style={styles.textCol}>
            <NativeAsset assetType={NativeAssetType.HEADLINE}>
              <Text style={styles.headline} numberOfLines={1}>
                {nativeAd.headline}
              </Text>
            </NativeAsset>
            {nativeAd.body ? (
              <NativeAsset assetType={NativeAssetType.BODY}>
                <Text style={styles.body} numberOfLines={2}>
                  {nativeAd.body}
                </Text>
              </NativeAsset>
            ) : null}
          </View>

          {nativeAd.callToAction ? (
            <NativeAsset assetType={NativeAssetType.CALL_TO_ACTION}>
              <Text style={styles.cta}>{nativeAd.callToAction}</Text>
            </NativeAsset>
          ) : null}
        </View>
      </NativeAdView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginTop: SPACING.lg,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  adBadge: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  adBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: COLORS.textMuted,
    letterSpacing: 0.5,
  },
  advertiser: {
    fontSize: 11,
    color: COLORS.textMuted,
    flex: 1,
  },
  bodyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceElevated,
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  headline: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  body: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 16,
  },
  cta: {
    backgroundColor: COLORS.surfaceElevated,
    color: COLORS.accent,
    fontSize: 12,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RADII.sm,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    overflow: 'hidden',
  },
});

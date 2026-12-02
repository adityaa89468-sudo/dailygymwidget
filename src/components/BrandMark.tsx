import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { BRANDING } from '../constants/branding';
import { COLORS } from '../theme/tokens';

const LOGO_MINI = require('../../assets/logo-mini.png');

interface BrandMarkProps {
  /** Square icon badge size in dp. */
  size?: number;
  /** Render the two-tone GymPulse wordmark next to or below the icon. */
  showWordmark?: boolean;
  /** Stack icon above wordmark (for splash/hero) instead of inline row. */
  vertical?: boolean;
  /** Font size for the GymPulse wordmark. */
  wordmarkSize?: number;
  /** Optional subtitle/tagline shown below the wordmark in vertical mode. */
  showTagline?: boolean;
}

/**
 * Reusable GymPulse mini logo badge and two-tone wordmark.
 */
export function BrandMark({
  size = 32,
  showWordmark = true,
  vertical = false,
  wordmarkSize = 18,
  showTagline = false,
}: BrandMarkProps) {
  const radius = Math.round(size * 0.28);

  return (
    <View style={[styles.root, vertical ? styles.vertical : styles.horizontal]}>
      <View
        style={[
          styles.badge,
          {
            width: size,
            height: size,
            borderRadius: radius,
          },
        ]}
      >
        <Image
          source={LOGO_MINI}
          style={{
            width: size - 4,
            height: size - 4,
            borderRadius: Math.max(4, radius - 2),
          }}
          resizeMode="cover"
        />
      </View>

      {showWordmark && (
        <View style={vertical ? styles.verticalTextWrap : undefined}>
          <Text style={[styles.wordmark, { fontSize: wordmarkSize }]}>
            <Text style={styles.wordmarkGym}>Gym</Text>
            <Text style={styles.wordmarkPulse}>Pulse</Text>
          </Text>
          {showTagline && vertical && (
            <Text style={styles.tagline}>{BRANDING.tagline.toUpperCase()}</Text>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
  },
  horizontal: {
    flexDirection: 'row',
    gap: 10,
  },
  vertical: {
    flexDirection: 'column',
    gap: 14,
  },
  badge: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  verticalTextWrap: {
    alignItems: 'center',
    gap: 6,
  },
  wordmark: {
    fontWeight: '900',
    letterSpacing: -0.3,
  },
  wordmarkGym: {
    color: COLORS.textPrimary,
  },
  wordmarkPulse: {
    color: COLORS.accent,
  },
  tagline: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.8,
    color: COLORS.textSecondary,
  },
});

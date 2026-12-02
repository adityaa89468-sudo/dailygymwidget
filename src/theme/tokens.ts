export const COLORS = {
  bg: '#0A0B0E',
  surface: '#13151B',
  surfaceElevated: '#1C1F28',
  surfacePressed: '#252936',
  border: '#262A36',
  borderStrong: '#343A4A',

  textPrimary: '#F5F7FA',
  textSecondary: '#9CA3B4',
  textMuted: '#636A7B',
  textInverse: '#0A0B0E',

  // Primary energetic accent: Neon Lime
  accent: '#CCFF00',
  accentMuted: 'rgba(204, 255, 0, 0.14)',
  accentBorder: 'rgba(204, 255, 0, 0.35)',

  // Secondary energetic accent: Electric Orange (streaks, PRs, alerts)
  orange: '#FF6B00',
  orangeMuted: 'rgba(255, 107, 0, 0.16)',
  orangeBorder: 'rgba(255, 107, 0, 0.4)',

  // Semantic colors
  success: '#22C55E',
  successMuted: 'rgba(34, 197, 94, 0.16)',
  cyan: '#22D3EE',
  cyanMuted: 'rgba(34, 211, 238, 0.15)',
  warning: '#FACC15',
  warningMuted: 'rgba(250, 204, 21, 0.15)',
  danger: '#EF4444',
  dangerMuted: 'rgba(239, 68, 68, 0.16)',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
} as const;

export const RADII = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;

export const HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };

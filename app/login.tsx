import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import { BrandMark } from '../src/components/BrandMark';
import { GOOGLE_OAUTH_CONFIG } from '../src/config/firebase';
import { useAuthStore } from '../src/store/useAuthStore';
import { COLORS, RADII, SPACING } from '../src/theme/tokens';

WebBrowser.maybeCompleteAuthSession();

export default function LoginScreen() {
  const router = useRouter();
  const {
    isBusy,
    error,
    loginWithGoogleIdToken,
    loginWithGooglePopup,
    loginAsGuest,
    clearError,
  } = useAuthStore();

  const [hasConsented, setHasConsented] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);

  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId: GOOGLE_OAUTH_CONFIG.webClientId,
    webClientId: GOOGLE_OAUTH_CONFIG.webClientId,
    androidClientId: GOOGLE_OAUTH_CONFIG.androidClientId,
    iosClientId: GOOGLE_OAUTH_CONFIG.iosClientId,
    selectAccount: true,
  });

  useEffect(() => {
    if (response?.type === 'success') {
      const idToken =
        response.params?.id_token ?? response.authentication?.idToken;
      if (idToken) {
        loginWithGoogleIdToken(idToken);
      } else {
        setConsentError('Google sign-in did not return an ID token. Please try again.');
      }
    } else if (response?.type === 'error') {
      setConsentError(
        response.error?.message ?? 'Google sign-in failed. Please try again.'
      );
    }
  }, [response, loginWithGoogleIdToken]);

  const toggleConsent = () => {
    setHasConsented((prev) => {
      const next = !prev;
      if (next) setConsentError(null);
      return next;
    });
  };

  const handleGooglePress = async () => {
    clearError();
    if (!hasConsented) {
      setConsentError('Please check the consent box below before logging in.');
      return;
    }
    setConsentError(null);
    if (Platform.OS === 'web') {
      await loginWithGooglePopup();
      return;
    }
    await promptAsync();
  };

  const handleGuestPress = async () => {
    clearError();
    if (!hasConsented) {
      setConsentError('Please check the consent box below before logging in.');
      return;
    }
    setConsentError(null);
    await loginAsGuest();
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.container}>
        {/* Brand Header */}
        <View style={styles.brandSection}>
          <View style={styles.brandLockup}>
            <BrandMark size={64} vertical wordmarkSize={30} />
          </View>
          <Text style={styles.headline}>Train Hard.{"\n"}Never Break the Chain.</Text>
          <Text style={styles.subheadline}>
            Simple daily workout logging, streaks, and home widget.
          </Text>
        </View>

        {/* Auth Actions */}
        <View style={styles.actions}>
          {(error || consentError) && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
              <Text style={styles.errorText}>{error ?? consentError}</Text>
            </View>
          )}

          {/* Login Consent Checkmark (starts empty) */}
          <TouchableOpacity
            style={[
              styles.consentRow,
              consentError && !hasConsented && styles.consentRowError,
            ]}
            onPress={toggleConsent}
            activeOpacity={0.8}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: hasConsented }}
          >
            <View
              style={[
                styles.checkbox,
                hasConsented && styles.checkboxChecked,
                consentError && !hasConsented && styles.checkboxError,
              ]}
            >
              {hasConsented && (
                <Ionicons name="checkmark" size={15} color={COLORS.textInverse} />
              )}
            </View>
            <Text style={styles.consentText}>
              I consent to log in to GymPulse and agree to the Privacy Policy and Terms & Conditions.
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.googleBtn,
              (!hasConsented || isBusy || (Platform.OS !== 'web' && !request)) && styles.btnDisabled,
            ]}
            onPress={handleGooglePress}
            disabled={isBusy || (Platform.OS !== 'web' && !request)}
            activeOpacity={0.85}
          >
            {isBusy ? (
              <ActivityIndicator color={COLORS.textInverse} />
            ) : (
              <>
                <Ionicons name="logo-google" size={20} color={COLORS.textInverse} />
                <Text style={styles.googleBtnText}>CONTINUE WITH GOOGLE</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.guestBtn,
              (!hasConsented || isBusy) && styles.btnDisabled,
            ]}
            onPress={handleGuestPress}
            disabled={isBusy}
            activeOpacity={0.8}
          >
            <Text style={styles.guestBtnText}>Continue as Guest</Text>
          </TouchableOpacity>

          <View style={styles.legalLinksRow}>
            <TouchableOpacity onPress={() => router.push('/legal?tab=privacy')}>
              <Text style={styles.legalLink}>Privacy Policy</Text>
            </TouchableOpacity>
            <Text style={styles.legalDot}>•</Text>
            <TouchableOpacity onPress={() => router.push('/legal?tab=terms')}>
              <Text style={styles.legalLink}>Terms & Conditions</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  container: {
    flex: 1,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.xxl,
    justifyContent: 'space-between',
  },
  brandSection: {
    marginTop: SPACING.xxl,
    alignItems: 'center',
  },
  brandLockup: {
    marginBottom: SPACING.lg,
  },
  headline: {
    fontSize: 28,
    fontWeight: '900',
    color: COLORS.textPrimary,
    lineHeight: 34,
    textAlign: 'center',
    marginBottom: SPACING.sm,
  },
  subheadline: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
    textAlign: 'center',
  },
  actions: {
    gap: SPACING.sm,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerMuted,
    borderRadius: RADII.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
  },
  errorText: {
    flex: 1,
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: '600',
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  consentRowError: {
    borderColor: 'rgba(239, 68, 68, 0.55)',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.borderStrong,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  checkboxError: {
    borderColor: COLORS.danger,
  },
  consentText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
    fontWeight: '600',
  },
  googleBtn: {
    backgroundColor: COLORS.accent,
    borderRadius: RADII.md,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  btnDisabled: {
    opacity: 0.65,
  },
  googleBtnText: {
    color: COLORS.textInverse,
    fontSize: 15,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  guestBtn: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.md,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
  },
  guestBtnText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  footerNote: {
    textAlign: 'center',
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 4,
  },
  legalLinksRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  legalLink: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textDecorationLine: 'underline',
  },
  legalDot: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
});

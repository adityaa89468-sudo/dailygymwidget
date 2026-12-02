import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BRANDING } from '../src/constants/branding';
import { PRIVACY_POLICY_SECTIONS, TERMS_SECTIONS } from '../src/constants/legal';
import { COLORS, RADII, SPACING } from '../src/theme/tokens';

type LegalTab = 'privacy' | 'terms';

export default function LegalScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const initialTab: LegalTab = params.tab === 'terms' ? 'terms' : 'privacy';
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);

  const sections = activeTab === 'privacy' ? PRIVACY_POLICY_SECTIONS : TERMS_SECTIONS;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Top Bar */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => router.back()}
          activeOpacity={0.8}
        >
          <Ionicons name="chevron-back" size={20} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>
            {activeTab === 'privacy' ? 'Privacy Policy' : 'Terms & Conditions'}
          </Text>
          <Text style={styles.headerSub}>
            {BRANDING.appName} • Effective {BRANDING.effectiveDate}
          </Text>
        </View>
      </View>

      {/* Switcher */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'privacy' && styles.tabBtnActive]}
          onPress={() => setActiveTab('privacy')}
          activeOpacity={0.85}
        >
          <Ionicons
            name="shield-checkmark-outline"
            size={16}
            color={activeTab === 'privacy' ? COLORS.textInverse : COLORS.textSecondary}
          />
          <Text style={[styles.tabText, activeTab === 'privacy' && styles.tabTextActive]}>
            Privacy Policy
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'terms' && styles.tabBtnActive]}
          onPress={() => setActiveTab('terms')}
          activeOpacity={0.85}
        >
          <Ionicons
            name="document-text-outline"
            size={16}
            color={activeTab === 'terms' ? COLORS.textInverse : COLORS.textSecondary}
          />
          <Text style={[styles.tabText, activeTab === 'terms' && styles.tabTextActive]}>
            Terms & Conditions
          </Text>
        </TouchableOpacity>
      </View>

      {/* Document Content */}
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.metaCard}>
          <Text style={styles.metaTitle}>{BRANDING.playStoreTitle}</Text>
          <Text style={styles.metaText}>
            Contact: {BRANDING.supportEmail} • Version {BRANDING.version}
          </Text>
        </View>

        {sections.map((section) => (
          <View key={section.heading} style={styles.sectionCard}>
            <Text style={styles.sectionHeading}>{section.heading}</Text>
            {section.body.map((paragraph, idx) => (
              <Text key={idx} style={styles.sectionBody}>
                {paragraph}
              </Text>
            ))}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  headerSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  tabBar: {
    flexDirection: 'row',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabBtnActive: {
    backgroundColor: COLORS.accent,
    borderColor: COLORS.accent,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: COLORS.textInverse,
  },
  scroll: {
    padding: SPACING.lg,
    gap: SPACING.md,
    paddingBottom: 40,
  },
  metaCard: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  metaTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.accent,
  },
  metaText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: SPACING.sm,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
  },
  sectionBody: {
    fontSize: 13,
    lineHeight: 20,
    color: COLORS.textSecondary,
  },
});

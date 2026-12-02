import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { CalendarHeatmap } from '../../src/components/CalendarHeatmap';
import { NativeAdCard } from '../../src/components/NativeAdCard';
import { useGymStore } from '../../src/store/useGymStore';
import { COLORS, RADII, SPACING } from '../../src/theme/tokens';

export default function AnalyticsStreaksScreen() {
  const { profile, analytics, personalRecords, bodyWeightLogs, logBodyWeight } = useGymStore();
  const [bwInput, setBwInput] = useState(
    profile?.currentBodyWeight ? String(profile.currentBodyWeight) : ''
  );

  const unit = profile?.weightUnit ?? 'kg';

  const handleLogWeight = async () => {
    const val = parseFloat(bwInput);
    if (!Number.isFinite(val) || val <= 0) {
      Alert.alert('Invalid Weight', 'Enter a valid positive body weight.');
      return;
    }
    await logBodyWeight(val);
    Alert.alert('Body Weight Saved', `Logged ${val} ${unit} for today.`);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.pageTitle}>Analytics & Streaks</Text>

        {/* Top Dual Metrics */}
        <View style={styles.gridRow}>
          <View style={[styles.statCard, { borderColor: COLORS.orangeBorder }]}>
            <Ionicons name="flame" size={22} color={COLORS.orange} />
            <Text style={styles.statValue}>{analytics.overallStreakDays}d</Text>
            <Text style={styles.statLabel}>Overall Gym Streak</Text>
            <Text style={styles.statHint}>Best: {analytics.longestOverallStreakDays}d</Text>
          </View>

          <View style={[styles.statCard, { borderColor: 'rgba(34, 211, 238, 0.35)' }]}>
            <Ionicons name="shield-checkmark" size={22} color={COLORS.cyan} />
            <Text style={[styles.statValue, { color: COLORS.cyan }]}>
              {analytics.cheatDays.available}
            </Text>
            <Text style={styles.statLabel}>Cheat Days Left</Text>
            <Text style={styles.statHint}>
              {analytics.cheatDays.usedThisMonth} used this month
            </Text>
          </View>
        </View>

        {/* GitHub-Style Calendar Heatmap */}
        <CalendarHeatmap cells={analytics.heatmap} />

        {/* Activity / Muscle Group Streaks */}
        <Text style={styles.sectionTitle}>Activity & Muscle-Group Streaks</Text>
        <View style={styles.listCard}>
          {analytics.activityStreaks.map((act, idx) => (
            <View
              key={act.activityKey}
              style={[
                styles.actRow,
                idx < analytics.activityStreaks.length - 1 && styles.rowBorder,
              ]}
            >
              <View>
                <Text style={styles.actName}>{act.label}</Text>
                <Text style={styles.actMeta}>
                  {act.currentSessions} consecutive sessions • Best {act.longestSessions}
                </Text>
              </View>
              <View style={styles.weekPill}>
                <Text style={styles.weekPillText}>{act.currentWeeks} wks</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Body Weight Quick Log */}
        <Text style={styles.sectionTitle}>Body Weight Tracker</Text>
        <View style={styles.bwCard}>
          <View style={styles.bwInputRow}>
            <TextInput
              style={styles.bwInput}
              keyboardType="decimal-pad"
              value={bwInput}
              onChangeText={setBwInput}
              placeholder={`Current weight (${unit})`}
              placeholderTextColor={COLORS.textMuted}
            />
            <TouchableOpacity style={styles.bwBtn} onPress={handleLogWeight}>
              <Text style={styles.bwBtnText}>LOG {unit.toUpperCase()}</Text>
            </TouchableOpacity>
          </View>

          {bodyWeightLogs.slice(0, 4).map((bw) => (
            <View key={bw.id} style={styles.bwHistoryRow}>
              <Text style={styles.bwDate}>{bw.date}</Text>
              <Text style={styles.bwVal}>
                {bw.weight} {bw.unit}
              </Text>
            </View>
          ))}
        </View>

        {/* Personal Records Leaderboard */}
        <Text style={styles.sectionTitle}>Personal Records (PRs)</Text>
        <View style={styles.listCard}>
          {personalRecords.length === 0 ? (
            <Text style={styles.emptyText}>
              Complete sets in the Workout Logger to automatically track your PRs.
            </Text>
          ) : (
            personalRecords.map((pr, idx) => (
              <View
                key={pr.id}
                style={[styles.actRow, idx < personalRecords.length - 1 && styles.rowBorder]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.actName}>{pr.exerciseName}</Text>
                  <Text style={styles.actMeta}>Est. 1RM: {pr.estimated1RM} {unit}</Text>
                </View>
                <Text style={styles.prValue}>
                  {pr.maxWeight} {unit} × {pr.repsAtMax}
                </Text>
              </View>
            ))
          )}
        </View>

        <NativeAdCard />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: SPACING.lg, paddingBottom: 40 },
  pageTitle: { fontSize: 24, fontWeight: '800', color: COLORS.textPrimary, marginBottom: SPACING.lg },
  gridRow: { flexDirection: 'row', gap: SPACING.md, marginBottom: SPACING.lg },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    borderWidth: 1,
  },
  statValue: {
    fontSize: 30,
    fontWeight: '900',
    color: COLORS.orange,
    marginTop: SPACING.xs,
  },
  statLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary, marginTop: 2 },
  statHint: { fontSize: 11, color: COLORS.textSecondary, marginTop: 4 },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  listCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.md,
  },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.border },
  actName: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  actMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  weekPill: {
    backgroundColor: COLORS.accentMuted,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADII.pill,
  },
  weekPillText: { color: COLORS.accent, fontWeight: '800', fontSize: 12 },
  bwCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  bwInputRow: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.sm },
  bwInput: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 12,
    color: COLORS.textPrimary,
    fontWeight: '700',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  bwBtn: {
    backgroundColor: COLORS.accent,
    borderRadius: RADII.md,
    paddingHorizontal: SPACING.lg,
    justifyContent: 'center',
  },
  bwBtnText: { color: COLORS.textInverse, fontWeight: '900', fontSize: 12 },
  bwHistoryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  bwDate: { color: COLORS.textSecondary, fontSize: 12 },
  bwVal: { color: COLORS.textPrimary, fontWeight: '700', fontSize: 13 },
  prValue: { color: COLORS.accent, fontWeight: '800', fontSize: 14 },
  emptyText: { color: COLORS.textSecondary, fontSize: 13, paddingVertical: SPACING.md },
});

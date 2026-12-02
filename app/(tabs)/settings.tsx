import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { BrandMark } from '../../src/components/BrandMark';
import { BRANDING } from '../../src/constants/branding';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useGymStore } from '../../src/store/useGymStore';
import { COLORS, RADII, SPACING } from '../../src/theme/tokens';

export default function SettingsScreen() {
  const router = useRouter();
  const { profile, updateProfile } = useGymStore();
  const { user, logout, deleteAccount, isBusy: isAuthBusy } = useAuthStore();

  const [showTimingOptions, setShowTimingOptions] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConsentChecked, setDeleteConsentChecked] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (!profile) return null;

  const openDeleteModal = () => {
    setDeleteConsentChecked(false);
    setDeleteError(null);
    setDeleteModalOpen(true);
  };

  const closeDeleteModal = () => {
    if (isAuthBusy) return;
    setDeleteModalOpen(false);
    setDeleteConsentChecked(false);
    setDeleteError(null);
  };

  const handleConfirmDeleteAccount = async () => {
    if (!deleteConsentChecked || isAuthBusy) return;
    setDeleteError(null);
    const result = await deleteAccount();
    if (result.ok) {
      setDeleteModalOpen(false);
    } else {
      setDeleteError(result.error ?? 'Unable to delete account.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.pageTitle}>Settings</Text>

        {/* Account */}
        <Text style={styles.sectionTitle}>Account</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>
                {user?.isAnonymous
                  ? 'Guest (Offline Mode)'
                  : user?.displayName ?? 'Google Account'}
              </Text>
              <Text style={styles.rowHint}>
                {user?.email ?? `UID: ${user?.uid.slice(0, 10) ?? 'local'}`}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.signOutBtn}
              disabled={isAuthBusy}
              onPress={() => {
                if (Platform.OS === 'web') {
                  if (window.confirm('Sign out? Your local workouts remain saved on this device.')) {
                    logout();
                  }
                  return;
                }
                Alert.alert('Sign Out?', 'Your local workouts remain saved on this device.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Sign Out', style: 'destructive', onPress: () => logout() },
                ]);
              }}
            >
              <Text style={styles.signOutText}>
                {user?.isAnonymous ? 'Switch Account' : 'Sign Out'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Units & Profile */}
        <Text style={styles.sectionTitle}>Profile & Units</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Athlete Name</Text>
            <TextInput
              style={styles.inlineInput}
              value={profile.displayName}
              onChangeText={(val) => updateProfile({ displayName: val })}
            />
          </View>

          <View style={[styles.row, styles.rowBorder]}>
            <Text style={styles.rowLabel}>Weight Unit</Text>
            <View style={styles.unitGroup}>
              {(['kg', 'lbs'] as const).map((u) => (
                <TouchableOpacity
                  key={u}
                  style={[styles.unitBtn, profile.weightUnit === u && styles.unitBtnActive]}
                  onPress={() => updateProfile({ weightUnit: u })}
                >
                  <Text
                    style={[
                      styles.unitText,
                      profile.weightUnit === u && styles.unitTextActive,
                    ]}
                  >
                    {u.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* Reminders */}
        <Text style={styles.sectionTitle}>Reminders</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Pre-Gym Alert</Text>
              <Text style={styles.rowHint}>
                {profile.reminderLeadMinutes}m before {profile.preferredGymTime}
              </Text>
            </View>
            <Switch
              value={profile.gymReminderEnabled}
              onValueChange={(v) => updateProfile({ gymReminderEnabled: v })}
              trackColor={{ false: COLORS.border, true: COLORS.accent }}
              thumbColor={COLORS.textPrimary}
            />
          </View>

          <View style={[styles.row, styles.rowBorder]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Streak-at-Risk Alert</Text>
              <Text style={styles.rowHint}>Evening check at {profile.streakRiskTime}</Text>
            </View>
            <Switch
              value={profile.streakRiskEnabled}
              onValueChange={(v) => updateProfile({ streakRiskEnabled: v })}
              trackColor={{ false: COLORS.border, true: COLORS.orange }}
              thumbColor={COLORS.textPrimary}
            />
          </View>

          <View style={[styles.row, styles.rowBorder]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Creatine Reminder</Text>
              <Text style={styles.rowHint}>Daily at {profile.creatineReminderTime}</Text>
            </View>
            <Switch
              value={profile.creatineReminderEnabled}
              onValueChange={(v) => updateProfile({ creatineReminderEnabled: v })}
              trackColor={{ false: COLORS.border, true: COLORS.accent }}
              thumbColor={COLORS.textPrimary}
            />
          </View>

          <View style={[styles.row, styles.rowBorder]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Hydration Reminder</Text>
              <Text style={styles.rowHint}>Every {profile.hydrationIntervalHours}h</Text>
            </View>
            <Switch
              value={profile.hydrationReminderEnabled}
              onValueChange={(v) => updateProfile({ hydrationReminderEnabled: v })}
              trackColor={{ false: COLORS.border, true: COLORS.cyan }}
              thumbColor={COLORS.textPrimary}
            />
          </View>

          <TouchableOpacity
            style={[styles.row, styles.rowBorder]}
            onPress={() => setShowTimingOptions((prev) => !prev)}
            activeOpacity={0.75}
          >
            <Text style={[styles.rowHint, { color: COLORS.accent, fontWeight: '700' }]}>
              {showTimingOptions ? 'Hide schedule timing' : 'Customize schedule timing'}
            </Text>
            <Ionicons
              name={showTimingOptions ? 'chevron-up' : 'chevron-down'}
              size={16}
              color={COLORS.accent}
            />
          </TouchableOpacity>

          {showTimingOptions && (
            <>
              <View style={[styles.row, styles.rowBorder]}>
                <Text style={styles.rowLabel}>Gym Time (24h)</Text>
                <TextInput
                  style={styles.inlineInput}
                  value={profile.preferredGymTime}
                  onChangeText={(v) => updateProfile({ preferredGymTime: v })}
                  placeholder="18:00"
                  placeholderTextColor={COLORS.textMuted}
                />
              </View>

              <View style={[styles.row, styles.rowBorder]}>
                <Text style={styles.rowLabel}>Lead Time</Text>
                <View style={styles.unitGroup}>
                  {[30, 45, 60].map((mins) => (
                    <TouchableOpacity
                      key={mins}
                      style={[
                        styles.unitBtn,
                        profile.reminderLeadMinutes === mins && styles.unitBtnActive,
                      ]}
                      onPress={() => updateProfile({ reminderLeadMinutes: mins })}
                    >
                      <Text
                        style={[
                          styles.unitText,
                          profile.reminderLeadMinutes === mins && styles.unitTextActive,
                        ]}
                      >
                        {mins}m
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </>
          )}
        </View>

        {/* About & Legal */}
        <Text style={styles.sectionTitle}>About & Legal</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <BrandMark size={36} wordmarkSize={18} />
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.versionBadge}>v{BRANDING.version}</Text>
              <Text style={styles.rowHint}>Offline-first</Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.row, styles.rowBorder]}
            onPress={() => router.push('/legal?tab=privacy')}
            activeOpacity={0.75}
          >
            <View style={styles.legalRowLeft}>
              <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.accent} />
              <Text style={styles.rowLabel}>Privacy Policy</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.row, styles.rowBorder]}
            onPress={() => router.push('/legal?tab=terms')}
            activeOpacity={0.75}
          >
            <View style={styles.legalRowLeft}>
              <Ionicons name="document-text-outline" size={18} color={COLORS.accent} />
              <Text style={styles.rowLabel}>Terms & Conditions</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Danger Zone */}
        <Text style={[styles.sectionTitle, { color: COLORS.danger }]}>Danger Zone</Text>
        <View style={styles.dangerCard}>
          <View style={styles.dangerInfo}>
            <Text style={styles.rowLabel}>Delete Account</Text>
            <Text style={styles.rowHint}>
              Permanently remove your account and erase all local workout data on this device.
            </Text>
          </View>
          <TouchableOpacity
            style={styles.deleteAccountBtn}
            onPress={openDeleteModal}
            disabled={isAuthBusy}
            activeOpacity={0.8}
          >
            <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
            <Text style={styles.deleteAccountBtnText}>DELETE ACCOUNT</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <Modal
        visible={deleteModalOpen}
        animationType="slide"
        transparent
        onRequestClose={closeDeleteModal}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View style={styles.deleteModalTitleRow}>
                <Ionicons name="warning" size={22} color={COLORS.danger} />
                <Text style={[styles.modalTitle, { color: COLORS.danger }]}>
                  Delete Account?
                </Text>
              </View>
              <TouchableOpacity onPress={closeDeleteModal} disabled={isAuthBusy}>
                <Ionicons name="close" size={24} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={styles.warningBox}>
              <Text style={styles.warningTitle}>This action is permanent and irreversible.</Text>
              <Text style={styles.warningBody}>
                Deleting your account will permanently remove:
              </Text>
              <Text style={styles.warningBullet}>
                • Your {user?.isAnonymous ? 'Guest' : 'Google'} authentication account
              </Text>
              <Text style={styles.warningBullet}>
                • All workout logs, sets, personal records, streaks, and Cheat Day history
              </Text>
              <Text style={styles.warningBullet}>
                • Your custom exercises, body weight logs, and weekly split settings
              </Text>
            </View>

            <TouchableOpacity
              style={styles.consentRow}
              onPress={() => setDeleteConsentChecked((prev) => !prev)}
              activeOpacity={0.8}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: deleteConsentChecked }}
            >
              <View
                style={[
                  styles.checkbox,
                  deleteConsentChecked && styles.checkboxDangerChecked,
                ]}
              >
                {deleteConsentChecked && (
                  <Ionicons name="checkmark" size={15} color={COLORS.textPrimary} />
                )}
              </View>
              <Text style={styles.consentText}>
                I understand that deleting my account permanently erases my account and all local
                workout data, and cannot be undone.
              </Text>
            </TouchableOpacity>

            {deleteError && (
              <View style={styles.deleteErrorBox}>
                <Ionicons name="alert-circle" size={16} color={COLORS.danger} />
                <Text style={styles.deleteErrorText}>{deleteError}</Text>
              </View>
            )}

            <View style={styles.deleteModalActions}>
              <TouchableOpacity
                style={styles.cancelDeleteBtn}
                onPress={closeDeleteModal}
                disabled={isAuthBusy}
              >
                <Text style={styles.cancelDeleteText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.confirmDeleteBtn,
                  (!deleteConsentChecked || isAuthBusy) && styles.confirmDeleteBtnDisabled,
                ]}
                onPress={handleConfirmDeleteAccount}
                disabled={!deleteConsentChecked || isAuthBusy}
              >
                {isAuthBusy ? (
                  <ActivityIndicator size="small" color={COLORS.textPrimary} />
                ) : (
                  <Text style={styles.confirmDeleteText}>DELETE FOREVER</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { padding: SPACING.lg, paddingBottom: 40 },
  pageTitle: { fontSize: 24, fontWeight: '800', color: COLORS.textPrimary, marginBottom: SPACING.md },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textSecondary,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    paddingHorizontal: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.md,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: COLORS.border },
  rowLabel: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
  rowHint: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  inlineInput: {
    minWidth: 96,
    textAlign: 'right',
    color: COLORS.accent,
    fontWeight: '700',
    fontSize: 15,
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.sm,
  },
  unitGroup: { flexDirection: 'row', gap: 6 },
  unitBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADII.sm,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  unitBtnActive: { backgroundColor: COLORS.accent, borderColor: COLORS.accent },
  unitText: { fontSize: 12, fontWeight: '800', color: COLORS.textSecondary },
  unitTextActive: { color: COLORS.textInverse },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.78)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADII.xl,
    borderTopRightRadius: RADII.xl,
    padding: SPACING.lg,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderStrong,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary },
  signOutBtn: {
    backgroundColor: COLORS.dangerMuted,
    borderRadius: RADII.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
  },
  signOutText: { color: COLORS.danger, fontSize: 12, fontWeight: '800' },
  legalRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  versionBadge: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.accent,
  },
  dangerCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    gap: SPACING.md,
  },
  dangerInfo: {
    gap: 2,
  },
  deleteAccountBtn: {
    backgroundColor: COLORS.dangerMuted,
    borderRadius: RADII.md,
    paddingVertical: 12,
    paddingHorizontal: SPACING.md,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.45)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  deleteAccountBtnText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
  deleteModalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  warningBox: {
    backgroundColor: COLORS.dangerMuted,
    borderRadius: RADII.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    marginBottom: SPACING.md,
    gap: 4,
  },
  warningTitle: {
    color: COLORS.danger,
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 2,
  },
  warningBody: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 2,
  },
  warningBullet: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: SPACING.md,
    paddingVertical: 4,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxDangerChecked: {
    backgroundColor: COLORS.danger,
    borderColor: COLORS.danger,
  },
  consentText: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  deleteErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerMuted,
    borderRadius: RADII.sm,
    padding: SPACING.sm,
    marginBottom: SPACING.md,
  },
  deleteErrorText: {
    flex: 1,
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: '600',
  },
  deleteModalActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  cancelDeleteBtn: {
    flex: 1,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.md,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cancelDeleteText: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  confirmDeleteBtn: {
    flex: 1,
    backgroundColor: COLORS.danger,
    borderRadius: RADII.md,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmDeleteBtnDisabled: {
    opacity: 0.4,
  },
  confirmDeleteText: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.4,
  },
});

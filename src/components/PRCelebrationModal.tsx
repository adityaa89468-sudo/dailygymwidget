import React from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADII, SPACING } from '../theme/tokens';
import { PersonalRecord, WeightUnit } from '../types/models';

interface PRCelebrationModalProps {
  visible: boolean;
  prs: PersonalRecord[];
  unit: WeightUnit;
  onClose: () => void;
}

export function PRCelebrationModal({ visible, prs, unit, onClose }: PRCelebrationModalProps) {
  if (!visible || prs.length === 0) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.badge}>
            <Ionicons name="trophy" size={32} color={COLORS.orange} />
          </View>
          <Text style={styles.eyebrow}>NEW PERSONAL RECORD!</Text>
          <Text style={styles.title}>You Crushed a New Max</Text>

          <View style={styles.list}>
            {prs.map((pr) => (
              <View key={pr.exerciseId} style={styles.prRow}>
                <Text style={styles.prName}>{pr.exerciseName}</Text>
                <Text style={styles.prValue}>
                  {pr.maxWeight} {unit} × {pr.repsAtMax}
                </Text>
              </View>
            ))}
          </View>

          <TouchableOpacity style={styles.btn} onPress={onClose} activeOpacity={0.85}>
            <Text style={styles.btnText}>KEEP CRUSHING IT</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  card: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: RADII.xl,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.orangeBorder,
    alignItems: 'center',
  },
  badge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.orangeMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.orange,
    letterSpacing: 1.2,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: 4,
    marginBottom: SPACING.lg,
  },
  list: {
    width: '100%',
    gap: SPACING.sm,
    marginBottom: SPACING.xl,
  },
  prRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADII.md,
    padding: SPACING.md,
  },
  prName: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
    marginRight: SPACING.sm,
  },
  prValue: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.accent,
  },
  btn: {
    width: '100%',
    backgroundColor: COLORS.accent,
    borderRadius: RADII.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  btnText: {
    color: COLORS.textInverse,
    fontWeight: '800',
    fontSize: 15,
    letterSpacing: 0.5,
  },
});

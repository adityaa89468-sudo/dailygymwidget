import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { COLORS, RADII, SPACING } from '../theme/tokens';
import { DayOutcomeStatus, HeatmapCell } from '../types/models';

interface CalendarHeatmapProps {
  cells: HeatmapCell[];
}

function getCellColor(status: DayOutcomeStatus): string {
  switch (status) {
    case 'completed':
      return COLORS.accent;
    case 'cheat_freeze':
      return COLORS.cyan;
    case 'planned_rest':
      return '#232836';
    case 'missed':
      return 'rgba(239, 68, 68, 0.45)';
    case 'scheduled_pending':
      return COLORS.orange;
    case 'future':
    default:
      return '#171A23';
  }
}

export function CalendarHeatmap({ cells }: CalendarHeatmapProps) {
  // Group into 7-day columns (weeks) for GitHub-style horizontal grid
  const weeks = useMemo(() => {
    const columns: HeatmapCell[][] = [];
    for (let i = 0; i < cells.length; i += 7) {
      columns.push(cells.slice(i, i + 7));
    }
    return columns;
  }, [cells]);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Consistency Heatmap</Text>
        <Text style={styles.subtitle}>Last {cells.length} days</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.grid}>
        {weeks.map((week, wIdx) => (
          <View key={`week_${wIdx}`} style={styles.column}>
            {week.map((cell) => (
              <View
                key={cell.date}
                style={[styles.cell, { backgroundColor: getCellColor(cell.status) }]}
              />
            ))}
          </View>
        ))}
      </ScrollView>

      <View style={styles.legend}>
        <LegendItem color={COLORS.accent} label="Workout" />
        <LegendItem color={COLORS.cyan} label="Cheat Freeze" />
        <LegendItem color="#232836" label="Rest" />
        <LegendItem color="rgba(239, 68, 68, 0.55)" label="Missed" />
      </View>
    </View>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  grid: {
    flexDirection: 'row',
    gap: 4,
    paddingVertical: 4,
  },
  column: {
    flexDirection: 'column',
    gap: 4,
  },
  cell: {
    width: 13,
    height: 13,
    borderRadius: 3,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
    marginTop: SPACING.md,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 2,
  },
  legendText: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
});

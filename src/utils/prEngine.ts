import { PersonalRecord } from '../types/models';

/** Epley formula for estimated 1-Rep Max. */
export function calculateEstimated1RM(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return Math.round(weight * 10) / 10;
  return Math.round(weight * (1 + reps / 30) * 10) / 10;
}

export interface PRCheckResult {
  isWeightPR: boolean;
  isEstimated1RMPR: boolean;
  previousMaxWeight: number;
  newMaxWeight: number;
  estimated1RM: number;
}

/**
 * Evaluates a completed set against the user's current Personal Record
 * for that exercise and celebrates when a new max weight is lifted.
 */
export function evaluatePersonalRecord(
  weight: number,
  reps: number,
  existingPR: PersonalRecord | undefined
): PRCheckResult {
  const estimated1RM = calculateEstimated1RM(weight, reps);
  const previousMaxWeight = existingPR?.maxWeight ?? 0;
  const previous1RM = existingPR?.estimated1RM ?? 0;

  const isWeightPR = weight > 0 && reps > 0 && weight > previousMaxWeight;
  const isEstimated1RMPR = weight > 0 && reps > 0 && estimated1RM > previous1RM;

  return {
    isWeightPR,
    isEstimated1RMPR,
    previousMaxWeight,
    newMaxWeight: isWeightPR ? weight : previousMaxWeight,
    estimated1RM,
  };
}

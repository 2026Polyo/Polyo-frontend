// Maps how many lines were cleared in one move to a feedback tier. Both the clear sound and
// the on-board text burst use this so they always match.
export type ClearTier = "good" | "great" | "excellent";

export function getClearTier(cleared: number): ClearTier | null {
  if (cleared >= 4) return "excellent";
  if (cleared === 3) return "great";
  if (cleared === 2) return "good";
  return null;
}

/**
 * Step for the escalating combo sound: counts moves that cleared at least one line.
 * Separate from the scoring combo (`AugmentState.combo`), which counts lines and can be retained.
 */
export interface ComboStepCounter {
  /** Returns this move's step and advances, or undefined when nothing was cleared. */
  advance: (cleared: number) => number | undefined;
  reset: () => void;
}

export function createComboStepCounter(): ComboStepCounter {
  let step = 0;
  return {
    advance: (cleared) => (cleared > 0 ? step++ : undefined),
    reset: () => {
      step = 0;
    },
  };
}

export const CLEAR_TIER_LABEL: Record<ClearTier, string> = {
  good: "GOOD!",
  great: "GREAT!",
  excellent: "EXCELLENT!",
};

import { useState } from "react";
import {
  createComboStepCounter,
  type ComboStepCounter,
} from "../features/clearFeedback";

/** One combo-sound counter per screen, stable across renders. */
export function useComboStep(): ComboStepCounter {
  return useState(createComboStepCounter)[0];
}

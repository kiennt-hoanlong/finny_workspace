import { ISeedUpdateStep } from './seed-update-step';
import { pctCustomFormStep } from './steps/pct-custom-form.step';

/** Run in this order. A step stays here once it has run: another environment still needs it. */
export const SEED_UPDATE_STEPS: readonly ISeedUpdateStep[] = [pctCustomFormStep];

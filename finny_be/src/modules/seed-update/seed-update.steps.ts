import { ISeedUpdateStep } from './seed-update-step';
import { accountAttributesStep } from './steps/account-attributes.step';
import { accountChartStep } from './steps/account-chart.step';
import { cashFlowMappingsStep } from './steps/cash-flow-mappings.step';
import { hrDepartmentFlagStep } from './steps/hr-department-flag.step';
import { linkedEmployeeNamesStep } from './steps/linked-employee-names.step';
import { misaLookupStep } from './steps/misa-lookup.step';
import { pctCustomFormStep } from './steps/pct-custom-form.step';
import { reportLinesStep } from './steps/report-lines.step';
import { sampleEntriesStep } from './steps/sample-entries.step';
import { walkInPartnerStep } from './steps/walk-in-partner.step';

/**
 * Run in this order: the lookup of MISA points at accounts `account-chart-23-12` adds. A step stays
 * here once it has run: another environment still needs it. `cash-flow-mappings-413` is written but
 * waits for TASK-1306.
 */
export const SEED_UPDATE_STEPS: readonly ISeedUpdateStep[] = [
  pctCustomFormStep,
  accountAttributesStep,
  accountChartStep,
  reportLinesStep,
  sampleEntriesStep,
  cashFlowMappingsStep,
  misaLookupStep,
  linkedEmployeeNamesStep,
  hrDepartmentFlagStep,
  walkInPartnerStep,
];

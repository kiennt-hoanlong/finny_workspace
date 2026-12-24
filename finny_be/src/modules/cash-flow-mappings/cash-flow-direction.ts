import { ECashFlowDirection } from '@finny/shared';
import { CashFlowDirection } from '@prisma/client';

/** The mapping stores its direction in an enum of its own, older than the one of the cash lines. */
const FROM_COLUMN: Readonly<Record<CashFlowDirection, ECashFlowDirection>> = {
  [CashFlowDirection.INFLOW]: ECashFlowDirection.In,
  [CashFlowDirection.OUTFLOW]: ECashFlowDirection.Out,
};

const TO_COLUMN: Readonly<Record<ECashFlowDirection, CashFlowDirection>> = {
  [ECashFlowDirection.In]: CashFlowDirection.INFLOW,
  [ECashFlowDirection.Out]: CashFlowDirection.OUTFLOW,
};

export const fromDirectionColumn = (value: CashFlowDirection): ECashFlowDirection =>
  FROM_COLUMN[value];

export const toDirectionColumn = (value: ECashFlowDirection): CashFlowDirection => TO_COLUMN[value];

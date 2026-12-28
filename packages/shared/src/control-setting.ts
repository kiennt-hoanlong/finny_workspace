/**
 * FIN-02 UC 4.7: the control parameters of a company (Bảng 4.7d, QT-82) and the CEO's options
 * (Bảng 4.7e, QT-88), one value per company for every year. The values of `EControlSettingKey`
 * match the Prisma enum `ControlSettingKey`.
 */

export const EControlSettingKey = {
  PeriodLockDeadlineDay: 'PERIOD_LOCK_DEADLINE_DAY',
  FsIssueDeadlineDays: 'FS_ISSUE_DEADLINE_DAYS',
  CeoConfirmsThresholdChange: 'CEO_CONFIRMS_THRESHOLD_CHANGE',
  ReminderIntervalDays: 'REMINDER_INTERVAL_DAYS',
} as const;

export type EControlSettingKey = (typeof EControlSettingKey)[keyof typeof EControlSettingKey];

/** Tham số bước 2: the reason typed when the change takes effect at once. */
export const CONTROL_REASON_MAX_LENGTH = 1000;

export interface IControlSettingDefinition {
  key: EControlSettingKey;
  /** Bảng 4.7e: only a CEO of the company changes it, whatever the permission matrix says. */
  isCeoOption: boolean;
  /** On or off; the others are whole numbers from `min` to `max`. */
  isSwitch: boolean;
  defaultValue: number;
  min: number;
  max: number;
}

/** Bảng 4.7d, then Bảng 4.7e, in screen order. A switch stores 1 for on. */
export const CONTROL_SETTING_DEFINITIONS: readonly IControlSettingDefinition[] = [
  {
    key: EControlSettingKey.PeriodLockDeadlineDay,
    isCeoOption: false,
    isSwitch: false,
    defaultValue: 20,
    min: 1,
    max: 28,
  },
  {
    key: EControlSettingKey.FsIssueDeadlineDays,
    isCeoOption: false,
    isSwitch: false,
    defaultValue: 90,
    min: 1,
    max: 90,
  },
  {
    key: EControlSettingKey.CeoConfirmsThresholdChange,
    isCeoOption: true,
    isSwitch: true,
    defaultValue: 1,
    min: 0,
    max: 1,
  },
  {
    key: EControlSettingKey.ReminderIntervalDays,
    isCeoOption: true,
    isSwitch: false,
    defaultValue: 5,
    min: 1,
    max: 30,
  },
];

const DEFINITIONS_BY_KEY = new Map(CONTROL_SETTING_DEFINITIONS.map((item) => [item.key, item]));

export const findControlSettingDefinition = (
  key: EControlSettingKey,
): IControlSettingDefinition => {
  const definition = DEFINITIONS_BY_KEY.get(key);
  if (!definition) {
    throw new Error(`Unknown control setting ${key}`);
  }
  return definition;
};

/** A value waiting for the CEO (Tham số bước 1). */
export interface IPendingControlValue {
  requestId: string;
  value: number;
  /** The viewer sent it and may withdraw it (4c). */
  canWithdraw: boolean;
}

export interface IControlSetting {
  key: EControlSettingKey;
  /** The value in force; a switch is 1 or 0. */
  value: number;
  pending: IPendingControlValue | null;
  /** When the value was last saved (ISO date-time): the version an edit sends back. `null`: never. */
  updatedAt: string | null;
}

/** The two groups of "Lựa chọn chính sách" that are not per year. */
export interface IControlSettings {
  parameters: IControlSetting[];
  ceoOptions: IControlSetting[];
  /** "Tổng giám đốc xác nhận khi đổi ngưỡng" is on: a change waits (QT-82 e). */
  requiresCeoConfirmation: boolean;
  /** The viewer holds the CEO role at the company (2a). */
  canEditCeoOptions: boolean;
}

/**
 * Tham số bước 2, 3: with the confirmation off, `reason` is the form's own (up to 1.000); with it
 * on, the reason and files of the shared send dialog (up to 500).
 */
export interface IChangeControlSettingInput {
  value: number;
  reason: string;
  evidenceFileIds?: string[];
  /** `updatedAt` of the setting as it was read: a value saved since then is kept (2.3 dòng 6). */
  expectedUpdatedAt: string | null;
  /**
   * `updatedAt` of "Tổng giám đốc xác nhận khi đổi ngưỡng" as it was read with the setting: the
   * switch decides whether the change waits, so one turned since then stops the save.
   */
  expectedConfirmationUpdatedAt: string | null;
}

export interface IChangeCeoOptionInput {
  value: number;
  /** As `IChangeControlSettingInput`. */
  expectedUpdatedAt: string | null;
}

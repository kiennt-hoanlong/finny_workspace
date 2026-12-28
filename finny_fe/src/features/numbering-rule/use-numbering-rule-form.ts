import { ENumberResetCycle } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';

import { useFiscalYearListQuery } from '@/features/fiscal-year';
import { getVnTodayIso } from '@/lib';

import { FIRST_NUMBERING_DATE } from './config';
import {
  composeChangeSampleNumber,
  composeSampleNumber,
  getChangeDefaultDate,
  getCurrentRule,
  isEffectiveDateFixed,
  isStartNumberFixed,
} from './numbering-view';
import { numberingRuleFormSchema } from './schemas';

import type { ILatestNumberReading, INumberingRow, INumberingRuleInput } from '@finny/shared';

import type { INumberingDraft, INumberingWay } from './numbering-view';
import type { TNumberingRuleFormValues } from './schemas';
import type { TNumberingRuleMode } from './types';

const DIRTY = { shouldDirty: true } as const;

/** The date the form starts with: Đổi từ ngày by the cycle, the first rule 01/01/2027 (QT-73 h). */
const composeDefaultDate = (row: INumberingRow, isChange: boolean, today: string): string => {
  const rule = getCurrentRule(row);
  if (isChange) return getChangeDefaultDate(rule?.resetCycle ?? ENumberResetCycle.Yearly, today);
  if (isEffectiveDateFixed(row, isChange)) return FIRST_NUMBERING_DATE;
  return rule?.effectiveFrom ?? FIRST_NUMBERING_DATE;
};

/** What the form starts with: the values on the row; Đổi từ ngày starts at 1 from a new date. */
const composeDefaults = (
  row: INumberingRow,
  isChange: boolean,
  today: string,
): TNumberingRuleFormValues => {
  const rule = getCurrentRule(row);
  const resetCycle = rule?.resetCycle ?? ENumberResetCycle.Yearly;
  return {
    latestNumber: '',
    prefix: rule?.prefix ?? '',
    pattern: rule?.pattern ?? '',
    patternUnread: '',
    seqLength: rule?.seqLength ?? null,
    resetCycle,
    startNumber: isChange ? 1 : (rule?.startNumber ?? 1),
    effectiveFrom: composeDefaultDate(row, isChange, today),
  };
};

/**
 * The form of Thiết lập and Đổi từ ngày (Bảng 4.17a), what it shows as it is typed, and the body
 * it sends. The journal entry numbers keep Theo năm and start at 1 (QT-75).
 */
export const useNumberingRuleForm = (row: INumberingRow, mode: TNumberingRuleMode) => {
  const isChange = mode === 'changeFromDate';
  const today = getVnTodayIso();
  const yearsQuery = useFiscalYearListQuery({});
  const years = yearsQuery.data;
  const isStartFixed = isStartNumberFixed(row, isChange);
  const isDateFixed = isEffectiveDateFixed(row, isChange);
  const form = useForm<TNumberingRuleFormValues>({
    resolver: zodResolver(numberingRuleFormSchema),
    defaultValues: composeDefaults(row, isChange, today),
  });
  const values = useWatch({ control: form.control });
  const draft: INumberingDraft = {
    prefix: values.prefix ?? '',
    pattern: values.pattern ?? '',
    seqLength: values.seqLength ?? 0,
    resetCycle: values.resetCycle ?? ENumberResetCycle.Yearly,
    startNumber: values.startNumber ?? null,
    effectiveFrom: values.effectiveFrom ?? '',
  };

  const composeSample = (known: NonNullable<typeof years>): string =>
    isChange
      ? composeChangeSampleNumber(row, draft, today, known)
      : composeSampleNumber(draft, today, known);

  const chooseWay = ({ format, resetCycle }: INumberingWay): void => {
    form.setValue('prefix', format.prefix, DIRTY);
    form.setValue('pattern', format.pattern, DIRTY);
    form.setValue('patternUnread', '', DIRTY);
    form.clearErrors('patternUnread');
    form.setValue('seqLength', format.seqLength, DIRTY);
    form.setValue('resetCycle', resetCycle, DIRTY);
  };
  /** 3b: the values read from the latest number, which the user may still change. */
  const applyReading = (reading: ILatestNumberReading): void => {
    chooseWay({ format: reading, resetCycle: reading.resetCycle, isDefault: false });
    if (!isStartFixed) form.setValue('startNumber', reading.startNumber, DIRTY);
  };
  const composeInput = (submitted: TNumberingRuleFormValues): INumberingRuleInput => ({
    voucherTypeId: row.voucherType?.id ?? null,
    prefix: submitted.prefix === '' ? null : submitted.prefix,
    pattern: submitted.pattern,
    seqLength: submitted.seqLength ?? 0,
    resetCycle: row.voucherType === null ? ENumberResetCycle.Yearly : submitted.resetCycle,
    startNumber: isStartFixed ? 1 : (submitted.startNumber ?? 0),
    effectiveFrom: isDateFixed ? FIRST_NUMBERING_DATE : submitted.effectiveFrom,
  });

  return {
    form,
    draft,
    today,
    /** `undefined` until they are read: which year a number prints is not known then. */
    years,
    yearsError: years ? null : yearsQuery.error,
    reloadYears: (): void => {
      void yearsQuery.refetch();
    },
    /** `null` while the years are not known. */
    sampleNumber: years ? composeSample(years) : null,
    isChange,
    isStartFixed,
    isDateFixed,
    chooseWay,
    applyReading,
    composeInput,
  };
};

export type TNumberingRuleForm = ReturnType<typeof useNumberingRuleForm>;

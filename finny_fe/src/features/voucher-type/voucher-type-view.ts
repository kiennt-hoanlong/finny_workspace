import {
  DEFAULT_SUGGESTED_PATTERN,
  ENumberResetCycle,
  formatDocumentNumber,
  NUMBERING_DEFAULT_SEQ_LENGTH,
  NUMBERING_SEQ_LENGTH_MAX,
  NUMBERING_SEQ_LENGTH_MIN,
  parseNumberingPattern,
  RETENTION_PERIODS,
} from '@finny/shared';

import { FIRST_NUMBERING_DATE } from '@/features/numbering-rule';

import type { ENumberingPart, ERetentionPeriod, IVoucherType } from '@finny/shared';

import type { IVoucherTypeFormValues } from './schemas';
import type { IMissingRegulation } from './types';

/** The words a pattern is read out in (Figma 753:28606): one per part, one per separator. */
export interface IPatternWords {
  parts: Record<ENumberingPart, string>;
  /** By the character of `NUMBERING_SEPARATORS`. */
  separators: Readonly<Record<string, string>>;
}

/**
 * "Tiền tố, gạch ngang, năm 4 chữ số, gạch ngang, số thứ tự": a pattern in words, its first letter
 * upper case. A pattern that does not read is shown as it is stored.
 */
export const describeNumberingPattern = (pattern: string, words: IPatternWords): string => {
  const pieces = parseNumberingPattern(pattern);
  if (pieces === null || pieces.length === 0) return pattern;
  const text = pieces
    .map((piece) =>
      piece.kind === 'part'
        ? words.parts[piece.part]
        : (words.separators[piece.text] ?? piece.text),
    )
    .join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const readSeqLength = (text: string): number | null => {
  if (text.trim() === '') return NUMBERING_DEFAULT_SEQ_LENGTH;
  const length = Number(text);
  const isInRange =
    Number.isInteger(length) &&
    length >= NUMBERING_SEQ_LENGTH_MIN &&
    length <= NUMBERING_SEQ_LENGTH_MAX;
  return isInRange ? length : null;
};

/**
 * The first number of `year` the suggested numbering on the form gives (Bảng 4.10a, ví dụ
 * PC-2027-00001), as FIN-13 prints it; `null` while the length is out of range.
 */
export const composeSampleNumber = (
  values: Pick<IVoucherTypeFormValues, 'defaultPrefix' | 'suggestedPattern' | 'suggestedSeqLength'>,
  year: number,
): string | null => {
  const seqLength = readSeqLength(values.suggestedSeqLength);
  if (seqLength === null) return null;
  const pattern = values.suggestedPattern.trim() || DEFAULT_SUGGESTED_PATTERN;
  return formatDocumentNumber(
    { prefix: values.defaultPrefix.trim(), pattern, seqLength },
    { year, month: 1 },
    1,
  );
};

/** The year of the sample number: no number is given before the first rule day (QT-73 h). */
export const getSampleYear = (todayIso: string): number =>
  Math.max(Number(todayIso.slice(0, 4)), Number(FIRST_NUMBERING_DATE.slice(0, 4)));

/** QT-93 b: the row selected once one is deleted: the one above, else below, else none. */
export const getRowAfterRemoval = (ids: readonly string[], removed: string): string | null => {
  const place = ids.indexOf(removed);
  if (place < 0) return null;
  return ids[place - 1] ?? ids[place + 1] ?? null;
};

/** "Hoàn Long, Mindra và Công ty X": names joined, the last one with `and`. */
export const joinNames = (names: readonly string[], separator: string, and: string): string => {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(separator)}${and}${names.at(-1) ?? ''}`;
};

/** 3b: the `mentions` of VOUCHER_TYPE_REGULATION_MISSING, the count first, then the names. */
export const readMissingRegulation = (mentions: readonly string[]): IMissingRegulation => {
  const [count = '0', ...companyNames] = mentions;
  const otherCount = Number(count);
  return { otherCount: Number.isInteger(otherCount) ? otherCount : 0, companyNames };
};

/** 3h: the retentions a type with documents may still take, from the one it has up. */
export const getRetentionsFrom = (retention: string): ERetentionPeriod[] => {
  const place = RETENTION_PERIODS.findIndex((period) => period === retention);
  return place < 0 ? [] : RETENTION_PERIODS.slice(place);
};

/** "Thêm loại chứng từ": empty, Theo năm by default (Bảng 4.10a dòng 8), Mẫu tự thiết kế Không. */
const EMPTY_VALUES: IVoucherTypeFormValues = {
  code: '',
  name: '',
  defaultPrefix: '',
  moduleCode: '',
  tt99FormNo: '',
  isCustomForm: 'false',
  retention: '',
  isDirectPosting: false,
  defaultResetCycle: ENumberResetCycle.Yearly,
  suggestedPattern: '',
  patternUnread: '',
  suggestedSeqLength: '',
};

export const toVoucherTypeFormValues = (type: IVoucherType | null): IVoucherTypeFormValues =>
  type
    ? {
        code: type.code,
        name: type.name,
        defaultPrefix: type.defaultPrefix ?? '',
        moduleCode: type.moduleCode ?? '',
        tt99FormNo: type.tt99FormNo ?? '',
        isCustomForm: type.isCustomForm ? 'true' : 'false',
        retention: type.retention,
        isDirectPosting: type.isDirectPosting,
        defaultResetCycle: type.defaultResetCycle,
        suggestedPattern: type.suggestedPattern,
        patternUnread: '',
        suggestedSeqLength: String(type.suggestedSeqLength),
      }
    : EMPTY_VALUES;

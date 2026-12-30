import { choiceOf, isEmptyAmount } from './format';

import type { ICashFlowLineDetail } from '@finny/shared';

import type { TEditIndicatorFormValues } from './form-schemas';

type TPartValues = TEditIndicatorFormValues['parts'];
type TPartValue = TPartValues[number];

/** "Thêm phần": nothing is chosen or typed in it yet. */
export const EMPTY_PART: TPartValue = { choice: '', amount: null };

export const isSplitLine = ({ group }: ICashFlowLineDetail): boolean => group.parts.length > 1;

/** The parts of the line as they stand. */
const partsOf = ({ group }: ICashFlowLineDetail): TPartValues =>
  group.parts.map((part) => ({ choice: choiceOf(part), amount: part.amount }));

/**
 * What the box opens with: the parts of a line split before; for a line in one piece, "Chỉ tiêu
 * mới" still to be chosen (UC 4.14, 4e), since "Chỉ tiêu đang gắn" stands above it.
 */
export const openingParts = (line: ICashFlowLineDetail): TPartValues =>
  isSplitLine(line) ? partsOf(line) : [{ choice: '', amount: line.group.amount }];

const isSameParts = (parts: TPartValues, others: TPartValues): boolean =>
  parts.length === others.length &&
  parts.every((part, index) => {
    const other = others[index];
    return part.choice === other?.choice && part.amount === other.amount;
  });

const isUntouchedPart = ({ choice, amount }: TPartValue): boolean =>
  choice === EMPTY_PART.choice && amount === EMPTY_PART.amount;

/** 4d, but for a part just added: its indicator is asked for first (4e). */
export const isWrongAmount = (part: TPartValue): boolean =>
  isEmptyAmount(part) && !isUntouchedPart(part);

interface IFilledForm {
  line: ICashFlowLineDetail;
  isSplitting: boolean;
  values: TEditIndicatorFormValues;
}

/**
 * Whether closing the box drops something the user typed or chose (bước 4). "Chia thành nhiều chỉ
 * tiêu" pressed alone does not count: the first part only goes on with what the line has, and the
 * part added is empty.
 */
export const hasTypedChange = ({ line, isSplitting, values }: IFilledForm): boolean => {
  const untouched = isSplitting ? partsOf(line) : openingParts(line);
  const parts = values.parts.filter((part) => !isUntouchedPart(part));
  return values.reason !== '' || !isSameParts(parts, untouched);
};

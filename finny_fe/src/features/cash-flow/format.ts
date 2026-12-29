import { ECashFlowClassification } from '@finny/shared';

import type {
  ICashFlowIndicatorChoice,
  ICashFlowIndicatorLookup,
  ICashFlowLineView,
  ICodedRef,
  TCashFlowPart,
} from '@finny/shared';

/** The value a select of indicators holds for "Không tính"; any other value is an indicator id. */
export const EXCLUDED_CHOICE = ECashFlowClassification.Excluded;

/** What a select of indicators shows for a line or a part: empty while it is "Chưa phân loại". */
export const choiceOf = ({
  classification,
  indicator,
}: Pick<TCashFlowPart, 'classification' | 'indicator'>): string => {
  if (classification === ECashFlowClassification.Excluded) return EXCLUDED_CHOICE;
  return indicator?.id ?? '';
};

/** The value of a select of indicators as routes 6.2 to 6.4 take it. */
export const toIndicatorChoice = (choice: string): ICashFlowIndicatorChoice =>
  choice === EXCLUDED_CHOICE
    ? { classification: ECashFlowClassification.Excluded, indicatorId: null }
    : { classification: ECashFlowClassification.Classified, indicatorId: choice };

/** An indicator or a fund source as a select lists it: "02 Tiền chi trả cho người cung cấp". */
export const formatCodedName = ({ code, name }: ICodedRef): string => `${code} ${name}`;

/** "1121 VCB-HL": the account, then the fund source when the line names one (chốt 6b L3). */
export const formatCashAccount = ({
  cashAccount,
  cashSource,
}: Pick<ICashFlowLineView, 'cashAccount' | 'cashSource'>): string =>
  cashSource ? `${cashAccount.code} ${cashSource.code}` : cashAccount.code;

/** The lines of B03 a cash line may take: a total adds others up (UC 4.14, 4b). */
export const choosableIndicators = (
  indicators: readonly ICashFlowIndicatorLookup[],
): ICashFlowIndicatorLookup[] => indicators.filter(({ isTotal }) => !isTotal);

/** What the parts of a split add up to; a part not typed yet counts 0. */
export const sumParts = (parts: readonly { amount: number | null }[]): number =>
  parts.reduce((total, { amount }) => total + (amount ?? 0), 0);

/** UC 4.14, 4d: a part takes an amount above 0. */
export const isEmptyAmount = ({ amount }: { amount: number | null }): boolean => (amount ?? 0) <= 0;

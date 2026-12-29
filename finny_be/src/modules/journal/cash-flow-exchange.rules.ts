import { ACCOUNTING_CURRENCY, ECashFlowClassification } from '@finny/shared';
import { isCashAccount } from '../cash-flow-mappings/cash-flow-mapping.rules';
import { ICashFlowSourceLine, IClassifiedCashFlowPart } from './journal-cash-flow.rules';
import { isExchangeDifferenceAccount } from './journal-exchange-difference.rules';
import { cutInProportion } from './journal-pairs.rules';

/** The entry the rule below is for: in a foreign currency, with a line of 515 or 635. */
export const hasExchangeDifference = (
  entryCurrency: string,
  lines: readonly Pick<ICashFlowSourceLine, 'accountCode'>[],
): boolean =>
  entryCurrency !== ACCOUNTING_CURRENCY &&
  lines.some(({ accountCode }) => isExchangeDifferenceAccount(accountCode));

/** What the rule reads besides the parts of the cash lines. */
export interface IExchangeDifferenceFacts {
  /** The cash lines whose account follows the currency and which move none of it. */
  dongAloneLineNos: ReadonlySet<number>;
  /** The rows of the mapping made for one sample transaction. */
  templateRowIds: ReadonlySet<string>;
  /** Line 61 of B03; `null` while B03 is not loaded. */
  effectLineId: string | null;
}

const sum = (amounts: readonly number[]): number =>
  amounts.reduce((total, amount) => total + amount, 0);

const toExchangeEffect = (
  part: IClassifiedCashFlowPart,
  effectLineId: string | null,
): IClassifiedCashFlowPart => ({
  ...part,
  classification:
    effectLineId === null
      ? ECashFlowClassification.Unclassified
      : ECashFlowClassification.Classified,
  indicatorId: effectLineId,
  mappingRowId: null,
  mappingLabel: null,
  isByCurrencyRule: true,
});

/**
 * Case 2: the difference is a part of the money received or paid, and goes with the other contra
 * accounts in proportion. What falls on another cash account (currency exchanged between two of
 * them) goes under line 61 instead; a difference with a mapping row for the sample transaction of
 * the entry stays a cash line apart.
 */
const settleDifferences = (
  parts: readonly IClassifiedCashFlowPart[],
  { templateRowIds, effectLineId }: IExchangeDifferenceFacts,
): IClassifiedCashFlowPart[] => {
  const hasOwnRow = ({ mappingRowId }: IClassifiedCashFlowPart): boolean =>
    mappingRowId !== null && templateRowIds.has(mappingRowId);
  const others = parts.filter(
    ({ contraAccountCode }) => !isExchangeDifferenceAccount(contraAccountCode),
  );
  const weights = others.map(({ amount }) => amount);
  const shares = new Map(
    parts
      .filter((part) => isExchangeDifferenceAccount(part.contraAccountCode) && !hasOwnRow(part))
      .map((part) => [part, cutInProportion(part.amount, weights)]),
  );
  const isOnCash = (index: number): boolean =>
    isCashAccount(others[index]?.contraAccountCode ?? '');
  return parts.flatMap((part) => {
    const ownShares = shares.get(part);
    if (ownShares !== undefined) {
      const amount = sum(ownShares.filter((_share, index) => isOnCash(index)));
      return amount > 0 ? [{ ...toExchangeEffect(part, effectLineId), amount }] : [];
    }
    const index = others.indexOf(part);
    const isJoined = index >= 0 && !isOnCash(index);
    const joined = isJoined ? sum([...shares.values()].map((cut) => cut[index] ?? 0)) : 0;
    return [{ ...part, amount: part.amount + joined }];
  });
};

/**
 * "Chỉ tiêu khi bút toán ngoại tệ có chênh lệch tỷ giá" (QT-78 b, c), for an entry of
 * `hasExchangeDifference`. Each cash line falls under the first case that fits it:
 * 1. it moves dong alone: no money came in or went out, and all of it is the effect of the rate;
 * 2. its contra accounts are 515 or 635 along with others: `settleDifferences`;
 * 3. they are 515 or 635 alone, or neither: as the mapping has it.
 */
export const placeExchangeDifferences = (
  parts: readonly IClassifiedCashFlowPart[],
  facts: IExchangeDifferenceFacts,
): IClassifiedCashFlowPart[] =>
  [...new Set(parts.map(({ cashLineNo }) => cashLineNo))].flatMap((lineNo) => {
    const ofLine = parts.filter(({ cashLineNo }) => cashLineNo === lineNo);
    if (facts.dongAloneLineNos.has(lineNo)) {
      return ofLine.map((part) => toExchangeEffect(part, facts.effectLineId));
    }
    const isAlone = ofLine.every(({ contraAccountCode }) =>
      isExchangeDifferenceAccount(contraAccountCode),
    );
    return isAlone ? ofLine : settleDifferences(ofLine, facts);
  });

import { EAccountingPolicyKey, EApiErrorCode, findPolicyDefinition } from '@finny/shared';

import { ApiError } from '@/lib';

import {
  composeApplyInput,
  composeShownChoices,
  findChoiceRefusals,
  keepDraft,
  NO_DRAFTS,
} from './policy-drafts';

import type { IAccountingPolicyChoice } from '@finny/shared';

const { FixedAssetThreshold, SettlementRate } = EAccountingPolicyKey;

const suggest = (
  key: EAccountingPolicyKey,
  overrides: Partial<IAccountingPolicyChoice> = {},
): IAccountingPolicyChoice => ({
  key,
  value: findPolicyDefinition(key).lawValue,
  legalBasis: findPolicyDefinition(key).legalBasis,
  regulation: null,
  reason: null,
  isFixed: false,
  isLocked: false,
  isAtLaw: true,
  updatedAt: null,
  ...overrides,
});

const threshold = suggest(FixedAssetThreshold);
const changed = {
  value: '20000000',
  legalBasis: threshold.legalBasis,
  regulationId: 'qc-1',
  reason: 'Tài sản nhỏ',
};

describe('keepDraft', () => {
  it('keeps a value typed, and the last of two', () => {
    const once = keepDraft(NO_DRAFTS, threshold, changed);
    const twice = keepDraft(once, threshold, { ...changed, value: '25000000' });

    expect([...once.values()]).toEqual([changed]);
    expect(twice.get(FixedAssetThreshold)?.value).toBe('25000000');
  });

  it('E75 forgets a value taken back, whatever grounds were typed for the other one', () => {
    const drafts = keepDraft(NO_DRAFTS, threshold, changed);

    expect(keepDraft(drafts, threshold, { ...changed, value: '030000000' }).size).toBe(0);
    expect(
      keepDraft(drafts, threshold, {
        value: '30000000',
        legalBasis: threshold.legalBasis,
        regulationId: null,
        reason: null,
      }).size,
    ).toBe(0);
  });

  it('keeps grounds given to a value left as it is', () => {
    const drafts = keepDraft(NO_DRAFTS, threshold, { ...changed, value: '30000000' });

    expect(drafts.get(FixedAssetThreshold)?.regulationId).toBe('qc-1');
  });

  it('nothing changed in the dialog is no change', () => {
    const { value, legalBasis } = threshold;
    expect(
      keepDraft(NO_DRAFTS, threshold, { value, legalBasis, regulationId: null, reason: null }).size,
    ).toBe(0);
  });
});

describe('composeShownChoices, composeApplyInput', () => {
  const regulations = [
    { id: 'qc-1', documentNo: '01/2027/QC-HL', topic: 'OTHER' as const, isMissingFile: true },
  ];
  const suggested = [suggest(SettlementRate), threshold];

  it('shows a change with its regulation, off the law, and the others as suggested', () => {
    const shown = composeShownChoices(
      suggested,
      keepDraft(NO_DRAFTS, threshold, changed),
      regulations,
    );

    expect(shown[0]).toBe(suggested[0]);
    expect(shown[1]).toMatchObject({
      value: '20000000',
      isAtLaw: false,
      regulation: { id: 'qc-1', documentNo: '01/2027/QC-HL', isMissingFile: true },
    });
  });

  it('sends every choice shown, a regulation deleted since too', () => {
    const shown = composeShownChoices(suggested, keepDraft(NO_DRAFTS, threshold, changed), []);

    expect(composeApplyInput(shown)).toEqual({
      choices: [
        {
          key: SettlementRate,
          value: suggested[0]?.value,
          legalBasis: suggested[0]?.legalBasis,
          regulationId: null,
          reason: null,
        },
        { key: FixedAssetThreshold, ...changed },
      ],
    });
  });
});

describe('findChoiceRefusals', () => {
  it('answers what was refused of one choice', () => {
    const error = new ApiError(400, 'refused', {
      code: EApiErrorCode.FieldsRejected,
      fieldErrors: [
        {
          field: `choices.${FixedAssetThreshold}.regulationId`,
          code: EApiErrorCode.PolicyRegulationRequired,
          mentions: [],
        },
      ],
    });

    expect(findChoiceRefusals(error, FixedAssetThreshold)).toEqual([
      EApiErrorCode.PolicyRegulationRequired,
    ]);
    expect(findChoiceRefusals(error, SettlementRate)).toEqual([]);
    expect(findChoiceRefusals(null, SettlementRate)).toEqual([]);
  });
});

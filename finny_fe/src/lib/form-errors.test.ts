import { EApiErrorCode } from '@finny/shared';

import { ApiError } from './api-error';
import { getStandingRefusal, pickDrawnFieldErrors } from './form-errors';

const DRAWN = {
  code: { [EApiErrorCode.CompanyCodeTaken]: 'form.error.codeTaken' },
  chiefAccountantId: {
    [EApiErrorCode.ChiefAccountantRoleMissing]: 'form.error.chiefAccountantRoleMissing',
  },
};

describe('pickDrawnFieldErrors', () => {
  it('keeps the field errors the form has a sentence for, with what they quote', () => {
    const error = new ApiError(400, 'Bad Request', {
      code: EApiErrorCode.FieldsRejected,
      fieldErrors: [
        { field: 'code', code: EApiErrorCode.CompanyCodeTaken, mentions: [] },
        { field: 'code', code: EApiErrorCode.FieldRequired, mentions: [] },
        { field: 'taxCode', code: EApiErrorCode.CompanyTaxCodeTaken, mentions: ['MDR'] },
        {
          field: 'chiefAccountantId',
          code: EApiErrorCode.ChiefAccountantRoleMissing,
          mentions: ['Phạm Thị Lan'],
        },
      ],
    });

    expect(pickDrawnFieldErrors(error, DRAWN)).toEqual([
      { field: 'code', key: 'form.error.codeTaken', mentions: [] },
      {
        field: 'chiefAccountantId',
        key: 'form.error.chiefAccountantRoleMissing',
        mentions: ['Phạm Thị Lan'],
      },
    ]);
  });

  it('has none for a failure without field errors', () => {
    expect(pickDrawnFieldErrors(new TypeError('Failed to fetch'), DRAWN)).toEqual([]);
  });
});

describe('getStandingRefusal', () => {
  it.each([
    ['a save sent to the backend', true, true, 'refused'],
    ['a later save the form refused itself', true, false, null],
    ['a form never sent, or reset by a save answered late', false, false, 'refused'],
  ])('%s', (_name, isSubmitted, isSubmitSuccessful, expected) => {
    expect(getStandingRefusal({ isSubmitted, isSubmitSuccessful }, 'refused')).toBe(expected);
  });
});

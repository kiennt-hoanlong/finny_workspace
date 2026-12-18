import { EApiErrorCode } from '@finny/shared';

import { ApiError, getFieldErrors } from './api-error';

const refuse = (body: unknown): ApiError => new ApiError(400, 'Bad Request', body);

describe('ApiError', () => {
  it('keeps every field a form refusal names, with its code and what it quotes', () => {
    const error = refuse({
      code: EApiErrorCode.FieldsRejected,
      fieldErrors: [
        { field: 'code', code: EApiErrorCode.FieldRequired, mentions: [] },
        { field: 'taxCode', code: EApiErrorCode.CompanyTaxCodeTaken, mentions: ['MDR'] },
      ],
    });

    expect(error.fieldErrors).toEqual([
      { field: 'code', code: EApiErrorCode.FieldRequired, mentions: [] },
      { field: 'taxCode', code: EApiErrorCode.CompanyTaxCodeTaken, mentions: ['MDR'] },
    ]);
  });

  it('keeps what a refusal quotes', () => {
    const error = refuse({
      code: EApiErrorCode.CompanyHasActiveSubsidiaries,
      mentions: ['Mindra', 'Mindra Bắc'],
    });

    expect(error.mentions).toEqual(['Mindra', 'Mindra Bắc']);
  });

  it('keeps the list of what is wrong as it came, for the feature that knows the code', () => {
    const details = [{ code: 'ENTRY_UNBALANCED', severity: 'ERROR', params: { difference: 1 } }];

    expect(refuse({ code: EApiErrorCode.JournalEntryInvalid, details }).details).toEqual(details);
    expect(refuse({ code: EApiErrorCode.JournalEntryInvalid, details: 'x' }).details).toEqual([]);
  });

  it('has no field and no mention when the body names none', () => {
    const error = refuse({ code: EApiErrorCode.ValidationFailed });

    expect({ fieldErrors: error.fieldErrors, mentions: error.mentions }).toEqual({
      fieldErrors: [],
      mentions: [],
    });
  });

  it('drops a field entry that is not in the contract shape', () => {
    const error = refuse({
      code: EApiErrorCode.FieldsRejected,
      fieldErrors: [
        { field: 'name', code: 'SOMETHING_NEW', mentions: [] },
        { field: 3, code: EApiErrorCode.FieldRequired },
        'code',
        { field: 'name', code: EApiErrorCode.FieldRequired },
      ],
      mentions: ['MDR', 7],
    });

    expect({ fieldErrors: error.fieldErrors, mentions: error.mentions }).toEqual({
      fieldErrors: [{ field: 'name', code: EApiErrorCode.FieldRequired, mentions: [] }],
      mentions: ['MDR'],
    });
  });
});

describe('getFieldErrors', () => {
  it('reads the fields of a refused form', () => {
    const error = refuse({
      code: EApiErrorCode.FieldsRejected,
      fieldErrors: [{ field: 'code', code: EApiErrorCode.CompanyCodeTaken, mentions: [] }],
    });

    expect(getFieldErrors(error)).toEqual([
      { field: 'code', code: EApiErrorCode.CompanyCodeTaken, mentions: [] },
    ]);
  });

  it.each([
    ['no failure', null],
    ['a failure that is not an answer of the API', new TypeError('Failed to fetch')],
  ])('has none for %s', (_case, error) => {
    expect(getFieldErrors(error)).toEqual([]);
  });
});

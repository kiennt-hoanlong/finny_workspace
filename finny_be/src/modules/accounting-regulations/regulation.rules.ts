import { EApiErrorCode, IApiFieldError, IRegulationInput } from '@finny/shared';

/** The typed fields of a regulation (Bảng 4.7a), without its file. */
export type TRegulationFields = Omit<IRegulationInput, 'signedFileId'>;

/** A refusal: the code the frontend branches on, and what its sentence names. */
export interface IRegulationConflict {
  code: EApiErrorCode;
  mentions: string[];
}

const fieldError = (field: keyof TRegulationFields, code: EApiErrorCode): IApiFieldError => ({
  field,
  code,
  mentions: [],
});

const isBlank = (value: string | undefined): boolean => (value ?? '').trim().length === 0;

/**
 * Quy chế 3c, 3d, 3e, every field at once. Dates are YYYY-MM-DD and `today` is the Vietnam day,
 * so a regulation issued today at 00:30 is not "after today" in UTC (E03).
 */
export const findRegulationFieldErrors = (
  input: Partial<TRegulationFields>,
  today: string,
): IApiFieldError[] => {
  const required = (['documentNo', 'issuedOn', 'appliesFrom', 'topic', 'content'] as const)
    .filter((field) => isBlank(input[field]))
    .map((field) => fieldError(field, EApiErrorCode.FieldRequired));
  const { issuedOn, appliesFrom } = input;
  const dated: IApiFieldError[] = [];
  if (issuedOn && issuedOn > today) {
    dated.push(fieldError('issuedOn', EApiErrorCode.RegulationIssuedInFuture));
  }
  if (issuedOn && appliesFrom && appliesFrom < issuedOn) {
    dated.push(fieldError('appliesFrom', EApiErrorCode.RegulationAppliesBeforeIssued));
  }
  return [...required, ...dated];
};

/**
 * Quy chế bước 3, issue #27: a regulation something points at keeps its number, topic and start
 * date; its content and file still change. QT-93 h for a request sent around the form.
 */
export const findRegulationLockedChange = (
  current: TRegulationFields,
  isReferenced: boolean,
  input: TRegulationFields,
): EApiErrorCode | null => {
  if (!isReferenced) {
    return null;
  }
  const isChanged =
    input.documentNo.trim() !== current.documentNo ||
    input.topic !== current.topic ||
    input.appliesFrom !== current.appliesFrom;
  return isChanged ? EApiErrorCode.RegulationFieldLocked : null;
};

/**
 * 3b (QT-34 b): a policy choice is named first when both point at it. Of the accounts, the first in
 * the order of the chart is named and the rest are counted.
 */
export const findRegulationDeleteConflict = (
  documentNo: string,
  references: { policyCount: number; accountCodes: readonly string[] },
): IRegulationConflict | null => {
  if (references.policyCount > 0) {
    return { code: EApiErrorCode.RegulationReferencedByPolicy, mentions: [documentNo] };
  }
  const [first, ...others] = [...references.accountCodes].sort();
  return first === undefined
    ? null
    : {
        code: EApiErrorCode.RegulationReferencedByAccount,
        mentions: [documentNo, first, ...(others.length > 0 ? [String(others.length)] : [])],
      };
};

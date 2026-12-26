import { EPayrollConfirmerRole, EPayrollRequestKind } from '@finny/shared';

import { formatVnDate } from '@/lib';

import type {
  IPayrollConfirmer,
  IProfilePendingRequest,
  IProfilePersonalData,
} from '@finny/shared';

/** A sentence of the block, under the account in use (UC 4.2 H1a, H1b). */
export type TPayrollAccountNotice =
  | { type: 'empty' }
  | { type: 'pending'; kind: EPayrollRequestKind; date: string }
  | { type: 'rejected'; date: string; reason: string }
  | { type: 'inactive'; company: string };

export interface IPayrollAccountView {
  /** The requests the header offers: "Đề nghị nhập", or "Đề nghị đổi" and "Đề nghị bỏ". */
  kinds: EPayrollRequestKind[];
  notices: TPayrollAccountNotice[];
  /** The request "Rút đề nghị" withdraws; `null` when the button does not show. */
  withdrawable: IProfilePendingRequest | null;
}

/** The day a request was sent, in Vietnam time: the sentences name the day, never the number. */
const dayOf = (iso: string): string => formatVnDate(new Date(iso));

const composeNotices = (block: IProfilePersonalData): TPayrollAccountNotice[] => {
  const { pendingRequest: pending, lastRejectedRequest: rejected } = block;
  if (pending) {
    return [{ type: 'pending', kind: pending.kind, date: dayOf(pending.submittedAt) }];
  }
  // QT-16.2 a: nothing is sent while the company is inactive, whatever the last request was.
  if (!block.isCompanyActive) return [{ type: 'inactive', company: block.companyName }];
  if (rejected) {
    return [{ type: 'rejected', date: dayOf(rejected.submittedAt), reason: rejected.reason }];
  }
  return block.payrollAccount ? [] : [{ type: 'empty' }];
};

/**
 * What the payroll account block of one record shows on "Hồ sơ của tôi" (FIN-01 UC 4.2 H1a, H1b):
 * the buttons by whether the record has an account, the sentence of the request that waits or of
 * the latest one rejected, or that the company is inactive. A request that waits takes the place
 * of every button but "Rút đề nghị" (Đ1a), which stays for an inactive company too (D3c).
 */
export const composePayrollAccountView = (block: IProfilePersonalData): IPayrollAccountView => {
  const { Add, Change, Remove } = EPayrollRequestKind;
  const offered = block.payrollAccount ? [Change, Remove] : [Add];
  return {
    kinds: block.canSubmitPayrollRequest ? offered : [],
    notices: composeNotices(block),
    withdrawable: block.pendingRequest?.canWithdraw ? block.pendingRequest : null,
  };
};

/** The key of the sentence "Đã gửi" in the `payrollRequest` namespace, and the company it names. */
export interface ISentNotice {
  key: 'sent.HR_HEAD' | 'sent.HR_HEAD_OTHER' | 'sent.CEO' | 'sent.NOBODY';
  company: string;
}

/**
 * Bảng 3.6, Đ2d: who confirms the request just sent. The HR head of another company is named with
 * that company ("của Hoàn Long"); a director never is; nobody (QT-44.5 h) has a sentence of its own.
 */
export const composeSentNotice = (confirmer: IPayrollConfirmer | null): ISentNotice => {
  if (confirmer === null) return { key: 'sent.NOBODY', company: '' };
  const { role, companyName: company, isOtherCompany } = confirmer;
  if (role === EPayrollConfirmerRole.Ceo) return { key: 'sent.CEO', company };
  return { key: isOtherCompany ? 'sent.HR_HEAD_OTHER' : 'sent.HR_HEAD', company };
};

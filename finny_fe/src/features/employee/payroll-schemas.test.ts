import { payrollRequestRowsSchema } from '@/features/payroll-request';
import {
  payrollApprovalFixture,
  payrollRequestRowFixture,
  pendingApprovalFixture,
} from '@/test-utils';

import { payrollApprovalSchema, pendingApprovalsSchema } from './schemas';

/** What the backend of the release before answers: it does not know "Thiếu tệp" yet. */
const withoutMark = <TValue extends { isMissingFile: boolean }>({
  isMissingFile: _isMissingFile,
  ...rest
}: TValue) => rest;

describe('payroll requests read from the backend of the release before (docs/operations.md)', () => {
  it('reads them as having their document (TASK-1489)', () => {
    const [row] = payrollRequestRowsSchema.parse([withoutMark(payrollRequestRowFixture)]);
    const [waiting] = pendingApprovalsSchema.parse([withoutMark(pendingApprovalFixture)]);
    const approval = payrollApprovalSchema.parse(withoutMark(payrollApprovalFixture));

    expect([row, waiting, approval].map((read) => read?.isMissingFile)).toEqual([
      false,
      false,
      false,
    ]);
  });

  it('reads an approval without the last change of the linked account as having none (TASK-1498)', () => {
    const { linkChangedAt: _linkChangedAt, ...older } = payrollApprovalFixture;

    expect(payrollApprovalSchema.parse(older).linkChangedAt).toBeNull();
  });

  it("reads an approval without the change of the sender's email as having none (TASK-1532)", () => {
    const { senderEmailChangedAt: _senderEmailChangedAt, ...older } = payrollApprovalFixture;

    expect(payrollApprovalSchema.parse(older).senderEmailChangedAt).toBeNull();
  });
});

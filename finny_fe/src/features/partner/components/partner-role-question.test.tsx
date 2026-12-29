import {
  EAccountDueDateSource,
  EApiErrorCode,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  EPermissionAction,
  WALK_IN_PARTNER_CODE,
} from '@finny/shared';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';

import { useWritePermission } from '@/features/access';
import {
  answerPartnerUpdates,
  fin03Cells,
  findToast,
  partnerFixture,
  refusePartner,
  renderWithProviders,
  signInWith,
  stubModalDialogs,
} from '@/test-utils';

import { usePartnerRoleQuestion } from '../use-partner-role-question';
import { PartnerRoleQuestion } from './partner-role-question';

import type { IPartner } from '@finny/shared';

import type { TPartnerLineAccount } from '../types';

const { Update } = EPermissionAction;

const RECEIVABLE: TPartnerLineAccount = {
  code: '131',
  dueDateSource: EAccountDueDateSource.PaymentTermReceivable,
};
const PAYABLE: TPartnerLineAccount = {
  code: '331',
  dueDateSource: EAccountDueDateSource.PaymentTermPayable,
};
const customer: IPartner = {
  ...partnerFixture,
  id: 'pt-3',
  code: 'KH-03',
  name: 'Công ty TNHH Thương mại Phú Gia',
  isCustomer: true,
  isSupplier: false,
};
const supplier: IPartner = { ...customer, isCustomer: false, isSupplier: true };
const otherCustomer: IPartner = { ...customer, id: 'pt-4', code: 'KH-04' };

const TITLE = 'Thêm tư cách Nhà cung cấp cho KH-03?';

interface IPartnerBoxProps {
  partners: IPartner[];
  account: TPartnerLineAccount | null;
  onAsk: (isAsked: boolean) => void;
  onDone: () => void;
}

/** The box "Đối tác" of a journal line: a partner is picked from its list. */
const PartnerBox = ({ partners, account, onAsk, onDone }: IPartnerBoxProps) => {
  const roleQuestion = usePartnerRoleQuestion(onDone);
  const canUpdate = useWritePermission(EAuditModule.Fin03, Update);
  return (
    <main>
      <p>{canUpdate ? 'may update' : 'may not update'}</p>
      {partners.map((partner) => (
        <button
          key={partner.id}
          type="button"
          onClick={() => {
            onAsk(roleQuestion.ask(partner, account));
          }}
        >
          {partner.code}
        </button>
      ))}
      <PartnerRoleQuestion roleQuestion={roleQuestion} />
    </main>
  );
};

/** Picks `partner` for a line of `account`, once the cells of the user are known. */
const pickPartner = async (
  partner: IPartner,
  account: TPartnerLineAccount | null,
  actions: EPermissionAction[] = [Update],
) => {
  signInWith(fin03Cells(...actions));
  const onAsk = vi.fn<(isAsked: boolean) => void>();
  const onDone = vi.fn<() => void>();
  const box = (
    <PartnerBox
      account={account}
      onAsk={onAsk}
      onDone={onDone}
      partners={[partner, otherCustomer]}
    />
  );
  const { router } = renderWithProviders(
    <Routes>
      <Route element={box} path="new" />
      <Route element={<main>elsewhere</main>} path="*" />
    </Routes>,
    { locale: 'vi', route: '/new' },
  );
  if (actions.includes(Update)) await screen.findByText('may update');
  await userEvent.click(screen.getByRole('button', { name: partner.code }));
  return { onAsk, onDone, router };
};

beforeAll(stubModalDialogs);

describe('PartnerRoleQuestion (QT-33 d)', () => {
  it.each([
    {
      partner: customer,
      account: PAYABLE,
      title: TITLE,
      description:
        'Dòng đang chọn ghi tài khoản 331 nhưng KH-03 Công ty TNHH Thương mại Phú Gia mới là ' +
        'khách hàng.',
      body: { isSupplier: true },
      said: 'Đã thêm tư cách Nhà cung cấp cho KH-03',
    },
    {
      partner: supplier,
      account: RECEIVABLE,
      title: 'Thêm tư cách Khách hàng cho KH-03?',
      description:
        'Dòng đang chọn ghi tài khoản 131 nhưng KH-03 Công ty TNHH Thương mại Phú Gia mới là ' +
        'nhà cung cấp.',
      body: { isCustomer: true },
      said: 'Đã thêm tư cách Khách hàng cho KH-03',
    },
  ])('$title: "Thêm" sends the role alone and says so', async (row) => {
    const updates = answerPartnerUpdates({ partner: row.partner });

    const { onAsk, onDone } = await pickPartner(row.partner, row.account);

    const question = screen.getByRole('dialog', { name: row.title });
    expect(onAsk).toHaveBeenCalledWith(true);
    expect(question).toHaveAccessibleDescription(row.description);
    await userEvent.click(within(question).getByRole('button', { name: 'Thêm' }));

    await findToast(row.said);
    await waitFor(() => expect(question).not.toBeInTheDocument());
    // No version of the partner: the role joins what someone else may have saved meanwhile.
    expect(updates).toStrictEqual([row.body]);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it.each([
    { reason: 'the line has no account', partner: customer, account: null },
    {
      reason: 'the account presets no role',
      partner: customer,
      account: { code: '141', dueDateSource: EAccountDueDateSource.PaymentTermManual },
    },
    {
      reason: 'the due date does not come with the account',
      partner: customer,
      account: { code: '642', dueDateSource: null },
    },
    { reason: 'the partner has the role', partner: customer, account: RECEIVABLE },
    {
      reason: 'the partner has both roles',
      partner: { ...customer, isSupplier: true },
      account: PAYABLE,
    },
    {
      reason: 'the partner is "Khách lẻ" (QT-37 e)',
      partner: { ...customer, code: WALK_IN_PARTNER_CODE },
      account: PAYABLE,
    },
    {
      reason: 'the user may not edit partners',
      partner: customer,
      account: PAYABLE,
      actions: [EPermissionAction.Create],
    },
  ])('asks nothing when $reason', async ({ partner, account, actions }) => {
    const { onAsk, onDone } = await pickPartner(partner, account, actions);

    expect(onAsk).toHaveBeenCalledWith(false);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
  });

  it.each([
    {
      answer: '"Bỏ qua"',
      give: async (question: HTMLElement) =>
        userEvent.click(within(question).getByRole('button', { name: 'Bỏ qua' })),
    },
    { answer: 'Escape', give: async () => userEvent.keyboard('{Escape}') },
  ])('sends nothing on $answer', async ({ give }) => {
    const updates = answerPartnerUpdates();
    const { onDone } = await pickPartner(customer, PAYABLE);

    await give(screen.getByRole('dialog', { name: TITLE }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(updates).toEqual([]);
  });

  it('waits for the answer to "Thêm": no button, no Escape', async () => {
    const answer = Promise.withResolvers<undefined>();
    const updates = answerPartnerUpdates({ hold: answer.promise, partner: customer });
    await pickPartner(customer, PAYABLE);
    const question = screen.getByRole('dialog', { name: TITLE });

    await userEvent.click(within(question).getByRole('button', { name: 'Thêm' }));

    expect(await within(question).findByRole('button', { name: 'Đang thêm…' })).toBeDisabled();
    expect(within(question).getByRole('button', { name: 'Bỏ qua' })).toBeDisabled();
    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(false);
    answer.resolve(undefined);
    await waitFor(() => expect(question).not.toBeInTheDocument());
    expect(updates).toHaveLength(1);
  });

  it.each([
    {
      reason: 'a refused Update cell',
      failure: refusePartner(EApiErrorCode.PermissionDenied, 403),
      text: 'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
      isAskedAgain: true,
    },
    {
      // Sent again, it could only be refused again.
      reason: 'a partner deleted meanwhile',
      failure: refusePartner(EApiErrorCode.RecordRemoved, 409, [
        EAuditObjectType.Partner,
        'KH-03',
        '',
        'Trần Thị Bình',
        ECompanyRole.Accountant,
        '2027-01-12T03:05:00.000Z',
      ]),
      text: 'Đối tác KH-03 đã được Trần Thị Bình, Kế toán, xóa lúc 10:05 12/01/2027',
      isAskedAgain: false,
    },
  ])('stays open and says why after $reason', async ({ failure, text, isAskedAgain }) => {
    answerPartnerUpdates({ failure });
    await pickPartner(customer, PAYABLE);
    const question = screen.getByRole('dialog', { name: TITLE });

    await userEvent.click(within(question).getByRole('button', { name: 'Thêm' }));

    const alert = await within(question).findByRole('alert');
    expect(alert).toHaveTextContent('Chưa thêm được tư cách');
    expect(alert).toHaveTextContent(text);
    const confirm = within(question).getByRole<HTMLButtonElement>('button', { name: 'Thêm' });
    expect(confirm.disabled).toBe(!isAskedAgain);
    await userEvent.click(within(question).getByRole('button', { name: 'Bỏ qua' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks about the next partner without why the one before was refused', async () => {
    answerPartnerUpdates({ failure: refusePartner(EApiErrorCode.PermissionDenied, 403) });
    await pickPartner(customer, PAYABLE);
    const question = screen.getByRole('dialog', { name: TITLE });
    await userEvent.click(within(question).getByRole('button', { name: 'Thêm' }));
    await within(question).findByRole('alert');
    await userEvent.click(within(question).getByRole('button', { name: 'Bỏ qua' }));

    await userEvent.click(screen.getByRole('button', { name: otherCustomer.code }));

    const next = screen.getByRole('dialog', { name: 'Thêm tư cách Nhà cung cấp cho KH-04?' });
    expect(within(next).queryByRole('alert')).not.toBeInTheDocument();
    expect(within(next).getByRole('button', { name: 'Thêm' })).toBeEnabled();
  });

  it('says that the role is added once the voucher was left meanwhile, and goes no further', async () => {
    const answer = Promise.withResolvers<undefined>();
    const updates = answerPartnerUpdates({ hold: answer.promise, partner: customer });
    const { onDone, router } = await pickPartner(customer, PAYABLE);
    const question = screen.getByRole('dialog', { name: TITLE });
    await userEvent.click(within(question).getByRole('button', { name: 'Thêm' }));
    await waitFor(() => expect(updates).toHaveLength(1));

    await act(async () => router.navigate('/elsewhere'));
    answer.resolve(undefined);

    await findToast('Đã thêm tư cách Nhà cung cấp cho KH-03');
    expect(onDone).not.toHaveBeenCalled();
  });
});

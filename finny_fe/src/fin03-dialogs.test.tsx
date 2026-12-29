import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { hasUnsavedChanges } from '@/lib';
import {
  failReads,
  FIN03_FORMS,
  FIN03_LEADS_AWAY,
  holdWrites,
  partnerBankAccountFixture,
  press,
  refuseConsoleErrors,
  renderFin02App,
  rereadScreen,
  settleHistory,
  stubModalDialogs,
  stubViewportWidth,
  typeIn,
} from '@/test-utils';

import { routes } from './router';

const LEAVE = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';
const FAILED = 'Đã có lỗi xảy ra';
const NO_BANKS = 'Chưa tải được danh mục ngân hàng';

const openForm = async (name: string) => {
  const row = FIN03_FORMS.find((form) => form.name === name);
  if (!row) throw new Error(`No form ${name}`);
  row.serve?.();
  const { route, permissions } = row;
  const app = renderFin02App({ routes, route, permissions });
  await row.open();
  return { ...app, open: row.open, form: await screen.findByRole('dialog') };
};

const pickBank = async (form: HTMLElement): Promise<HTMLElement> => {
  const field = within(form).getByRole('combobox', { name: 'Ngân hàng' });
  await userEvent.type(field, 'viet');
  await userEvent.click(await screen.findByRole('option', { name: /Vietcombank/ }));
  return field;
};

refuseConsoleErrors();

beforeEach(() => {
  stubModalDialogs();
  stubViewportWidth(1440);
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

describe('the dialog of a bank account (FIN-03 TC-02)', () => {
  it('E22 a save answered once its form was left leaves the one opened since alone', async () => {
    const { form, open } = await openForm('Thêm tài khoản ngân hàng');
    await pickBank(form);
    await typeIn('Số tài khoản', '123456')(form);
    await typeIn('Chủ tài khoản', 'An Phat')(form);
    const answer = holdWrites();
    await press('Lưu', form);
    await waitFor(() =>
      expect(within(form).getByRole('button', { name: 'Đang lưu…' })).toBeDisabled(),
    );
    await press('Hủy', form);
    await press('Vẫn rời đi', await screen.findByRole('dialog', { name: LEAVE }));
    await waitFor(() => expect(form).not.toBeInTheDocument());
    await open();
    const next = await screen.findByRole('dialog');
    await typeIn('Số tài khoản', '999999')(next);

    answer(partnerBankAccountFixture, 201);
    await settleHistory();

    expect(next).toBeInTheDocument();
    expect(within(next).getByLabelText('Số tài khoản')).toHaveValue('999999');
  });

  it.each([500, 403, 'offline'] as const)(
    'R21 the banks read again and failed (%s): the one picked and the list stay',
    async (status) => {
      const { form, queryClient } = await openForm('Thêm tài khoản ngân hàng');
      const field = await pickBank(form);

      failReads(['/banks'], status);
      await rereadScreen(queryClient);

      expect(field).toHaveValue('Vietcombank');
      expect(within(form).queryByText(NO_BANKS)).not.toBeInTheDocument();
      expect(await screen.findByRole('alert')).toBeInTheDocument();
      await userEvent.clear(field);
      await userEvent.type(field, 'viet');
      expect(await screen.findByRole('option', { name: /Vietcombank/ })).toBeInTheDocument();
    },
  );

  it('R21 the banks never read: said under the field', async () => {
    failReads(['/banks']);
    const { form } = await openForm('Thêm tài khoản ngân hàng');

    expect(await within(form).findByText(NO_BANKS)).toBeInTheDocument();
    expect(screen.queryByText(FAILED)).not.toBeInTheDocument();
  });
});

describe('the dialog "Đề xuất gộp", a picker only (FIN-03 TC-04 H16)', () => {
  const CATALOGS = '/catalogs';
  type TApp = ReturnType<typeof renderFin02App>;
  const WAYS_OUT: [string, (dialog: HTMLElement, app: TApp) => Promise<void>][] = [
    ['"Hủy"', async (dialog) => press('Hủy', dialog)],
    [
      'Esc',
      async () => {
        await userEvent.keyboard('{Escape}');
      },
    ],
    [
      'Back',
      async (_dialog, { router }) => {
        await act(async () => router.navigate(-1));
      },
    ],
  ];

  it.each(WAYS_OUT)('%s with a partner picked leaves at once', async (how, leave) => {
    const row = FIN03_LEADS_AWAY.find(({ name }) => name === 'Đề xuất gộp');
    if (!row) throw new Error('No row for the dialog');
    const { route, permissions, serve, fill } = row;
    serve?.();
    const app = renderFin02App({ routes, route, history: [CATALOGS], permissions });
    await fill();
    const dialog = screen.getByRole('dialog');
    expect(hasUnsavedChanges()).toBe(false);

    await leave(dialog, app);

    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(app.router.state.location.pathname).toBe(how === 'Back' ? CATALOGS : route);
  });
});

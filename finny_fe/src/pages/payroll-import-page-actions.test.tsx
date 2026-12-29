import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EJournalBlockerCode,
  EPermissionAction,
} from '@finny/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { PAYROLL_IMPORT_ROUTE } from '@/features/journal';
import {
  mindraFixture,
  payrollImportRefusalFixtures,
  postedPayrollImportFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { PayrollImportPage } from './payroll-import-page';

const { View, Create, Post, AmendPosted } = EPermissionAction;

const cells = (...actions: EPermissionAction[]) =>
  actions.map((action) => composePermissionCode(EAuditModule.Fin13, action));

/** The page of an import, once it is read, for who holds `actions` of FIN-13. */
const renderImport = async (id: string, actions: EPermissionAction[]) => {
  signInWith(cells(...actions), mindraFixture);
  const view = renderWithProviders(
    <Routes>
      <Route element={<PayrollImportPage />} path={PAYROLL_IMPORT_ROUTE} />
    </Routes>,
    { locale: 'vi', route: `/ledger/payroll-imports/${id}` },
  );
  await screen.findByRole('heading', { level: 1 });
  return view;
};

const openDialog = async (button: string): Promise<HTMLElement> => {
  await userEvent.click(screen.getByRole('button', { name: button }));
  return screen.findByRole('dialog');
};

/** What a command on the import was sent with. */
const recordBodies = (method: 'post' | 'delete', path: string): unknown[] => {
  const bodies: unknown[] = [];
  const handler = method === 'post' ? http.post : http.delete;
  server.use(
    handler(path, async ({ request }) => {
      bodies.push(await request.json());
      return undefined;
    }),
  );
  return bodies;
};

const refuse = (
  method: 'post' | 'delete',
  path: string,
  refusal: { status: number; body: object },
) =>
  server.use(
    (method === 'post' ? http.post : http.delete)(path, () =>
      HttpResponse.json(refusal.body, { status: refusal.status }),
    ),
  );

describe('PayrollImportPage actions', () => {
  it('posts a draft as design 4.16 bước 5 and 6 draw it, then shows the list', async () => {
    const bodies = recordBodies('post', '*/payroll-imports/:id/post');
    const { router } = await renderImport('pi-2026-09', [View, Create, Post]);

    // A draft: "Xóa lần nhập" beside the main "Ghi sổ lần nhập" (L5).
    expect(screen.getByRole('button', { name: 'Xóa lần nhập' })).toBeInTheDocument();
    const dialog = await openDialog('Ghi sổ lần nhập');

    expect(dialog).toHaveAccessibleName('Ghi sổ lần nhập bảng lương 09/2026?');
    expect(dialog).toHaveAccessibleDescription(
      'Finny ghi sổ chi phí lương của 16 nhân viên vào kỳ 09/2026. 2 nhân viên bị bỏ qua không được ghi sổ',
    );
    expect(within(dialog).getByRole('button', { name: 'Hủy' })).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ghi sổ' }));

    // L9: the first line of the design, with the numbers the UC asks for.
    expect(
      await screen.findByText(
        'Đã ghi sổ lần nhập bảng lương 09/2026: 16 nhân viên, từ BT-2026-00054 đến BT-2026-00069',
      ),
    ).toBeInTheDocument();
    expect(bodies).toEqual([{ version: 1 }]);
    expect(router.state.location.pathname).toBe('/ledger/payroll-imports');
  });

  it('gives the one number of an import of a single employee', async () => {
    server.use(
      http.post('*/payroll-imports/:id/post', () =>
        HttpResponse.json({
          success: true,
          data: {
            ...postedPayrollImportFixture,
            entryNumbers: { first: 'BT-2026-00054', last: 'BT-2026-00054' },
          },
        }),
      ),
    );
    await renderImport('pi-2026-09', [View, Post]);

    const dialog = await openDialog('Ghi sổ lần nhập');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ghi sổ' }));

    expect(
      await screen.findByText(
        'Đã ghi sổ lần nhập bảng lương 09/2026: 1 nhân viên, số BT-2026-00054',
      ),
    ).toBeInTheDocument();
  });

  it('names each entry that keeps the import from being posted, a way to it (UC 4.16 5a)', async () => {
    refuse('post', '*/payroll-imports/:id/post', payrollImportRefusalFixtures.postBlocked);
    const { router } = await renderImport('pi-2026-09', [View, Post]);

    const dialog = await openDialog('Ghi sổ lần nhập');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ghi sổ' }));

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent(
      'Chưa ghi sổ được: 2 bút toán còn lỗi nên không bút toán nào của lần nhập được ghi sổ. Hãy mở từng bút toán để sửa',
    );
    expect(within(alert).getByRole('link', { name: 'Bút toán lương của NV-0003' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-pi-2026-09-03',
    );
    expect(within(alert).getByRole('link', { name: 'Bút toán lương của NV-0007' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-pi-2026-09-07',
    );
    // Each entry says what is wrong with it in the words of the journal.
    expect(
      within(alert).getByText(/^Dòng 2: tài khoản .*bắt buộc có đối tượng/),
    ).toBeInTheDocument();
    expect(
      within(alert).getByText(/^Tổng Nợ và tổng Có chưa bằng nhau, lệch 500\.000/),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/ledger/payroll-imports/pi-2026-09');
  });

  it('counts the entries at fault, not what is wrong with them', async () => {
    const [issue] = payrollImportRefusalFixtures.postBlocked.body.details;
    refuse('post', '*/payroll-imports/:id/post', {
      status: 422,
      body: {
        code: EApiErrorCode.PayrollImportPostBlocked,
        details: [issue, { ...issue, lineNo: 3 }],
      },
    });
    await renderImport('pi-2026-09', [View, Post]);

    const dialog = await openDialog('Ghi sổ lần nhập');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ghi sổ' }));

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('Chưa ghi sổ được: 1 bút toán còn lỗi');
    expect(within(alert).getAllByRole('link')).toHaveLength(1);
    expect(within(alert).getByText(/^Dòng 3: /)).toBeInTheDocument();
  });

  it.each([
    [
      'the period was locked since the import was made',
      { code: EApiErrorCode.PeriodLocked, mentions: ['2026-09'] },
      'Kỳ 09/2026 đã khóa. Hãy nhờ người có quyền Mở lại kỳ ở FIN-02 mở lại kỳ rồi ghi sổ',
    ],
    [
      'the company names no chief accountant',
      { code: EApiErrorCode.ChiefAccountantMissing },
      'Mindra chưa khai báo kế toán trưởng. Hãy nhờ quản trị viên tại Hoàn Long khai báo ở màn hình Khai báo pháp nhân rồi ghi sổ',
    ],
  ])('says why posting is refused when %s', async (_case, body, text) => {
    refuse('post', '*/payroll-imports/:id/post', { status: 409, body });
    await renderImport('pi-2026-09', [View, Post]);

    const dialog = await openDialog('Ghi sổ lần nhập');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ghi sổ' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(text);
  });

  it('says nothing was posted when posting failed on the way (UC 4.16 7b)', async () => {
    server.use(
      http.post('*/payroll-imports/:id/post', () =>
        HttpResponse.json({ code: 'INTERNAL_ERROR', message: 'boom' }, { status: 500 }),
      ),
    );
    await renderImport('pi-2026-09', [View, Post]);

    const dialog = await openDialog('Ghi sổ lần nhập');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ghi sổ' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Chưa ghi sổ được lần nhập, các bút toán giữ nguyên Nháp. Hãy thử lại sau ít phút',
    );
  });

  it('says someone else acted first, and reads the import again', async () => {
    refuse('post', '*/payroll-imports/:id/post', payrollImportRefusalFixtures.stale);
    let reads = 0;
    server.use(
      http.get('*/payroll-imports/:id', () => {
        reads += 1;
        return undefined;
      }),
    );
    await renderImport('pi-2026-09', [View, Post]);

    const dialog = await openDialog('Ghi sổ lần nhập');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ghi sổ' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Lần nhập vừa được người khác thay đổi. Hãy xem lại rồi thử lần nữa',
    );
    await waitFor(() => expect(reads).toBe(2));
  });

  it('deletes a draft and goes back to the list (UC 4.16 5b, design 4.16 bước 8)', async () => {
    const bodies = recordBodies('delete', '*/payroll-imports/:id');
    const { router } = await renderImport('pi-2026-09', [View, Create]);

    expect(screen.queryByRole('button', { name: 'Ghi sổ lần nhập' })).not.toBeInTheDocument();
    const dialog = await openDialog('Xóa lần nhập');

    expect(dialog).toHaveAccessibleName('Xóa lần nhập bảng lương 09/2026?');
    expect(dialog).toHaveAccessibleDescription(
      'Lần nhập, 16 bút toán nháp và tệp đã tải lên bị xóa khỏi danh sách. Không khôi phục được',
    );
    expect(within(dialog).getByRole('button', { name: 'Đóng' })).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa lần nhập' }));

    expect(await screen.findByText('Đã xóa lần nhập bảng lương 09/2026')).toBeInTheDocument();
    expect(bodies).toEqual([{ version: 1 }]);
    expect(router.state.location.pathname).toBe('/ledger/payroll-imports');
  });

  it('cancels a posted import with the reason the UC asks for (UC 4.16 7a, L6)', async () => {
    const bodies = recordBodies('post', '*/payroll-imports/:id/cancel');
    const { router } = await renderImport('pi-2026-12', [View, AmendPosted]);

    const dialog = await openDialog('Hủy lần nhập');
    expect(dialog).toHaveAccessibleName('Hủy lần nhập bảng lương 12/2026?');
    expect(dialog).toHaveAccessibleDescription(
      'Finny bỏ ghi sổ chi phí lương của 18 nhân viên trong kỳ 12/2026. Lần nhập chuyển sang Đã hủy',
    );
    const confirm = within(dialog).getByRole('button', { name: 'Hủy lần nhập' });
    await userEvent.click(confirm);

    const reason = within(dialog).getByRole('textbox', { name: 'Lý do hủy' });
    expect(reason).toHaveAccessibleDescription('Chưa nhập lý do hủy. Hãy nhập lý do');
    expect(bodies).toEqual([]);

    await userEvent.type(reason, '  Nhập nhầm tệp của tháng 11  ');
    await userEvent.click(confirm);

    expect(await screen.findByText('Đã hủy lần nhập bảng lương 12/2026')).toBeInTheDocument();
    expect(bodies).toEqual([{ version: 2, reason: 'Nhập nhầm tệp của tháng 11' }]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/ledger/payroll-imports/pi-2026-12');
  });

  it('cuts a reason pasted past 1.000 characters, and sends none longer (MSG-CHUNG-20, 21)', async () => {
    const bodies = recordBodies('post', '*/payroll-imports/:id/cancel');
    await renderImport('pi-2026-12', [View, AmendPosted]);
    const dialog = await openDialog('Hủy lần nhập');
    const reason = within(dialog).getByRole('textbox', { name: 'Lý do hủy' });

    await userEvent.click(reason);
    await userEvent.paste('a'.repeat(1200));

    expect(
      await within(dialog).findByText(
        'Lý do tối đa 1.000 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại',
      ),
    ).toBeInTheDocument();
    expect(reason).toHaveValue('a'.repeat(1000));

    fireEvent.change(reason, { target: { value: 'a'.repeat(1001) } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy lần nhập' }));

    expect(reason).toHaveAccessibleDescription('Lý do tối đa 1.000 ký tự. Hãy rút gọn');
    expect(bodies).toEqual([]);
  });

  it('says which period to reopen when it keeps the import from being cancelled (UC 4.16 7a)', async () => {
    refuse('post', '*/payroll-imports/:id/cancel', payrollImportRefusalFixtures.cancelBlocked);
    await renderImport('pi-2026-12', [View, AmendPosted]);

    const dialog = await openDialog('Hủy lần nhập');
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Lý do hủy' }), 'Sai tệp');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy lần nhập' }));

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent(
      'Kỳ 12/2026 đã khóa nên không bút toán nào của lần nhập bị hủy. Hãy nhờ người có quyền Mở lại kỳ ở FIN-02 mở lại kỳ rồi hủy',
    );
    expect(within(alert).queryByRole('link')).not.toBeInTheDocument();
  });

  it('names each entry that cannot be cancelled, and cancels none (UC 4.16 7a)', async () => {
    const [first, second] = payrollImportRefusalFixtures.cancelBlocked.body.details;
    refuse('post', '*/payroll-imports/:id/cancel', {
      status: 409,
      body: {
        code: EApiErrorCode.PayrollImportCancelBlocked,
        details: [first, { ...second, code: EJournalBlockerCode.HasSourceDocument }],
      },
    });
    await renderImport('pi-2026-12', [View, AmendPosted]);

    const dialog = await openDialog('Hủy lần nhập');
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Lý do hủy' }), 'Sai tệp');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy lần nhập' }));

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('Chưa hủy được: 2 bút toán không hủy được');
    expect(within(alert).getByRole('link', { name: 'Bút toán BT-2026-00036' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-pi-2026-12-01',
    );
    expect(within(alert).getByRole('link', { name: 'Bút toán BT-2026-00037' })).toBeInTheDocument();
    // The journal has no sentence for these reasons: the dialog's own sentence says it.
    expect(within(alert).getAllByRole('listitem')).toHaveLength(2);
  });

  it('closes a dialog without sending anything', async () => {
    const bodies = recordBodies('delete', '*/payroll-imports/:id');
    await renderImport('pi-2026-09', [View, Create]);

    const dialog = await openDialog('Xóa lần nhập');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(bodies).toEqual([]);
  });

  it.each([
    ['a draft, for who may only look', 'pi-2026-09', [View], []],
    ['a draft, for who may only post', 'pi-2026-09', [View, Post], ['Ghi sổ lần nhập']],
    ['a posted import, without the cell to cancel', 'pi-2026-12', [View, Create, Post], []],
    ['a cancelled import (L5)', 'pi-2026-10', [View, Create, Post, AmendPosted], []],
  ])('offers on %s only what its cells allow', async (_case, id, actions, buttons) => {
    await renderImport(id, actions);

    const header = screen.getByRole('heading', { level: 1 }).parentElement as HTMLElement;
    expect(
      within(header)
        .queryAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(buttons);
  });
});

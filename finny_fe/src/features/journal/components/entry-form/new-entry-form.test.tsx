import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  makeAccount,
  renderWithProviders,
  savedJournalEntryFixture,
  server,
  signInWith,
} from '@/test-utils';

import { accountingLookupKeys } from '../../queries';
import { NewEntryForm } from './new-entry-form';

import type { ICreateJournalEntryInput } from '@finny/shared';

const RENT = makeAccount({
  id: 'a-6427',
  code: '6427',
  name: 'Chi phí dịch vụ mua ngoài',
  requiresDepartment: false,
});
const BANK = makeAccount({
  id: 'a-1121',
  code: '1121',
  name: 'Tiền Việt Nam',
  requiresDepartment: false,
  requiresExpenseItem: false,
  requiresCashSource: true,
});

const fin13 = (...actions: EPermissionAction[]) =>
  [EPermissionAction.View, ...actions].map((action) =>
    composePermissionCode(EAuditModule.Fin13, action),
  );

/** The chart, and what each save sent. */
const serve = () => {
  const sent: ICreateJournalEntryInput[] = [];
  server.use(
    http.get('*/accounts', () => HttpResponse.json([BANK, RENT])),
    http.post('*/journal-entries', async ({ request }) => {
      sent.push((await request.json()) as ICreateJournalEntryInput);
      return HttpResponse.json(savedJournalEntryFixture, { status: 201 });
    }),
  );
  return sent;
};

const renderForm = () =>
  renderWithProviders(
    <NewEntryForm loading={<p>loading form</p>} renderError={() => <p>failed</p>} />,
    { locale: 'vi', route: '/ledger/entries/new' },
  );

const getRow = (lineNo: number) => {
  const rows = within(screen.getByRole('table', { name: 'Các dòng Nợ Có' })).getAllByRole('row');
  const row = rows.find(
    (item) => within(item).queryAllByRole('cell')[0]?.textContent === String(lineNo),
  );
  if (!row) throw new Error(`no line ${lineNo}`);
  return row;
};

const pickAccount = async (lineNo: number, code: string) => {
  await userEvent.click(
    screen.getByRole('button', { name: new RegExp(`^Tài khoản dòng ${lineNo}:`) }),
  );
  await userEvent.type(screen.getByRole('combobox', { name: `Tài khoản dòng ${lineNo}` }), code);
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(code) }));
};

const typeAmount = async (column: string, lineNo: number, amount: string) => {
  const name = `${column} dòng ${lineNo}`;
  await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}:`) }));
  await userEvent.type(screen.getByRole('textbox', { name }), amount);
  await userEvent.tab();
};

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('NewEntryForm', () => {
  it('opens dated today as "Phiếu kế toán" in dong, with the expected number and two rows', async () => {
    signInWith(fin13(EPermissionAction.Create, EPermissionAction.Post));
    serve();
    renderForm();

    expect(await screen.findByRole('combobox', { name: 'Loại chứng từ' })).toHaveTextContent(
      'Phiếu kế toán',
    );
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Số chứng từ' })).toHaveValue('PKT-2027-00001'),
    );
    expect(screen.getByText('Số dự kiến, sửa được')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Loại tiền' })).toHaveTextContent('VND');
    expect(screen.queryByRole('textbox', { name: 'Tỷ giá' })).not.toBeInTheDocument();
    expect(getRow(1)).toBeInTheDocument();
    expect(getRow(2)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xóa dòng 1' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(screen.getByText('Chênh lệch Nợ Có: 0')).toBeInTheDocument();
  });

  it('saves the lines typed as a draft, with the number it expected, and opens the entry', async () => {
    signInWith(fin13(EPermissionAction.Create, EPermissionAction.Post));
    const sent = serve();
    const { router } = renderForm();
    await screen.findByRole('textbox', { name: 'Số chứng từ' });

    await pickAccount(1, '6427');
    await typeAmount('Số tiền Nợ', 1, '3000000');
    await pickAccount(2, '1121');
    await typeAmount('Số tiền Có', 2, '3000000');
    expect(screen.getByText('Chênh lệch Nợ Có: 0')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      documentNumberSource: 'SYSTEM',
      expectedDocumentNumber: 'PKT-2027-00001',
      lines: [
        { accountId: 'a-6427', debit: 3_000_000, credit: 0 },
        { accountId: 'a-1121', debit: 0, credit: 3_000_000 },
      ],
    });
    expect(sent[0]).not.toHaveProperty('post');
    await waitFor(() => expect(router.state.location.pathname).toBe('/ledger/entries/je-1'));
    expect(await screen.findByText('Đã thêm bút toán nháp')).toBeInTheDocument();
  });

  it('shows the difference in red while the totals differ', async () => {
    signInWith(fin13(EPermissionAction.Create));
    serve();
    renderForm();
    await screen.findByRole('textbox', { name: 'Số chứng từ' });

    await pickAccount(1, '6427');
    await typeAmount('Số tiền Nợ', 1, '3000000');

    expect(screen.getByText('Chênh lệch Nợ Có: 3.000.000')).toBeInTheDocument();
  });

  it('says what is missing before sending anything', async () => {
    signInWith(fin13(EPermissionAction.Create));
    const sent = serve();
    renderForm();
    await screen.findByRole('textbox', { name: 'Số chứng từ' });

    await userEvent.clear(screen.getByRole('textbox', { name: 'Ngày hạch toán' }));
    await typeAmount('Số tiền Nợ', 1, '500000');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    const missing = 'Chưa nhập Ngày hạch toán. Hãy nhập Ngày hạch toán';
    expect(await screen.findByText(missing)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Ngày hạch toán' })).toHaveAccessibleDescription(
      missing,
    );
    expect(screen.getByText('Dòng 1: chưa chọn Tài khoản. Hãy chọn Tài khoản')).toBeInTheDocument();
    expect(sent).toHaveLength(0);
  });

  it('keeps what is typed when reading its catalogues again fails', async () => {
    signInWith(fin13(EPermissionAction.Create));
    serve();
    const { queryClient } = renderForm();
    const description = await screen.findByRole('textbox', { name: 'Diễn giải' });
    await userEvent.type(description, 'Thuê văn phòng');

    server.use(http.get('*/accounting/lookups', () => new HttpResponse(null, { status: 503 })));
    await queryClient.refetchQueries({ queryKey: accountingLookupKeys.lists() });

    expect(queryClient.getQueryState(accountingLookupKeys.lists())?.status).toBe('error');
    await userEvent.type(description, ' tháng 1');
    expect(screen.getByRole('textbox', { name: 'Diễn giải' })).toHaveValue(
      'Thuê văn phòng tháng 1',
    );
  });

  it('says all a refused save found: under the box, under the table, with the row in red', async () => {
    signInWith(fin13(EPermissionAction.Create, EPermissionAction.Post));
    serve();
    server.use(
      http.post('*/journal-entries', () =>
        HttpResponse.json(
          {
            code: EApiErrorCode.JournalEntryInvalid,
            details: [
              {
                code: EJournalIssueCode.PeriodNotOpen,
                severity: EJournalIssueSeverity.Error,
                field: 'postingDate',
                params: { period: '2027-01' },
              },
              {
                code: EJournalIssueCode.LineFundSourceRequired,
                severity: EJournalIssueSeverity.Error,
                lineNo: 2,
                field: 'fundSourceId',
              },
            ],
          },
          { status: 422 },
        ),
      ),
    );
    renderForm();
    await screen.findByRole('textbox', { name: 'Số chứng từ' });

    await pickAccount(1, '6427');
    await typeAmount('Số tiền Nợ', 1, '3000000');
    await pickAccount(2, '1121');
    await typeAmount('Số tiền Có', 2, '3000000');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu và ghi sổ' }));

    expect(await screen.findByText('Chưa lưu được bút toán')).toBeInTheDocument();
    expect(screen.getByText('Sửa các ô và dòng được đánh dấu đỏ rồi lưu lại.')).toBeInTheDocument();
    expect(
      screen.getByText('Kỳ 01/2027 đã khóa. Hãy chọn ngày hạch toán thuộc kỳ đang mở'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Dòng 2: tài khoản 1121 bắt buộc có nguồn tiền. Hãy chọn nguồn tiền'),
    ).toBeInTheDocument();
    expect(getRow(2).className).toMatch(/invalid/);
  });

  it('offers only "Lưu nháp" to who may not post, and says why', async () => {
    signInWith(fin13(EPermissionAction.Create));
    serve();
    renderForm();

    expect(
      await screen.findByText(
        'Bạn có quyền lập bút toán nháp. Muốn ghi sổ, hãy nhờ người có quyền Ghi sổ',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Lưu nháp' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lưu và ghi sổ' })).not.toBeInTheDocument();
  });
});

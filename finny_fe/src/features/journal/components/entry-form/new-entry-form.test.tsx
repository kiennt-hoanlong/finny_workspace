import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EJournalEntryStatus,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EJournalNoticeCode,
  EMissingAttachmentReason,
  EPermissionAction,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { useLeaveQuestionShown } from '@/lib';
import {
  findToast,
  makeAccount,
  postedJournalEntryFixture,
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
  const box = screen.getByRole('textbox', { name });
  await userEvent.clear(box);
  await userEvent.type(box, amount);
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

  it('opens the draft it saved, and says that it is not posted, when the posting failed (bước 5)', async () => {
    signInWith(fin13(EPermissionAction.Create, EPermissionAction.Post));
    serve();
    const postResult = { posted: false, code: EApiErrorCode.Internal, issues: [] };
    server.use(
      http.post('*/journal-entries', () =>
        HttpResponse.json({ ...savedJournalEntryFixture, postResult }, { status: 201 }),
      ),
    );
    const { router } = renderForm();
    await screen.findByRole('textbox', { name: 'Số chứng từ' });
    await pickAccount(1, '6427');
    await typeAmount('Số tiền Nợ', 1, '3000000');
    await pickAccount(2, '1121');
    await typeAmount('Số tiền Có', 2, '3000000');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu và ghi sổ' }));

    expect(
      await screen.findByText('Đã lưu bút toán nháp nhưng chưa ghi sổ được'),
    ).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe('/ledger/entries/je-1'));
    expect(router.state.location.state).toMatchObject({ entryOutcome: { postResult } });
  });

  describe('posted once the user is on the way out', () => {
    /** "Vẫn rời đi?" is on screen, as `LeaveGuard` asks it. */
    const LeaveQuestion = () => {
      useLeaveQuestionShown(true);
      return null;
    };

    it.each([
      ['has left', false],
      ['is asked about leaving', true],
    ])('says all of it in the toast to a user who %s', async (_who, isAsked) => {
      signInWith(fin13(EPermissionAction.Create, EPermissionAction.Post));
      serve();
      const { promise, resolve } = Promise.withResolvers<undefined>();
      server.use(
        http.post('*/journal-entries', async () => {
          await promise;
          const saved = {
            ...savedJournalEntryFixture,
            entry: postedJournalEntryFixture,
            issues: [],
            notices: [
              {
                code: EJournalNoticeCode.MissingAttachment,
                params: { reasons: [EMissingAttachmentReason.DocumentType] },
              },
            ],
            postResult: { posted: true, code: null, issues: [] },
          };
          return HttpResponse.json(saved, { status: 201 });
        }),
      );
      const { router } = renderWithProviders(
        <main>
          {isAsked ? <LeaveQuestion /> : null}
          <Routes>
            <Route
              path="ledger/entries/new"
              element={
                <NewEntryForm loading={<p>loading form</p>} renderError={() => <p>failed</p>} />
              }
            />
            <Route element={<p>another page</p>} path="*" />
          </Routes>
        </main>,
        { locale: 'vi', route: '/ledger/entries/new' },
      );
      await screen.findByRole('textbox', { name: 'Số chứng từ' });
      await pickAccount(1, '6427');
      await typeAmount('Số tiền Nợ', 1, '3000000');
      await pickAccount(2, '1121');
      await typeAmount('Số tiền Có', 2, '3000000');
      await userEvent.click(screen.getByRole('button', { name: 'Lưu và ghi sổ' }));
      if (!isAsked) await act(async () => router.navigate('/ledger/journal'));

      resolve(undefined);

      await findToast(
        'Đã ghi sổ bút toán BT-2027-00001. Bút toán chưa có tệp gốc nên mang nhãn Thiếu tệp',
      );
    });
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

  it('says who is paid for the month already when a pay is made again (UC 4.16, 2i)', async () => {
    signInWith(fin13(EPermissionAction.Create));
    serve();
    server.use(
      http.post('*/journal-entries', () =>
        HttpResponse.json(
          {
            code: EApiErrorCode.JournalEntryInvalid,
            details: [
              {
                code: EJournalIssueCode.EmployeePaidAlready,
                severity: EJournalIssueSeverity.Error,
                params: {
                  employeeCode: 'NV012',
                  salaryMonth: '2025-07',
                  holderId: 'je-9',
                  holderStatus: EJournalEntryStatus.Draft,
                  holderNumber: null,
                  holderDate: '2025-07-31',
                },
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
    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    expect(await screen.findByText('Chưa lưu được bút toán')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Nhân viên NV012 đã có lương nhập bù tháng 07/2025 ở bút toán nháp ngày 31/07/2025. Hãy xóa bút toán nháp đó rồi làm lại',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mở bút toán nháp' })).toHaveAttribute(
      'href',
      '/ledger/entries/je-9',
    );
  });

  describe('sent again with another content, after a save whose answer never came', () => {
    /** The first save makes a draft and is lost; `saveOver` answers the one over that draft. */
    const saveTwice = async (saveOver: () => Response) => {
      signInWith(fin13(EPermissionAction.Create));
      const sent: ICreateJournalEntryInput[] = [];
      serve();
      server.use(
        http.post('*/journal-entries', async ({ request }) => {
          const body = (await request.json()) as ICreateJournalEntryInput;
          sent.push(body);
          if (sent.length === 1) return HttpResponse.json({}, { status: 504 });
          return body.replacesVersion === undefined
            ? HttpResponse.json({ code: EApiErrorCode.JournalEntryAlreadyMade }, { status: 409 })
            : saveOver();
        }),
      );
      const view = renderForm();
      await screen.findByRole('textbox', { name: 'Số chứng từ' });
      await pickAccount(1, '6427');
      await typeAmount('Số tiền Nợ', 1, '3000000');
      await pickAccount(2, '1121');
      await typeAmount('Số tiền Có', 2, '3000000');
      await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));
      expect(await screen.findByText(/^Máy chủ phản hồi quá lâu/)).toBeInTheDocument();

      await typeAmount('Số tiền Nợ', 1, '4000000');
      await typeAmount('Số tiền Có', 2, '4000000');
      await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));
      await waitFor(() => expect(sent).toHaveLength(3));
      expect(sent[2]).toMatchObject({ replacesVersion: 0, lines: [{ debit: 4_000_000 }, {}] });
      return view;
    };

    it('saves it over the draft that was made, told as any new draft', async () => {
      const { router } = await saveTwice(() => HttpResponse.json(savedJournalEntryFixture));

      expect(await screen.findByText('Đã thêm bút toán nháp')).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/ledger/entries/je-1');
    });

    it('keeps what is typed when that draft was changed in another tab (MSG-CHUNG-03)', async () => {
      const { router } = await saveTwice(() =>
        HttpResponse.json(
          {
            code: EApiErrorCode.JournalEntryChangedByYou,
            mentions: ['', '2027-01-12T03:05:00.000Z'],
          },
          { status: 409 },
        ),
      );

      expect(
        await screen.findByText(
          /^Bạn vừa đổi bút toán ở thẻ trình duyệt khác lúc 10:05 12\/01\/2027\. Hãy tải lại trang/,
        ),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/ledger/entries/new');
      expect(within(getRow(1)).getByText('4.000.000')).toBeInTheDocument();
    });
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

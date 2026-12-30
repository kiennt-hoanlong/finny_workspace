import {
  composePermissionCode,
  EAuditModule,
  EEntryImportAskCode,
  EEntryImportUnkeptReason,
  EEntrySide,
  EPermissionAction,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { ReloadFailureNotice } from '@/components/common';
import { ENTRY_IMPORT_CHECK_ROUTE } from '@/features/journal';
import {
  answerLeaveQuestion,
  entryImportReviewFixture,
  madeEntryImportFixture,
  makeAccount,
  mindraFixture,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
} from '@/test-utils';

import { EntryImportCheckPage } from './entry-import-check-page';
import { LeaveGuard } from './leave-guard';

import type {
  ICodedRef,
  ICreateEntryImportInput,
  IEntryImportAskRow,
  IEntryImportChoices,
  IEntryImportReview,
} from '@finny/shared';
import type { DefaultBodyType } from 'msw';

const { Debit, Credit } = EEntrySide;

const CHART = [
  ['1111', 'Tiền Việt Nam'],
  ['1121', 'Tiền gửi ngân hàng VND'],
  ['6427', 'Chi phí dịch vụ mua ngoài'],
  ['6428', 'Chi phí bằng tiền khác'],
].map(([code = '', name = '']) => makeAccount({ id: `a-${code}`, code, name }));

const refOf = (code: string): ICodedRef => {
  const found = CHART.find((account) => account.code === code);
  if (!found) throw new Error(`the chart has no ${code}`);
  return { id: found.id, code, name: found.name };
};

const row = (
  rowNo: number,
  side: EEntrySide,
  account: ICodedRef | null = null,
): IEntryImportAskRow => ({
  rowNo,
  side,
  documentNumber: `PC0000${rowNo}`,
  amount: 5_000_000,
  account,
});

/** Old account 6422 waits for one, on rows 2 and 3; 1121 of the same rows is that of the table. */
const REVIEW: IEntryImportReview = {
  ...entryImportReviewFixture,
  entryCount: 0,
  asks: [
    {
      code: EEntryImportAskCode.MisaAccountUnmapped,
      accountCode: '6422',
      accountName: 'Chi phí quản lý doanh nghiệp',
      suggestedCode: null,
      account: null,
      rows: [row(2, Debit), row(3, Debit)],
      isAnswered: false,
    },
  ],
  matches: [
    {
      misaAccountCode: '1121',
      accountName: 'Tiền Việt Nam',
      account: refOf('1121'),
      rows: [row(2, Credit), row(3, Credit)],
    },
  ],
  duplicates: [],
  reminders: [],
  unusedValues: [],
  marks: [],
  skipped: [],
};

/** The backend, as far as the accounts chosen go: each line and each row takes its own. */
const weigh = (choices: IEntryImportChoices): IEntryImportReview => {
  const chosen = (code: string): ICodedRef | null => {
    const made = choices.misaAccounts.find(({ misaAccountCode }) => misaAccountCode === code);
    return made ? refOf(made.accountId.slice(2)) : null;
  };
  const place = (shared: ICodedRef | null) => (asked: IEntryImportAskRow) => {
    const made = choices.rows.find(
      ({ rowNo, side }) => rowNo === asked.rowNo && side === asked.side,
    );
    const account = made ? refOf(made.accountId.slice(2)) : null;
    return { ...asked, account: account?.id === shared?.id ? null : account };
  };
  const asks = REVIEW.asks.map((ask) => {
    const account = chosen(ask.accountCode ?? '');
    const rows = ask.rows.map(place(account));
    return { ...ask, account, rows, isAnswered: rows.every((each) => each.account ?? account) };
  });
  const matches = REVIEW.matches.map((match) => {
    const account = chosen(match.misaAccountCode) ?? match.account;
    return { ...match, account, rows: match.rows.map(place(account)) };
  });
  const isKept = matches[0]?.account.code === '1121' || !choices.isLookupSaved;
  return {
    ...REVIEW,
    asks,
    matches,
    unkeptChoices: isKept
      ? []
      : [
          {
            reason: EEntryImportUnkeptReason.LookupKept,
            misaAccountCode: '1121',
            accountCode: matches[0]?.account.code ?? null,
            companyName: null,
          },
        ],
  };
};

/** The check of the file, once it is read; gives the choices each check was asked with. */
const renderCheck = async (
  answer: (choices: IEntryImportChoices) => IEntryImportReview = weigh,
  readAccounts: () => HttpResponse<DefaultBodyType> = () => HttpResponse.json(CHART),
) => {
  const asked: IEntryImportChoices[] = [];
  server.use(
    http.get('*/accounts', readAccounts),
    http.post<never, IEntryImportChoices>(
      '*/entry-imports/checks/:id/review',
      async ({ request }) => {
        const choices = await request.json();
        asked.push(choices);
        return HttpResponse.json({ entryImportId: null, review: answer(choices) });
      },
    ),
  );
  signInWith(
    [EPermissionAction.View, EPermissionAction.Create].map((action) =>
      composePermissionCode(EAuditModule.Fin13, action),
    ),
    mindraFixture,
  );
  const { router } = renderWithProviders(
    <>
      <ReloadFailureNotice />
      <Routes>
        <Route element={<LeaveGuard />}>
          <Route element={<EntryImportCheckPage />} path={ENTRY_IMPORT_CHECK_ROUTE} />
          <Route element={null} path="*" />
        </Route>
      </Routes>
    </>,
    { locale: 'vi', route: '/ledger/entry-imports/checks/eic-1' },
  );
  const card = await screen.findByRole('region', { name: 'Tài khoản trong tệp' });
  return { asked, card, router };
};

const box = (name: string) => screen.getByRole('combobox', { name });

const choose = async (name: string, code: string): Promise<void> => {
  const field = box(name);
  await userEvent.clear(field);
  await userEvent.type(field, code);
  await userEvent.click(
    await within(screen.getByRole('listbox')).findByRole('option', {
      name: new RegExp(`^${code}`),
    }),
  );
};

const makeButton = () => screen.getByRole('button', { name: 'Lập bút toán Nháp' });

/** The lines of the card: what each says besides its box. */
const linesOf = (card: HTMLElement): (string | null)[] =>
  within(card)
    .getAllByRole('row')
    .slice(1)
    .map((line) => line.textContent);

describe('EntryImportCheckPage "Tài khoản trong tệp" (UC 4.17 bước 3; Figma 1665:236077)', () => {
  beforeAll(() => {
    stubModalDialogs();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('lists what waits for an account over what is matched (1426-q1)', async () => {
    const { card } = await renderCheck();

    expect(card).toHaveTextContent('2 tài khoản');
    expect(within(card).getAllByRole('row')[0]).toHaveTextContent(
      'Tài khoản trong tệpTên tài khoản MISA cũSố dòngTài khoản FinnyTrạng thái',
    );
    expect(linesOf(card)).toEqual([
      '6422Chi phí quản lý doanh nghiệpDòng 2–3 của tệp: tài khoản MISA cũ 6422 chưa đổi được sang tài khoản Finny. Hãy chọn tài khoản Finny2Chưa có tài khoản Finny',
      '1121Tiền Việt Nam2Đã khớp',
    ]);
    expect(box('Tài khoản Finny của 6422')).toHaveValue('');
    await waitFor(() =>
      expect(box('Tài khoản Finny của 1121')).toHaveValue('1121 · Tiền gửi ngân hàng VND'),
    );
    const notice = screen.getByRole('status');
    expect(notice).toHaveTextContent('1 tài khoản trong tệp chưa có tài khoản Finny');
    expect(notice).toHaveTextContent(
      'Chọn tài khoản Finny cho các dòng có nhãn Chưa có tài khoản Finny rồi bấm Lập bút toán Nháp',
    );
    expect(screen.getByRole('checkbox', { name: 'Lưu vào bảng tra' })).toBeChecked();
  });

  it('chooses one account for all the rows of an old one', async () => {
    const { asked, card } = await renderCheck();

    await choose('Tài khoản Finny của 6422', '6427');

    await waitFor(() => expect(within(card).getByText('Đã chọn')).toBeInTheDocument());
    expect(within(card).getByText('Đã khớp')).toBeInTheDocument();
    await waitFor(() => expect(makeButton()).toBeEnabled());
    expect(asked.at(-1)?.misaAccounts).toEqual([{ misaAccountCode: '6422', accountId: 'a-6427' }]);
    expect(box('Tài khoản Finny của 6422')).toHaveValue('6427 · Chi phí dịch vụ mua ngoài');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByText(/Không có dòng nào cần chọn tài khoản Finny$/)).toBeInTheDocument();
  });

  it('opens a line to choose for one row of it, and to put it back (1426-q2)', async () => {
    const { asked, card } = await renderCheck();
    await choose('Tài khoản Finny của 6422', '6427');
    await waitFor(() => expect(makeButton()).toBeEnabled());

    const opener = within(card).getByRole('button', { name: 'Chọn riêng từng dòng của 6422' });
    expect(opener).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(opener);
    expect(opener).toHaveAttribute('aria-expanded', 'true');
    expect(card).toHaveTextContent('Dòng 3Chứng từ PC00003 · bên Nợ · 5.000.000');
    expect(box('Tài khoản Finny của dòng 3, bên Nợ')).toHaveValue(
      '6427 · Chi phí dịch vụ mua ngoài',
    );

    await choose('Tài khoản Finny của dòng 3, bên Nợ', '6428');
    await waitFor(() => expect(makeButton()).toBeEnabled());
    expect(card).toHaveTextContent('1 dòng chọn riêng');
    expect(asked.at(-1)?.rows).toEqual([{ rowNo: 3, side: Debit, accountId: 'a-6428' }]);

    await choose('Tài khoản Finny của dòng 3, bên Nợ', '6427');
    await waitFor(() => expect(makeButton()).toBeEnabled());
    expect(card).not.toHaveTextContent('dòng chọn riêng');
    expect(asked.at(-1)?.rows).toEqual([]);
  });

  it('gives a matched account another one for this import, and says that the table is kept', async () => {
    const { asked, card } = await renderCheck();

    await choose('Tài khoản Finny của 1121', '1111');
    await waitFor(() => expect(linesOf(card)[1]).toBe('1121Tiền Việt Nam2Đã chọn'));

    expect(
      await screen.findByText(
        'Bảng tra đã có tài khoản Finny cho tài khoản MISA cũ 1121 nên không ghi đè. Lựa chọn 1111 chỉ dùng cho lần nhập này',
      ),
    ).toBeInTheDocument();
    expect(asked.at(-1)?.misaAccounts).toEqual([{ misaAccountCode: '1121', accountId: 'a-1111' }]);

    await userEvent.click(screen.getByRole('checkbox', { name: 'Lưu vào bảng tra' }));

    await waitFor(() => expect(screen.queryByText(/^Bảng tra đã có/)).not.toBeInTheDocument());
    expect(asked.at(-1)?.isLookupSaved).toBe(false);
  });

  it('says that an account chosen can be used no more, and reads the list again', async () => {
    let reads = 0;
    // The file is checked as if it had not been chosen: it was stopped since the page opened.
    const { card } = await renderCheck((choices) => weigh({ ...choices, misaAccounts: [] }));
    server.use(
      http.get('*/accounts', () => {
        reads += 1;
        return HttpResponse.json(CHART.filter(({ code }) => code !== '6427'));
      }),
    );

    await choose('Tài khoản Finny của 6422', '6427');

    expect(
      await screen.findByText(
        'Tài khoản Finny 6427 không còn dùng được nên chưa nhận lựa chọn này. Hãy chọn tài khoản khác',
      ),
    ).toBeInTheDocument();
    await waitFor(() => expect(reads).toBe(1));
    expect(within(card).getByText('Chưa có tài khoản Finny')).toBeInTheDocument();
    expect(box('Tài khoản Finny của 6422')).toHaveValue('');
  });

  it('shows the accounts the answer gives while the list of accounts is not there', async () => {
    await renderCheck(weigh, () => HttpResponse.json({ code: 'INTERNAL' }, { status: 500 }));

    expect(box('Tài khoản Finny của 1121')).toHaveValue('1121 · Tiền gửi ngân hàng VND');
  });

  it('asks before the choices are lost, and not while there is none (MSG-CHUNG-37)', async () => {
    const { router } = await renderCheck();
    await choose('Tài khoản Finny của 6422', '6427');

    await userEvent.click(screen.getByRole('link', { name: 'Hủy' }));
    await answerLeaveQuestion('Ở lại');

    expect(router.state.location.pathname).toBe('/ledger/entry-imports/checks/eic-1');
    expect(box('Tài khoản Finny của 6422')).toHaveValue('6427 · Chi phí dịch vụ mua ngoài');
    await userEvent.click(screen.getByRole('link', { name: 'Hủy' }));
    await answerLeaveQuestion('Vẫn rời đi');
    await waitFor(() => expect(router.state.location.pathname).toBe('/ledger/entry-imports'));
  });

  it('stays when a choice cannot be checked, and makes nothing until it is', async () => {
    const { asked, card, router } = await renderCheck();
    let isDown = true;
    server.use(
      http.post<never, IEntryImportChoices>(
        '*/entry-imports/checks/:id/review',
        async ({ request }) => {
          const choices = await request.json();
          asked.push(choices);
          return isDown
            ? HttpResponse.json({ code: 'INTERNAL' }, { status: 500 })
            : HttpResponse.json({ entryImportId: null, review: weigh(choices) });
        },
      ),
    );
    await choose('Tài khoản Finny của 6422', '6427');
    const retry = await screen.findByRole('button', { name: 'Thử lại' });

    expect(card).toBeInTheDocument();
    expect(box('Tài khoản Finny của 6422')).toHaveValue('6427 · Chi phí dịch vụ mua ngoài');
    expect(makeButton()).toBeDisabled();
    // What was chosen would be lost all the same (MSG-CHUNG-37).
    await act(async () => router.navigate('/ledger/entry-imports'));
    await answerLeaveQuestion('Ở lại');
    isDown = false;
    await userEvent.click(retry);

    await waitFor(() => expect(makeButton()).toBeEnabled());
    expect(asked.at(-1)?.misaAccounts).toEqual([{ misaAccountCode: '6422', accountId: 'a-6427' }]);
    expect(retry).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/ledger/entry-imports/checks/eic-1');
  });

  it('puts a row back with its line once the line goes where the row did', async () => {
    const { asked, card } = await renderCheck();
    await choose('Tài khoản Finny của 6422', '6427');
    await userEvent.click(
      within(card).getByRole('button', { name: 'Chọn riêng từng dòng của 6422' }),
    );
    await choose('Tài khoản Finny của dòng 3, bên Nợ', '6428');
    await waitFor(() => expect(card).toHaveTextContent('1 dòng chọn riêng'));

    await choose('Tài khoản Finny của 6422', '6428');

    await waitFor(() => expect(asked.at(-1)?.rows).toEqual([]));
    expect(card).not.toHaveTextContent('dòng chọn riêng');
  });

  it('leaves at once a check nothing was chosen on', async () => {
    const { router } = await renderCheck();

    await userEvent.click(screen.getByRole('link', { name: 'Hủy' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/ledger/entry-imports'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('makes the drafts with every choice of the page, and opens them without asking', async () => {
    const sent: ICreateEntryImportInput[] = [];
    server.use(
      http.post<never, ICreateEntryImportInput>('*/entry-imports', async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json(madeEntryImportFixture, { status: 201 });
      }),
    );
    const { router } = await renderCheck();
    await choose('Tài khoản Finny của 6422', '6427');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Lưu vào bảng tra' }));
    await waitFor(() => expect(makeButton()).toBeEnabled());

    await userEvent.click(makeButton());

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.choices).toEqual({
      misaAccounts: [{ misaAccountCode: '6422', accountId: 'a-6427' }],
      accounts: [],
      rows: [],
      merges: [],
      isLookupSaved: false,
    });
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/ledger/entry-imports/ei-2025-07'),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks each side of a row with one account on both (2h), and an empty one by its row (2e)', async () => {
    const { asked, card } = await renderCheck((choices) => ({
      ...REVIEW,
      matches: [],
      asks: [
        {
          code: EEntryImportAskCode.SameAccount,
          accountCode: '1121',
          accountName: null,
          suggestedCode: null,
          account: null,
          rows: [
            row(5, Debit, choices.rows[0] ? refOf('1111') : refOf('1121')),
            row(5, Credit, refOf('1121')),
          ],
          isAnswered: choices.rows.length > 0,
        },
        {
          code: EEntryImportAskCode.MisaAccountMissing,
          accountCode: null,
          accountName: null,
          suggestedCode: null,
          account: null,
          rows: [row(6, Credit)],
          isAnswered: false,
        },
      ],
    }));
    expect(linesOf(card)).toEqual([
      '1121Dòng 5 của tệp: tài khoản Nợ và tài khoản Có cùng là 1121. Hãy chọn lại một trong hai tài khoản1Bên NợBên CóNợ và Có cùng tài khoản',
      'Để trốngDòng 6 của tệp: tài khoản MISA cũ bên Có để trống. Hãy chọn tài khoản Finny1Để trống ở tệp',
    ]);
    // Each kind of line is told apart, by the mark it has.
    expect(screen.getAllByRole('status').map((notice) => notice.textContent)).toEqual([
      '1 tài khoản trong tệp chưa có tài khoản FinnyChọn tài khoản Finny cho các dòng có nhãn Để trống ở tệp rồi bấm Lập bút toán Nháp',
      '1 dòng của tệp có tài khoản Nợ và tài khoản Có trùng nhauChọn lại một trong hai tài khoản ở các dòng có nhãn Nợ và Có cùng tài khoản rồi bấm Lập bút toán Nháp',
    ]);

    await choose('Tài khoản Finny của dòng 5, bên Nợ', '1111');

    await waitFor(() => expect(within(card).getByText('Đã chọn')).toBeInTheDocument());
    expect(asked.at(-1)?.rows).toEqual([{ rowNo: 5, side: Debit, accountId: 'a-1111' }]);
  });
});

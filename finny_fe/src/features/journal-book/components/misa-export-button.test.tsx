import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
  IDEMPOTENCY_KEY_HEADER,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';

import {
  accountingOverviewFixture,
  failReads,
  generalJournalPageFixture,
  holdReads,
  mindraFixture,
  misaExportCheckAccountsFixture,
  misaExportCheckCatchUpFixture,
  misaExportCheckNoEntriesFixture,
  misaExportCheckNothingNewFixture,
  misaExportFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { MisaExportButton } from './misa-export-button';

import type { IMisaExportCheck, IMisaExportInput, IWorkingCompany } from '@finny/shared';

const OPEN = 'Xuất sang MISA';
const EXPORT = [EPermissionAction.View, EPermissionAction.Export].map((action) =>
  composePermissionCode(EAuditModule.Fin02, action),
);
const DONE = 'Kỳ 01/2027: 12 dòng bút toán, tệp MDR-01-2027-20270128-1530.xlsx';
const NEW_PARTNERS =
  'Kỳ này có đối tác mới chưa có trên MISA. Hãy xuất danh bạ đối tác, nhập vào MISA trước, rồi mới nhập tệp này';
const PARTNERS_PATH = '/misa-exports/new-partners';
const READING = 'Đang tải…';
const UNREACHABLE = 'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại';
const ONLY_NEW = 'Chỉ xuất bút toán chưa từng xuất sang MISA';
const NO_ENTRIES =
  'Kỳ 01/2027 chưa có bút toán đã chốt để xuất. Hãy chốt version MISA của kỳ này hoặc chọn kỳ khác';
const NO_ANSWER =
  'Máy chủ phản hồi quá lâu. Thao tác có thể đã được thực hiện: hãy kiểm tra lại trước khi thử lần nữa.';
const NOTHING_NEW =
  'Kỳ 01/2027 không còn bút toán đã chốt chưa xuất. Hãy bỏ đánh dấu để xuất lại cả kỳ hoặc chốt thêm bút toán';

/** Answers the check with `check`, and keeps what each request asked for. */
const recordRequests = (check?: IMisaExportCheck) => {
  const checked: IMisaExportInput[] = [];
  const made: IMisaExportInput[] = [];
  /** The key each export was asked for with. */
  const keys: (string | null)[] = [];
  server.use(
    http.post('*/misa-exports/check', async ({ request }) => {
      checked.push((await request.json()) as IMisaExportInput);
      return check ? HttpResponse.json(check) : undefined;
    }),
    http.post('*/misa-exports', async ({ request }) => {
      made.push((await request.json()) as IMisaExportInput);
      keys.push(request.headers.get(IDEMPOTENCY_KEY_HEADER));
      return undefined;
    }),
  );
  return { checked, made, keys };
};

/** Says that MISA has to get new partners of 01/2027 first, and keeps the periods asked about. */
const answerNewPartners = () => {
  const asked: (string | null)[] = [];
  server.use(
    http.get(`*${PARTNERS_PATH}`, ({ request }) => {
      const periodId = new URL(request.url).searchParams.get('periodId');
      asked.push(periodId);
      return HttpResponse.json({ hasNewPartners: periodId === 'ap-2027-01' });
    }),
  );
  return asked;
};

/** Counts the reads of the journal, answered as `canExportMisa` says. */
const answerJournal = (canExportMisa = true) => {
  const read = vi.fn();
  server.use(
    http.get('*/general-journal', () => {
      read();
      const meta = { ...generalJournalPageFixture.meta, canExportMisa };
      return HttpResponse.json({ ...generalJournalPageFixture, meta });
    }),
  );
  return read;
};

/** Keeps the name of each file saved to the downloads of the browser. */
const recordSavedFiles = () => {
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:file-1' }));
  const saved: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function recordClick(
    this: HTMLAnchorElement,
  ) {
    saved.push(this.download);
  });
  return saved;
};

const renderButton = ({
  permissions = EXPORT,
  company = mindraFixture,
}: { permissions?: typeof EXPORT; company?: IWorkingCompany } = {}) => {
  signInWith(permissions, company);
  return renderWithProviders(<MisaExportButton />, { locale: 'vi', route: '/ledger/journal' });
};

/** Opens the dialog and presses "Xuất" on the period of the journal. */
const exportPeriod = async (user: ReturnType<typeof userEvent.setup>, onlyNew = false) => {
  await user.click(await screen.findByRole('button', { name: OPEN }));
  const dialog = screen.getByRole('dialog', { name: OPEN });
  if (onlyNew) {
    await user.click(within(dialog).getByRole('checkbox', { name: ONLY_NEW }));
  }
  await user.click(within(dialog).getByRole('button', { name: 'Xuất' }));
};

describe('MisaExportButton', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each<[name: string, isAllowed: boolean, over: Parameters<typeof renderButton>[0]]>([
    ['someone the backend does not let export (11f)', false, {}],
    ['a role without "Xuất dữ liệu" of FIN-02 (11f)', true, { permissions: [] }],
    [
      'a company that stopped, which is only looked at (FIN-01 QT-16.2 a)',
      true,
      { company: { ...mindraFixture, isActive: false } },
    ],
  ])('is not there for %s', async (_, canExport, over) => {
    const read = answerJournal(canExport);
    const { queryClient } = renderButton(over);

    await waitFor(() => expect(read).toHaveBeenCalled());
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(screen.queryByRole('button', { name: OPEN })).not.toBeInTheDocument();
  });

  it('exports the period of the journal, saves its file and says so (Figma 1665:224098)', async () => {
    const user = userEvent.setup();
    const { checked, made } = recordRequests();
    const saved = recordSavedFiles();
    const { queryClient } = renderButton();

    await user.click(await screen.findByRole('button', { name: OPEN }));
    const dialog = screen.getByRole('dialog', { name: OPEN });
    expect(dialog).toHaveAccessibleDescription(
      'Xuất các bút toán đã chốt của kỳ ra tệp Excel để nhập vào MISA.',
    );
    expect(within(dialog).getByRole('combobox', { name: 'Kỳ' })).toHaveTextContent('01/2027');
    const onlyNew = within(dialog).getByRole('checkbox', { name: ONLY_NEW });
    expect(onlyNew).not.toBeChecked();
    expect(onlyNew).toHaveAccessibleDescription(
      'Bỏ đánh dấu thì xuất cả kỳ, gồm cả bút toán đã xuất trước đây',
    );
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(within(dialog).queryByText(NEW_PARTNERS)).not.toBeInTheDocument();
    expect(within(dialog).queryByText(READING)).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Xuất' }));

    expect(await screen.findByText(DONE)).toBeInTheDocument();
    expect(screen.getByText('Đã xuất sang MISA')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(checked).toEqual([{ periodId: 'ap-2027-01', onlyNew: false }]);
    expect(made).toEqual([{ periodId: 'ap-2027-01', onlyNew: false }]);
    expect(saved).toEqual([misaExportFixture.fileName]);
  });

  it('reminds of the new partners MISA has to get first, and exports all the same (Figma 1823:71302)', async () => {
    const user = userEvent.setup();
    const asked = answerNewPartners();
    const { made } = recordRequests();
    recordSavedFiles();
    const { queryClient } = renderButton();

    await user.click(await screen.findByRole('button', { name: OPEN }));
    expect(await screen.findByText(NEW_PARTNERS)).toBeInTheDocument();
    const period = screen.getByRole('combobox', { name: 'Kỳ' });
    expect(period).toHaveAccessibleDescription(NEW_PARTNERS);
    expect(period).not.toHaveAttribute('aria-invalid');

    await user.click(period);
    await user.click(await screen.findByRole('option', { name: '12/2026' }));
    await waitFor(() => expect(asked).toEqual(['ap-2027-01', 'ap-2026-12']));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(screen.queryByText(NEW_PARTNERS)).not.toBeInTheDocument();
    await user.click(period);
    await user.click(await screen.findByRole('option', { name: '01/2027' }));
    expect(await screen.findByText(NEW_PARTNERS)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Xuất' }));
    expect(await screen.findByText(DONE)).toBeInTheDocument();
    expect(made).toEqual([{ periodId: 'ap-2027-01', onlyNew: false }]);
  });

  it('reminds of nothing where there is nothing to export (11a)', async () => {
    const user = userEvent.setup();
    answerNewPartners();
    recordRequests(misaExportCheckNoEntriesFixture);
    renderButton();

    await user.click(await screen.findByRole('button', { name: OPEN }));
    await screen.findByText(NEW_PARTNERS);
    await user.click(screen.getByRole('button', { name: 'Xuất' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(NO_ENTRIES);
    expect(screen.queryByText(NEW_PARTNERS)).not.toBeInTheDocument();
  });

  it('says that it is still asking about new partners, and holds nothing back meanwhile', async () => {
    const user = userEvent.setup();
    const answer = holdReads({ [PARTNERS_PATH]: { hasNewPartners: true } });
    renderButton();

    await user.click(await screen.findByRole('button', { name: OPEN }));
    expect(await screen.findByText(READING)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xuất' })).toBeEnabled();
    answer();

    expect(await screen.findByText(NEW_PARTNERS)).toBeInTheDocument();
    expect(screen.queryByText(READING)).not.toBeInTheDocument();
  });

  it('asks again each time it opens, and never goes by the answer of before', async () => {
    const user = userEvent.setup();
    const { queryClient } = renderButton();
    await user.click(await screen.findByRole('button', { name: OPEN }));
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    await user.click(screen.getByRole('button', { name: 'Hủy' }));

    failReads([PARTNERS_PATH], 'offline');
    await user.click(screen.getByRole('button', { name: OPEN }));

    expect(await screen.findByText(UNREACHABLE)).toBeInTheDocument();
  });

  it.each([
    ['Finny cannot be reached (MSG-CHUNG-35)', HttpResponse.error(), UNREACHABLE],
    [
      'it failed unexpectedly (MSG-CHUNG-33)',
      HttpResponse.json(
        { code: EApiErrorCode.Internal, message: 'English', requestId: 'E20270128-0932' },
        { status: 500 },
      ),
      'Hệ thống gặp lỗi, mã tra cứu E20270128-0932. Hãy thử lại hoặc gửi mã này cho quản trị viên',
    ],
  ])(
    'says that it cannot tell about new partners, and asks again on "Tải lại": %s',
    async (_, failure, sentence) => {
      const user = userEvent.setup();
      const answer = holdReads({ [PARTNERS_PATH]: { hasNewPartners: true } });
      server.use(http.get(`*${PARTNERS_PATH}`, () => failure, { once: true }));
      renderButton();

      await user.click(await screen.findByRole('button', { name: OPEN }));
      expect(await screen.findByText(sentence)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Xuất' })).toBeEnabled();
      await user.click(screen.getByRole('button', { name: 'Tải lại' }));
      expect(await screen.findByText(READING)).toBeInTheDocument();
      expect(screen.queryByText(sentence)).not.toBeInTheDocument();
      answer();

      expect(await screen.findByText(NEW_PARTNERS)).toBeInTheDocument();
    },
  );

  it('says under the period that none of its entries is closed, and makes nothing (11a)', async () => {
    const user = userEvent.setup();
    const { made } = recordRequests(misaExportCheckNoEntriesFixture);
    renderButton();

    await exportPeriod(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(NO_ENTRIES);
    const period = screen.getByRole('combobox', { name: 'Kỳ' });
    expect(period).toHaveAttribute('aria-invalid', 'true');
    expect(period).toHaveAccessibleDescription(NO_ENTRIES);
    expect(made).toEqual([]);

    await user.click(period);
    await user.click(await screen.findByRole('option', { name: '12/2026' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('names each account whose MISA rule is not settled, one a line (11c, Figma 1475:260231)', async () => {
    const user = userEvent.setup();
    const { made } = recordRequests(misaExportCheckAccountsFixture);
    renderButton();

    await exportPeriod(user);

    const dialog = await screen.findByRole('dialog', { name: 'Chưa xuất được sang MISA' });
    expect(
      within(dialog).getByText(
        'Tài khoản 3386 chưa xác nhận tài khoản MISA tương ứng. Hãy xác nhận ở Bảng tra tài khoản MISA cũ rồi xuất lại.',
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        'Tài khoản 221 chưa có quy tắc ngầm định còn hiệu lực ở ngày 15/01/2027. Hãy thêm quy tắc rồi xuất lại',
      ),
    ).toBeInTheDocument();
    expect(made).toEqual([]);

    await user.click(within(dialog).getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('says under the checkbox that every closed entry was exported, to clear it at once (11d)', async () => {
    const user = userEvent.setup();
    const { checked, made } = recordRequests(misaExportCheckNothingNewFixture);
    renderButton();

    await exportPeriod(user, true);

    expect(await screen.findByRole('alert')).toHaveTextContent(NOTHING_NEW);
    const onlyNew = screen.getByRole('checkbox', { name: ONLY_NEW });
    expect(onlyNew).toBeChecked();
    expect(onlyNew).toHaveAccessibleDescription(
      `Bỏ đánh dấu thì xuất cả kỳ, gồm cả bút toán đã xuất trước đây ${NOTHING_NEW}`,
    );
    expect(checked).toEqual([{ periodId: 'ap-2027-01', onlyNew: true }]);
    expect(made).toEqual([]);

    await user.click(onlyNew);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each([
    ['11a', EApiErrorCode.MisaExportNothingToExport, NO_ENTRIES],
    ['11d', EApiErrorCode.MisaExportNothingNew, NOTHING_NEW],
  ])('says the same when only the export found it, after the check: %s', async (_, code, text) => {
    const user = userEvent.setup();
    server.use(
      http.post('*/misa-exports', () =>
        HttpResponse.json({ code, message: 'nothing' }, { status: 422 }),
      ),
    );
    renderButton();

    await exportPeriod(user, true);

    expect(await screen.findByRole('alert')).toHaveTextContent(text);
  });

  it('asks before exporting a catch-up period, and exports on "Vẫn xuất" (11e)', async () => {
    const user = userEvent.setup();
    const { made } = recordRequests(misaExportCheckCatchUpFixture);
    recordSavedFiles();
    renderButton();

    await exportPeriod(user);

    const dialog = await screen.findByRole('dialog', { name: 'Kỳ nhập bù' });
    expect(dialog).toHaveAccessibleDescription(
      'Kỳ 01/2027 là kỳ nhập bù, đã có trên MISA. Xuất lại có thể nhân đôi số liệu',
    );
    expect(made).toEqual([]);

    await user.click(within(dialog).getByRole('button', { name: 'Vẫn xuất' }));

    expect(await screen.findByText(DONE)).toBeInTheDocument();
    expect(made).toHaveLength(1);
  });

  it('goes back to the period, as it was chosen, on "Không" (11e)', async () => {
    const user = userEvent.setup();
    const { made } = recordRequests(misaExportCheckCatchUpFixture);
    renderButton();

    await exportPeriod(user, true);
    const question = await screen.findByRole('dialog', { name: 'Kỳ nhập bù' });
    await user.click(within(question).getByRole('button', { name: 'Không' }));

    const dialog = screen.getByRole('dialog', { name: OPEN });
    expect(within(dialog).getByRole('checkbox', { name: ONLY_NEW })).toBeChecked();
    expect(within(dialog).getByRole('button', { name: 'Xuất' })).toBeEnabled();
    expect(made).toEqual([]);
  });

  it('is not left by "Không" or Escape once the export of a catch-up period is on its way', async () => {
    const user = userEvent.setup();
    recordRequests(misaExportCheckCatchUpFixture);
    server.use(
      http.post('*/misa-exports', async () => {
        await delay(200);
        return undefined;
      }),
    );
    const saved = recordSavedFiles();
    renderButton();

    await exportPeriod(user);
    const question = await screen.findByRole('dialog', { name: 'Kỳ nhập bù' });
    await user.click(within(question).getByRole('button', { name: 'Vẫn xuất' }));
    expect(within(question).getByRole('button', { name: 'Không' })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: 'Kỳ nhập bù' })).toBeInTheDocument();

    expect(await screen.findByText(DONE)).toBeInTheDocument();
    expect(saved).toEqual([misaExportFixture.fileName]);
  });

  it('asks a company without a period to choose one, and sends nothing', async () => {
    const user = userEvent.setup();
    const { checked } = recordRequests();
    const asked = answerNewPartners();
    server.use(
      http.get('*/accounting/overview', () =>
        HttpResponse.json({ ...accountingOverviewFixture, periods: [], currentPeriodId: null }),
      ),
    );
    renderButton();

    await user.click(await screen.findByRole('button', { name: OPEN }));
    const dialog = screen.getByRole('dialog', { name: OPEN });
    expect(within(dialog).getByRole('combobox', { name: 'Kỳ' })).toHaveTextContent('Chọn kỳ');
    await user.click(within(dialog).getByRole('button', { name: 'Xuất' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Chưa chọn kỳ. Hãy chọn kỳ');
    expect(checked).toEqual([]);
    expect(asked).toEqual([]);
    expect(within(dialog).queryByText(READING)).not.toBeInTheDocument();
  });

  it('stays open until the export is made: closed before, its file would be lost', async () => {
    const user = userEvent.setup();
    server.use(
      http.post('*/misa-exports', async () => {
        await delay(200);
        return undefined;
      }),
    );
    const saved = recordSavedFiles();
    renderButton();

    await exportPeriod(user);

    const dialog = screen.getByRole('dialog', { name: OPEN });
    expect(within(dialog).getByRole('button', { name: 'Hủy' })).toBeDisabled();
    expect(within(dialog).getByRole('combobox', { name: 'Kỳ' })).toBeDisabled();
    expect(within(dialog).getByRole('checkbox', { name: ONLY_NEW })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: OPEN })).toBeInTheDocument();

    expect(await screen.findByText(DONE)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(saved).toEqual([misaExportFixture.fileName]);
  });

  it('exports on Enter at the last box (FIN-01 mục 6 dòng 19 f)', async () => {
    const user = userEvent.setup();
    const { made } = recordRequests();
    recordSavedFiles();
    renderButton();

    await user.click(await screen.findByRole('button', { name: OPEN }));
    screen.getByRole('checkbox', { name: ONLY_NEW }).focus();
    await user.keyboard('{Enter}');

    expect(await screen.findByText(DONE)).toBeInTheDocument();
    expect(made).toHaveLength(1);
  });

  const refusal = (status: number, code?: EApiErrorCode) =>
    HttpResponse.json({ code, message: 'English' }, { status });

  it.each([
    [
      'someone changed the books meanwhile',
      refusal(409, EApiErrorCode.MisaExportStale),
      'Sổ vừa có thay đổi trong lúc xuất. Hãy bấm xuất lại.',
    ],
    [
      'the company stopped meanwhile (MSG-CHUNG-08)',
      refusal(403, EApiErrorCode.CompanyInactive),
      'Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
    ],
    [
      'nothing was written (MSG-CHUNG-36)',
      refusal(500, EApiErrorCode.Internal),
      'Xuất sang MISA không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    ],
    [
      'the log could not be written, so nothing was (FIN-21)',
      refusal(500, EApiErrorCode.AuditLogWriteFailed),
      'Không ghi được nhật ký nên thao tác chưa được thực hiện. Hãy thử lại',
    ],
    [
      'Finny cannot be reached',
      HttpResponse.error(),
      'Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.',
    ],
    ['no answer came in time', refusal(504), NO_ANSWER],
  ])(
    'says why the export failed, and keeps what was chosen and the focus: %s',
    async (_, answer, sentence) => {
      const user = userEvent.setup();
      server.use(http.post('*/misa-exports', () => answer));
      renderButton();

      await exportPeriod(user, true);

      expect(await screen.findByText(sentence)).toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: ONLY_NEW })).toBeChecked();
      expect(screen.getByRole('button', { name: 'Xuất' })).toHaveFocus();
    },
  );

  it.each([
    ['no answer came in time', refusal(504)],
    ['the connection was lost', HttpResponse.error()],
  ])(
    'gets the export made the first time when pressed again after %s: a check would find its entries exported',
    async (_, answer) => {
      const user = userEvent.setup();
      const { checked, made, keys } = recordRequests();
      server.use(
        http.post(
          '*/misa-exports',
          ({ request }) => {
            keys.push(request.headers.get(IDEMPOTENCY_KEY_HEADER));
            return answer;
          },
          { once: true },
        ),
      );
      const saved = recordSavedFiles();
      renderButton();

      await exportPeriod(user, true);
      await screen.findByText(/^(Máy chủ phản hồi quá lâu|Không kết nối được tới máy chủ)/);
      await user.click(screen.getByRole('button', { name: 'Xuất' }));

      expect(await screen.findByText(DONE)).toBeInTheDocument();
      expect(checked).toEqual([{ periodId: 'ap-2027-01', onlyNew: true }]);
      expect(made).toEqual([{ periodId: 'ap-2027-01', onlyNew: true }]);
      const [first, second] = keys;
      expect(first).toBeTruthy();
      expect(second).toBe(first);
      expect(saved).toEqual([misaExportFixture.fileName]);
    },
  );

  it('checks again when something else is asked for after that, and exports it under another key', async () => {
    const user = userEvent.setup();
    const { checked, made, keys } = recordRequests();
    server.use(
      http.post(
        '*/misa-exports',
        ({ request }) => {
          keys.push(request.headers.get(IDEMPOTENCY_KEY_HEADER));
          return refusal(504);
        },
        { once: true },
      ),
    );
    recordSavedFiles();
    renderButton();

    await exportPeriod(user, true);
    await screen.findByText(NO_ANSWER);
    await user.click(screen.getByRole('checkbox', { name: ONLY_NEW }));
    await user.click(screen.getByRole('button', { name: 'Xuất' }));

    expect(await screen.findByText(DONE)).toBeInTheDocument();
    expect(checked.map(({ onlyNew }) => onlyNew)).toEqual([true, false]);
    expect(made).toEqual([{ periodId: 'ap-2027-01', onlyNew: false }]);
    // Under the first key the server would answer with the export made the first time.
    const [first, second] = keys;
    expect(first).toBeTruthy();
    expect(second).toBeTruthy();
    expect(second).not.toBe(first);
  });

  it('checks again when the export finds an account that is not settled (11c)', async () => {
    const user = userEvent.setup();
    let checks = 0;
    server.use(
      http.post('*/misa-exports/check', () => {
        checks += 1;
        return checks === 1 ? undefined : HttpResponse.json(misaExportCheckAccountsFixture);
      }),
      http.post('*/misa-exports', () => refusal(422, EApiErrorCode.MisaExportBlocked)),
    );
    renderButton();

    await exportPeriod(user);

    const dialog = await screen.findByRole('dialog', { name: 'Chưa xuất được sang MISA' });
    expect(within(dialog).getByText(/^Tài khoản 3386 chưa xác nhận/)).toBeInTheDocument();
    expect(checks).toBe(2);
  });

  it('fetches only the file again when it did not arrive after the export', async () => {
    const user = userEvent.setup();
    const { made } = recordRequests();
    let fileRequests = 0;
    server.use(
      http.get('*/misa-exports/:id/file', () => {
        fileRequests += 1;
        return fileRequests <= 2 ? HttpResponse.json({}, { status: 503 }) : undefined;
      }),
    );
    const saved = recordSavedFiles();
    renderButton();

    await exportPeriod(user);

    expect(
      await screen.findByText('Đã xuất kỳ 01/2027 nhưng tệp chưa tải về máy. Hãy bấm Tải lại tệp.'),
    ).toBeInTheDocument();

    const again = screen.getByRole('button', { name: 'Tải lại tệp' });
    await user.click(again);
    await waitFor(() => expect(fileRequests).toBe(2));
    await waitFor(() => expect(again).toBeEnabled());
    expect(again).toHaveFocus();
    await user.click(again);

    expect(await screen.findByText(DONE)).toBeInTheDocument();
    expect(made).toHaveLength(1);
    expect(saved).toEqual([misaExportFixture.fileName]);
  });
});

import { EApiErrorCode, EPartnerCodeChangeStatus } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import {
  hoanLongFixture,
  mindraFixture,
  partnerCodeChangeAtChiefAccountantFixture,
  partnerCodeChangeWithdrawnFixture,
  payrollApprovalFixture,
  pendingApprovalFixture,
  server,
  sessionUserFixture,
  signInWith,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from '../router';

import type { IPartnerCodeChange, IPendingApprovalRow } from '@finny/shared';

const LIST = '/system/payroll-approvals';
const PAYROLL_API = '*/api/backend/payroll-requests/pending-for-me';
const CODE_CHANGE_API = '*/api/backend/partner-code-changes/waiting-for-me';
const EMPTY = 'Không có đề nghị nào chờ bạn duyệt';
const NO_MATCH = 'Không có dòng nào khớp điều kiện tìm, lọc';
const CODE_CHANGES_FAILED = 'Chưa tải được yêu cầu đổi mã đối tác';
const PAYROLL_FAILED = 'Chưa tải được đề nghị đổi tài khoản nhận lương';
const ACCOUNT = `Tài khoản ${sessionUserFixture.name}`;
const PAYROLL_KIND = 'Đổi tài khoản nhận lương';
const CODE_KIND = 'Đổi mã đối tác';

const at = (day: number, minute = 0): string =>
  new Date(Date.UTC(2027, 0, day, 2, minute)).toISOString();

const MINDRA = { id: mindraFixture.id, code: 'MDR', name: 'Mindra', isActive: true };
const HOAN_LONG = { id: hoanLongFixture.id, code: 'HL', name: 'Hoàn Long', isActive: true };
const STOPPED_MINDRA = { ...MINDRA, isActive: false };

const makePayroll = (id: string, submittedAt: string): IPendingApprovalRow => ({
  ...pendingApprovalFixture,
  id,
  submittedAt,
  company: MINDRA,
  employee: { ...pendingApprovalFixture.employee, code: `NV-${id}` },
});

const makeCodeChange = (id: string, submittedAt: string): IPartnerCodeChange => ({
  ...partnerCodeChangeAtChiefAccountantFixture,
  id,
  submittedAt,
  oldCode: `DT-${id}`,
});

const THREE_CODE_CHANGES = [
  makeCodeChange('c1', at(5)),
  makeCodeChange('c2', at(6)),
  makeCodeChange('c3', at(7)),
];
const TWO_PAYROLL = [makePayroll('p1', at(4)), makePayroll('p2', at(8))];

const answerPayroll = (rows: IPendingApprovalRow[]): void =>
  server.use(http.get(PAYROLL_API, () => HttpResponse.json(rows)));

const answerCodeChanges = (changes: IPartnerCodeChange[]): void =>
  server.use(http.get(CODE_CHANGE_API, () => HttpResponse.json(changes)));

const failWith = (path: string, status: number): void =>
  server.use(http.get(path, () => HttpResponse.json({}, { status })));

const renderApp = (route: string = LIST) => {
  window.history.replaceState(null, '', route);
  stubViewportWidth(1440);
  // As in the app, a read stays fresh for a minute unless its query says otherwise.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 60_000 }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="vi">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return { router, queryClient };
};

const findBody = async () =>
  within(await within(await screen.findByRole('main')).findByRole('table'));

/** The cells of every request on screen, top to bottom. */
const readRows = async (): Promise<(string | null)[][]> =>
  (await findBody())
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    );

const readKinds = async (): Promise<(string | null | undefined)[]> =>
  (await readRows()).map(([kind]) => kind);

const accountButton = () => screen.getByRole('button', { name: new RegExp(`^${ACCOUNT}`) });

const accountButtonOf = async (count: number): Promise<HTMLElement> =>
  screen.findByRole('button', { name: `${ACCOUNT}, ${count} đề nghị chờ tôi duyệt` });

const openMenu = async (): Promise<HTMLElement> => {
  await screen.findByRole('button', { name: new RegExp(`^${ACCOUNT}`) });
  await userEvent.click(accountButton());
  return screen.getByRole('menu');
};

/** Nowhere on the frame or the page is there a number of requests. */
const expectNoNumber = async (): Promise<void> => {
  expect(accountButton()).toHaveAccessibleName(ACCOUNT);
  expect(accountButton()).toHaveTextContent(/^DU$/);
  expect(screen.queryByText(/^\d+ đề nghị$/)).not.toBeInTheDocument();
  const menu = await openMenu();
  expect(within(menu).getByRole('menuitem', { name: 'Đề nghị chờ tôi duyệt' })).toBeVisible();
};

const choose = async (filter: string, option: string): Promise<void> => {
  await userEvent.click(await screen.findByRole('combobox', { name: filter }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};

describe('"Đề nghị chờ tôi duyệt" (FIN-01 Bảng 3.8)', () => {
  beforeAll(stubModalDialogs);

  beforeEach(() => {
    signInWith([]);
    answerCodeChanges([]);
    server.use(
      http.get('*/api/backend/auth/companies', () =>
        HttpResponse.json([hoanLongFixture, mindraFixture]),
      ),
      http.get('*/api/backend/payroll-requests/:id', () =>
        HttpResponse.json(payrollApprovalFixture),
      ),
    );
    // After `payroll-requests/:id`, which would answer this path too.
    answerPayroll([]);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  describe('the merged list', () => {
    it('lists the partner code changes waiting for the CEO with every column (H01)', async () => {
      vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-10T03:00:00.000Z') });
      answerCodeChanges(THREE_CODE_CHANGES);
      renderApp();

      expect(
        (await findBody()).getAllByRole('columnheader').map((cell) => cell.textContent),
      ).toEqual(['Loại', 'Pháp nhân', 'Người gửi', 'Thời điểm gửi', 'Số ngày đã chờ', 'Nội dung']);
      const content = 'DT00210 · Công ty TNHH Văn phòng phẩm Sao Mai';
      expect(await readRows()).toEqual([
        [CODE_KIND, 'Hoàn Long', 'Lê Minh Châu', '05/01/2027 09:00', '5', `DT-c1 → ${content}`],
        [CODE_KIND, 'Hoàn Long', 'Lê Minh Châu', '06/01/2027 09:00', '4', `DT-c2 → ${content}`],
        [CODE_KIND, 'Hoàn Long', 'Lê Minh Châu', '07/01/2027 09:00', '3', `DT-c3 → ${content}`],
      ]);
      expect(screen.getByText('3 đề nghị')).toBeInTheDocument();
      expect(screen.queryByText(EMPTY)).not.toBeInTheDocument();
    });

    it('interleaves the two kinds, oldest first, and counts them all (H03)', async () => {
      answerPayroll([makePayroll('p1', at(5)), makePayroll('p2', at(7))]);
      answerCodeChanges([makeCodeChange('c1', at(6)), makeCodeChange('c2', at(8))]);
      renderApp();

      const rows = await readRows();
      expect(rows.map(([kind]) => kind)).toEqual([
        PAYROLL_KIND,
        CODE_KIND,
        PAYROLL_KIND,
        CODE_KIND,
      ]);
      expect(rows[0]?.at(-1)).toBe('NV-p1 Đặng Thu Trang');
      const menu = await openMenu();
      expect(
        within(menu).getByRole('menuitem', { name: 'Đề nghị chờ tôi duyệt (4)' }),
      ).toBeInTheDocument();
    });

    it('names a company one way in both kinds, and offers it once to filter by (E12)', async () => {
      const company = { ...mindraFixture, name: 'Công ty CP Mindra', shortName: 'Mindra' };
      server.use(
        http.get('*/api/backend/auth/companies', () =>
          HttpResponse.json([hoanLongFixture, company]),
        ),
      );
      answerPayroll([
        { ...makePayroll('p1', at(4)), company: { ...MINDRA, name: company.shortName } },
      ]);
      answerCodeChanges([{ ...makeCodeChange('c1', at(5)), company }]);
      renderApp();

      await waitFor(async () =>
        expect((await readRows()).map(([, name]) => name)).toEqual(['Mindra', 'Mindra']),
      );
      await userEvent.click(screen.getByRole('combobox', { name: 'Pháp nhân' }));
      expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
        'Tất cả',
        'Mindra',
      ]);
    });

    it('opens a code change without a cell of FIN-03, at another working company (H04)', async () => {
      signInWith([], mindraFixture);
      const switched = vi.fn();
      server.events.on('request:start', ({ request }) => {
        if (request.method !== 'GET') switched(request.url);
      });
      answerCodeChanges([partnerCodeChangeAtChiefAccountantFixture]);
      const { router } = renderApp();

      await userEvent.click(await screen.findByRole('link', { name: /^DT00127 → DT00210/ }));

      expect(await screen.findByRole('button', { name: 'Duyệt' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Từ chối' })).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/catalogs/partners/code-changes/pcc-2');
      expect(screen.getByRole('button', { name: /MDR · Mindra$/ })).toBeInTheDocument();
      expect(switched).not.toHaveBeenCalled();
      server.events.removeAllListeners();
    });

    it('opens the approval dialog of a payroll request (H05)', async () => {
      answerPayroll([pendingApprovalFixture]);
      renderApp();

      expect(await readKinds()).toEqual([PAYROLL_KIND]);
      await userEvent.click(screen.getByRole('button', { name: 'NV012 Đặng Thu Trang' }));

      const dialog = await screen.findByRole('dialog');
      expect(await within(dialog).findByText('1903456789012')).toBeInTheDocument();
    });

    it('drops a code change once approved, and counts down without a reload (H08)', async () => {
      let waiting = [
        { ...partnerCodeChangeAtChiefAccountantFixture, submittedAt: at(4) },
        ...THREE_CODE_CHANGES.slice(1),
      ];
      server.use(
        http.get(CODE_CHANGE_API, () => HttpResponse.json(waiting)),
        http.post('*/partner-code-changes/:id/approve', () => {
          waiting = waiting.slice(1);
          return HttpResponse.json({
            ...partnerCodeChangeAtChiefAccountantFixture,
            status: EPartnerCodeChangeStatus.Approved,
            viewer: { canWithdraw: false, decidableRole: null },
          });
        }),
      );
      renderApp();

      await userEvent.click(await screen.findByRole('link', { name: /^DT00127 → DT00210/ }));
      await userEvent.click(await screen.findByRole('button', { name: 'Duyệt' }));

      expect(await accountButtonOf(2)).toBeInTheDocument();
      const menu = await openMenu();
      await userEvent.click(
        within(menu).getByRole('menuitem', { name: 'Đề nghị chờ tôi duyệt (2)' }),
      );
      await waitFor(async () => expect(await readRows()).toHaveLength(2));
      expect(screen.getByText('2 đề nghị')).toBeInTheDocument();
    });

    it('says nothing waits when both reads are empty, with no number anywhere (E01, E15)', async () => {
      renderApp();

      expect(await screen.findByText(EMPTY)).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      expect(screen.queryByText(/^Chưa tải được/)).not.toBeInTheDocument();
      await expectNoNumber();
    });

    it('drops a request withdrawn elsewhere when the list opens again (E11)', async () => {
      const withdrawn = makeCodeChange('pcc-5', at(4));
      answerCodeChanges([withdrawn, ...THREE_CODE_CHANGES]);
      renderApp();
      const link = await screen.findByRole('link', { name: /^DT-pcc-5/ });
      expect(await accountButtonOf(4)).toBeInTheDocument();

      server.use(
        http.get('*/partner-code-changes/pcc-5', () =>
          HttpResponse.json(partnerCodeChangeWithdrawnFixture),
        ),
      );
      answerCodeChanges(THREE_CODE_CHANGES);
      await userEvent.click(link);
      expect(await screen.findByText('Đã rút')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Duyệt' })).not.toBeInTheDocument();
      await userEvent.click(within(await openMenu()).getByText(/^Đề nghị chờ tôi duyệt/));

      expect(await accountButtonOf(3)).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /^DT-pcc-5/ })).not.toBeInTheDocument();
      expect(screen.getByText('3 đề nghị')).toBeInTheDocument();
    });
  });

  describe('the days waiting', () => {
    const readDays = async (): Promise<(string | null | undefined)[]> =>
      (await readRows()).map((cells) => cells[4]);

    it.each([
      ['1 past midnight (E02)', '2027-01-04T16:50:00.000Z', '2027-01-04T17:10:00.000Z', '1'],
      [
        '0 on its own day in Vietnam (E03)',
        '2027-01-04T17:30:00.000Z',
        '2027-01-05T16:00:00.000Z',
        '0',
      ],
    ])('of a code change are %s', async (_case, sent, now, days) => {
      vi.useFakeTimers({ toFake: ['Date'], now: new Date(now) });
      answerCodeChanges([makeCodeChange('c1', sent)]);
      renderApp();

      expect(await readDays()).toEqual([days]);
    });

    it('are the same for two kinds sent in the same minute (E04)', async () => {
      vi.useFakeTimers({ toFake: ['Date'], now: new Date(at(10)) });
      answerPayroll([{ ...makePayroll('p1', at(5)), daysWaiting: 5 }]);
      answerCodeChanges([makeCodeChange('c1', at(5))]);
      renderApp();

      expect(await readDays()).toEqual(['5', '5']);
    });
  });

  describe('the account menu', () => {
    it('counts the requests on the button and on the item, which opens the list (H02)', async () => {
      answerCodeChanges(THREE_CODE_CHANGES);
      const { router } = renderApp('/system');

      expect(await accountButtonOf(3)).toHaveTextContent('3');
      const menu = await openMenu();
      await userEvent.click(
        within(menu).getByRole('menuitem', { name: 'Đề nghị chờ tôi duyệt (3)' }),
      );

      expect(router.state.location.pathname).toBe(LIST);
      expect(await readRows()).toHaveLength(3);
    });

    it('stays usable when both reads are refused (R10)', async () => {
      failWith(PAYROLL_API, 403);
      failWith(CODE_CHANGE_API, 403);
      const { router, queryClient } = renderApp('/');
      await screen.findByRole('button', { name: ACCOUNT });
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.queryByText(/^Chưa tải được/)).not.toBeInTheDocument();
      await expectNoNumber();
      const menu = within(screen.getByRole('menu'));
      expect(menu.getByRole('menuitem', { name: 'Đăng xuất' })).toBeEnabled();
      await userEvent.click(menu.getByRole('menuitem', { name: 'Hồ sơ của tôi' }));
      expect(router.state.location.pathname).toBe('/profile');
      expect(await screen.findByRole('heading', { name: 'Hồ sơ của tôi' })).toBeInTheDocument();
    });
  });

  describe('someone who is not asked to decide requests (UC 4.2, TASK-1353)', () => {
    beforeEach(() => {
      server.use(
        http.get('*/api/backend/me/approver-status', () =>
          HttpResponse.json({ showsPendingApprovals: false }),
        ),
      );
    });

    it('has no "Đề nghị chờ tôi duyệt" in the account menu, and no number, the other items as before (H76)', async () => {
      answerCodeChanges(THREE_CODE_CHANGES);
      const { queryClient } = renderApp('/system');
      await screen.findByRole('button', { name: ACCOUNT });
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));

      expect(accountButton()).toHaveAccessibleName(ACCOUNT);
      const menu = within(await openMenu());
      expect(
        menu.queryByRole('menuitem', { name: /Đề nghị chờ tôi duyệt/ }),
      ).not.toBeInTheDocument();
      expect(menu.getByRole('menuitem', { name: 'Hồ sơ của tôi' })).toBeInTheDocument();
      expect(menu.getByRole('menuitem', { name: 'Đăng xuất' })).toBeInTheDocument();
    });

    it('sees the list empty when it is opened by its address (R66)', async () => {
      renderApp();

      expect(await screen.findByText(EMPTY)).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });
  });

  describe('the filters and the pages', () => {
    const answerFour = (): void => {
      answerPayroll([makePayroll('p1', at(5)), makePayroll('p2', at(7))]);
      answerCodeChanges([
        makeCodeChange('c1', at(6)),
        {
          ...makeCodeChange('c2', at(8)),
          company: { id: mindraFixture.id, code: 'MDR', name: 'Mindra', isActive: true },
        },
      ]);
    };
    /** 51 requests of the two kinds, all but the last at Mindra. */
    const answerFiftyOne = (): void => {
      answerPayroll(
        Array.from({ length: 50 }, (_, index) => makePayroll(`p${index}`, at(5, index))),
      );
      answerCodeChanges([makeCodeChange('newest', at(6))]);
    };

    it('filters by kind, and keeps the count (H06)', async () => {
      answerFour();
      renderApp();

      await choose('Loại', CODE_KIND);
      expect(await readKinds()).toEqual([CODE_KIND, CODE_KIND]);
      expect(screen.getByText('4 đề nghị')).toBeInTheDocument();
      expect(await accountButtonOf(4)).toBeInTheDocument();
      await choose('Loại', PAYROLL_KIND);
      expect(await readKinds()).toEqual([PAYROLL_KIND, PAYROLL_KIND]);
      await choose('Loại', 'Tất cả');
      expect(await readRows()).toHaveLength(4);
    });

    it('filters by company, each one offered once, over the two kinds (H07)', async () => {
      answerFour();
      renderApp();

      await userEvent.click(await screen.findByRole('combobox', { name: 'Pháp nhân' }));
      expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
        'Tất cả',
        'Mindra',
        'Hoàn Long',
      ]);
      await userEvent.click(screen.getByRole('option', { name: 'Mindra' }));

      const rows = await readRows();
      expect(rows.map(([kind, company]) => [kind, company])).toEqual([
        [PAYROLL_KIND, 'Mindra'],
        [PAYROLL_KIND, 'Mindra'],
        [CODE_KIND, 'Mindra'],
      ]);
    });

    it('has no second page for 50 requests (E06)', async () => {
      answerPayroll(
        Array.from({ length: 49 }, (_, index) => makePayroll(`p${index}`, at(5, index))),
      );
      answerCodeChanges([makeCodeChange('newest', at(6))]);
      renderApp();

      expect(await readRows()).toHaveLength(50);
      expect(screen.queryByRole('button', { name: 'Trang sau' })).not.toBeInTheDocument();
    });

    it('puts the 51st request on page 2 and counts them all (E07)', async () => {
      answerFiftyOne();
      renderApp();

      expect(await readRows()).toHaveLength(50);
      expect(screen.getByText('51 đề nghị')).toBeInTheDocument();
      expect(await accountButtonOf(51)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Trang sau' }));

      await waitFor(async () => expect(await readKinds()).toEqual([CODE_KIND]));
    });

    it('goes back to page 1 when a filter changes (E09)', async () => {
      answerFiftyOne();
      renderApp(`${LIST}?page=2`);
      expect(await readKinds()).toEqual([CODE_KIND]);

      await choose('Pháp nhân', 'Mindra');

      const rows = await readRows();
      expect(rows).toHaveLength(50);
      expect(rows[0]?.at(-1)).toMatch(/^NV-p0 /);
      await choose('Pháp nhân', 'Tất cả');
      expect(await readRows()).toHaveLength(50);
    });

    it('marks and filters the payroll requests without a bank document (TASK-1489, H134)', async () => {
      answerPayroll([
        { ...makePayroll('p1', at(4)), isMissingFile: true },
        makePayroll('p2', at(8)),
      ]);
      answerCodeChanges(THREE_CODE_CHANGES);
      const { router } = renderApp(`${LIST}?page=2`);

      expect((await readRows()).map((cells) => cells.at(-1))[0]).toBe(
        'NV-p1 Đặng Thu TrangThiếu tệp',
      );
      const box = screen.getByRole('checkbox', { name: 'Thiếu tệp' });
      await userEvent.click(box);
      await waitFor(async () => expect(await readRows()).toHaveLength(1));
      expect((await readRows())[0]?.at(-1)).toMatch(/^NV-p1 /);
      expect(screen.getByText('5 đề nghị')).toBeInTheDocument();
      expect(router.state.location.pathname).toBe(LIST);

      await choose('Loại', CODE_KIND);
      expect(await screen.findByText(NO_MATCH)).toBeInTheDocument();
      await choose('Loại', 'Tất cả');
      await userEvent.click(box);
      await waitFor(async () => expect(await readRows()).toHaveLength(5));
    });

    it('says no row matches a filter, and keeps the count (E08)', async () => {
      answerCodeChanges(THREE_CODE_CHANGES);
      renderApp();
      await choose('Loại', PAYROLL_KIND);

      expect(await screen.findByText(NO_MATCH)).toBeInTheDocument();
      expect(screen.queryByText(EMPTY)).not.toBeInTheDocument();
      expect(screen.getByText('3 đề nghị')).toBeInTheDocument();
      expect(await accountButtonOf(3)).toBeInTheDocument();
    });

    it('says no row matches when the last request was approved under a filter (E16)', async () => {
      answerPayroll([pendingApprovalFixture]);
      server.use(
        http.post(
          '*/api/backend/payroll-requests/:id/approve/checks',
          () => new HttpResponse(null, { status: 204 }),
        ),
        http.post('*/api/backend/payroll-requests/:id/approve', () => {
          answerPayroll([]);
          return new HttpResponse(null, { status: 204 });
        }),
      );
      renderApp(`${LIST}?kind=payroll-account`);

      await userEvent.click(await screen.findByRole('button', { name: 'NV012 Đặng Thu Trang' }));
      await userEvent.click(await screen.findByRole('button', { name: 'Xác nhận' }));
      await userEvent.type(await screen.findByLabelText('Mật khẩu hiện tại'), 'Passw0rd!');
      await userEvent.click(
        within(screen.getByRole('dialog', { name: 'Xác nhận bằng mật khẩu' })).getByRole('button', {
          name: 'Xác nhận',
        }),
      );

      expect(await screen.findByText(NO_MATCH)).toBeInTheDocument();
      expect(screen.queryByText(EMPTY)).not.toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: 'Loại' })).toHaveTextContent(PAYROLL_KIND);
      await expectNoNumber();
      await userEvent.keyboard('{Escape}');
      await choose('Loại', 'Tất cả');
      expect(await screen.findByText(EMPTY)).toBeInTheDocument();
    });

    it('reads a strange kind or company of the address as "Tất cả" (E14)', async () => {
      answerCodeChanges(THREE_CODE_CHANGES);
      renderApp(`${LIST}?kind=la&companyId=khong-co`);

      expect(await readRows()).toHaveLength(3);
      expect(screen.getByRole('combobox', { name: 'Loại' })).toHaveTextContent('Tất cả');
      expect(screen.getByRole('combobox', { name: 'Pháp nhân' })).toHaveTextContent('Tất cả');
    });
  });

  describe('requests of a company that stopped (TASK-1334, issue #119)', () => {
    const INACTIVE = 'Đang ngừng hoạt động';
    const NOTICE = 'Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại';
    const COMPANY_INACTIVE = { code: EApiErrorCode.CompanyInactive, message: '' };

    const readCompanies = async (): Promise<(string | null | undefined)[]> =>
      (await readRows()).map((cells) => cells[1]);

    const goToList = async (): Promise<void> => {
      await userEvent.click(within(await openMenu()).getByText(/^Đề nghị chờ tôi duyệt/));
    };

    /** BA's example: one code change of Mindra, sent first, and two of Hoàn Long. */
    const codeChangeOf = (company: IPartnerCodeChange['company']): IPartnerCodeChange => ({
      ...partnerCodeChangeAtChiefAccountantFixture,
      submittedAt: at(4),
      company,
      viewer: {
        ...partnerCodeChangeAtChiefAccountantFixture.viewer,
        decidableRole: company.isActive
          ? partnerCodeChangeAtChiefAccountantFixture.viewer.decidableRole
          : null,
      },
    });
    const TWO_OF_HOAN_LONG = [makeCodeChange('c2', at(6)), makeCodeChange('c3', at(7))];
    /** The backend, whose request of Mindra stands as `company` does. */
    const answerExample = (company: IPartnerCodeChange['company']): void => {
      const change = codeChangeOf(company);
      server.use(http.get('*/partner-code-changes/:id', () => HttpResponse.json(change)));
      // After `:id`, which would answer this path too.
      answerCodeChanges([change, ...TWO_OF_HOAN_LONG]);
    };

    /** Two kinds at two companies, Mindra stopped (E17). */
    const answerFour = (): void => {
      answerPayroll([
        { ...makePayroll('p-mdr', at(4)), company: STOPPED_MINDRA },
        { ...makePayroll('p-hl', at(6)), company: HOAN_LONG },
      ]);
      answerCodeChanges([
        { ...makeCodeChange('c-mdr', at(5)), company: STOPPED_MINDRA },
        { ...makeCodeChange('c-hl', at(7)), company: HOAN_LONG },
      ]);
    };

    it('are listed oldest first with a label at the company, and none for the others (H11)', async () => {
      answerExample(STOPPED_MINDRA);
      renderApp();

      expect(await readCompanies()).toEqual([`Mindra${INACTIVE}`, 'Hoàn Long', 'Hoàn Long']);
      expect(screen.getByText('3 đề nghị')).toBeInTheDocument();
    });

    it('are counted on the button, the menu item and the tile, which opens the list (H12)', async () => {
      answerExample(STOPPED_MINDRA);
      renderApp('/');

      expect(await accountButtonOf(3)).toBeInTheDocument();
      expect(
        within(await openMenu()).getByRole('menuitem', { name: 'Đề nghị chờ tôi duyệt (3)' }),
      ).toBeInTheDocument();
      await userEvent.keyboard('{Escape}');
      await userEvent.click(await screen.findByRole('link', { name: 'Đề nghị chờ tôi duyệt (3)' }));
      expect(await readCompanies()).toEqual([`Mindra${INACTIVE}`, 'Hoàn Long', 'Hoàn Long']);
    });

    it('open to be looked at only, whatever company is worked at (H13)', async () => {
      answerExample(STOPPED_MINDRA);
      renderApp();

      await userEvent.click(await screen.findByRole('link', { name: /^DT00127 → DT00210/ }));

      expect(await screen.findByText(NOTICE)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Duyệt' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Từ chối' })).not.toBeInTheDocument();
      expect(screen.getByRole('region', { name: 'Các bước duyệt' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /HL · Hoàn Long$/ })).toBeInTheDocument();
    });

    it('have the label for payroll requests too, counted as the others (H14)', async () => {
      answerPayroll([
        { ...makePayroll('p1', at(4)), company: STOPPED_MINDRA },
        { ...makePayroll('p2', at(5)), company: HOAN_LONG },
      ]);
      renderApp('/');

      expect(await accountButtonOf(2)).toBeInTheDocument();
      expect(
        within(await openMenu()).getByRole('menuitem', { name: 'Đề nghị chờ tôi duyệt (2)' }),
      ).toBeInTheDocument();
      await userEvent.keyboard('{Escape}');
      await userEvent.click(await screen.findByRole('link', { name: 'Đề nghị chờ tôi duyệt (2)' }));
      expect(await readCompanies()).toEqual([`Mindra${INACTIVE}`, 'Hoàn Long']);
    });

    it('open the dialog of a payroll request as before: deciding says why not, no password asked (H15, D3c)', async () => {
      answerPayroll([
        { ...pendingApprovalFixture, company: STOPPED_MINDRA },
        { ...makePayroll('p2', at(12)), company: HOAN_LONG },
      ]);
      const refuse = () => HttpResponse.json(COMPANY_INACTIVE, { status: 409 });
      server.use(
        http.post('*/api/backend/payroll-requests/:id/approve/checks', refuse),
        http.post('*/api/backend/payroll-requests/:id/reject', refuse),
      );
      renderApp();
      await userEvent.click(await screen.findByRole('button', { name: 'NV012 Đặng Thu Trang' }));
      const dialog = within(await screen.findByRole('dialog'));

      await userEvent.click(await dialog.findByRole('button', { name: 'Xác nhận' }));
      expect(await dialog.findByText(NOTICE)).toBeInTheDocument();
      expect(screen.queryByLabelText('Mật khẩu hiện tại')).not.toBeInTheDocument();
      await userEvent.type(dialog.getByLabelText('Lý do'), 'Sai tên');
      await userEvent.click(dialog.getByRole('button', { name: 'Từ chối' }));
      expect(await dialog.findByText(NOTICE)).toBeInTheDocument();
      await userEvent.click(dialog.getByRole('button', { name: 'Không' }));

      expect(await readCompanies()).toEqual([`Mindra${INACTIVE}`, 'Hoàn Long']);
      expect(await accountButtonOf(2)).toBeInTheDocument();
    });

    it('lose the label and are decided as usual once the company is active again (H16)', async () => {
      answerExample(STOPPED_MINDRA);
      renderApp();
      await userEvent.click(await screen.findByRole('link', { name: /^DT00127 → DT00210/ }));
      expect(await screen.findByText(NOTICE)).toBeInTheDocument();

      answerExample(MINDRA);
      server.use(
        http.post('*/partner-code-changes/:id/approve', () => {
          answerCodeChanges(TWO_OF_HOAN_LONG);
          return HttpResponse.json({
            ...codeChangeOf(MINDRA),
            status: EPartnerCodeChangeStatus.Approved,
            viewer: { canWithdraw: false, decidableRole: null },
          });
        }),
      );
      await goToList();
      await waitFor(async () =>
        expect(await readCompanies()).toEqual(['Mindra', 'Hoàn Long', 'Hoàn Long']),
      );
      expect(await accountButtonOf(3)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('link', { name: /^DT00127 → DT00210/ }));
      await userEvent.click(await screen.findByRole('button', { name: 'Duyệt' }));

      expect(await accountButtonOf(2)).toBeInTheDocument();
      expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();
    });

    it('let a payroll request be confirmed once the company is active again (H17)', async () => {
      const ofHoanLong = { ...makePayroll('p2', at(12)), company: HOAN_LONG };
      answerPayroll([{ ...pendingApprovalFixture, company: STOPPED_MINDRA }, ofHoanLong]);
      const noContent = () => new HttpResponse(null, { status: 204 });
      server.use(
        http.post('*/api/backend/payroll-requests/:id/approve/checks', noContent),
        http.post('*/api/backend/payroll-requests/:id/approve', () => {
          answerPayroll([ofHoanLong]);
          return noContent();
        }),
      );
      renderApp('/');
      expect(await accountButtonOf(2)).toBeInTheDocument();

      answerPayroll([{ ...pendingApprovalFixture, company: MINDRA }, ofHoanLong]);
      await goToList();
      await waitFor(async () => expect(await readCompanies()).toEqual(['Mindra', 'Hoàn Long']));
      await userEvent.click(screen.getByRole('button', { name: 'NV012 Đặng Thu Trang' }));
      await userEvent.click(await screen.findByRole('button', { name: 'Xác nhận' }));
      await userEvent.type(await screen.findByLabelText('Mật khẩu hiện tại'), 'Passw0rd!');
      await userEvent.click(
        within(screen.getByRole('dialog', { name: 'Xác nhận bằng mật khẩu' })).getByRole('button', {
          name: 'Xác nhận',
        }),
      );

      expect(await accountButtonOf(1)).toBeInTheDocument();
      expect(await readCompanies()).toEqual(['Hoàn Long']);
    });

    it('are labelled in both kinds, and in no row of another company (E17)', async () => {
      answerFour();
      renderApp();

      expect((await readRows()).map(([kind, company]) => [kind, company])).toEqual([
        [PAYROLL_KIND, `Mindra${INACTIVE}`],
        [CODE_KIND, `Mindra${INACTIVE}`],
        [PAYROLL_KIND, 'Hoàn Long'],
        [CODE_KIND, 'Hoàn Long'],
      ]);
      expect(await accountButtonOf(4)).toBeInTheDocument();
    });

    it('are found by the company filter, whose choices have no label (E18)', async () => {
      answerFour();
      renderApp();

      await userEvent.click(await screen.findByRole('combobox', { name: 'Pháp nhân' }));
      expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
        'Tất cả',
        'Mindra',
        'Hoàn Long',
      ]);
      await userEvent.click(screen.getByRole('option', { name: 'Mindra' }));
      expect(await readCompanies()).toEqual([`Mindra${INACTIVE}`, `Mindra${INACTIVE}`]);
      await choose('Pháp nhân', 'Hoàn Long');
      expect(await readCompanies()).toEqual(['Hoàn Long', 'Hoàn Long']);
      expect(screen.getByText('4 đề nghị')).toBeInTheDocument();
    });

    it('keep the label under the kind filter (E19)', async () => {
      answerFour();
      renderApp();

      await choose('Loại', CODE_KIND);
      expect(await readCompanies()).toEqual([`Mindra${INACTIVE}`, 'Hoàn Long']);
      await choose('Loại', PAYROLL_KIND);
      expect(await readCompanies()).toEqual([`Mindra${INACTIVE}`, 'Hoàn Long']);
      expect(await accountButtonOf(4)).toBeInTheDocument();
    });

    it('are not nothing: the only request waiting is shown and counted (E20)', async () => {
      answerCodeChanges([codeChangeOf(STOPPED_MINDRA)]);
      renderApp('/');

      await userEvent.click(await screen.findByRole('link', { name: 'Đề nghị chờ tôi duyệt (1)' }));
      expect(await readCompanies()).toEqual([`Mindra${INACTIVE}`]);
      expect(screen.queryByText(EMPTY)).not.toBeInTheDocument();
      expect(await accountButtonOf(1)).toBeInTheDocument();
    });

    it('show as they stand when the company stopped while the list was open (E24)', async () => {
      answerExample(MINDRA);
      renderApp();
      const link = await screen.findByRole('link', { name: /^DT00127 → DT00210/ });
      expect(await readCompanies()).toEqual(['Mindra', 'Hoàn Long', 'Hoàn Long']);

      answerExample(STOPPED_MINDRA);
      await userEvent.click(link);
      expect(await screen.findByText(NOTICE)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Duyệt' })).not.toBeInTheDocument();
      await goToList();

      await waitFor(async () =>
        expect(await readCompanies()).toEqual([`Mindra${INACTIVE}`, 'Hoàn Long', 'Hoàn Long']),
      );
      expect(await accountButtonOf(3)).toBeInTheDocument();
    });

    it('have the label on page 2 (E29)', async () => {
      answerPayroll(
        Array.from({ length: 50 }, (_, index) => ({
          ...makePayroll(`p${index}`, at(5, index)),
          company: HOAN_LONG,
        })),
      );
      answerCodeChanges([{ ...makeCodeChange('newest', at(6)), company: STOPPED_MINDRA }]);
      renderApp(`${LIST}?page=2`);

      expect(await readCompanies()).toEqual([`Mindra${INACTIVE}`]);
      expect(await accountButtonOf(51)).toBeInTheDocument();
    });

    it('never show without it: an answer that leaves it out is a failed read (R15)', async () => {
      const { isActive: _missing, ...company } = MINDRA;
      server.use(
        http.get(PAYROLL_API, () => HttpResponse.json([{ ...makePayroll('p1', at(4)), company }])),
      );
      answerCodeChanges(THREE_CODE_CHANGES.slice(0, 2));
      renderApp();

      expect(await readKinds()).toEqual([CODE_KIND, CODE_KIND]);
      expect(screen.getByText(PAYROLL_FAILED)).toBeInTheDocument();
      await waitFor(() => expect(screen.getByRole('button', { name: 'Thử lại' })).toBeEnabled());
      await expectNoNumber();
    });
  });

  describe('a read that is slow or fails', () => {
    it('waits for both reads before it says anything (E10)', async () => {
      let answer = (): void => {};
      const held = new Promise<void>((resolve) => {
        answer = resolve;
      });
      server.use(
        http.get(CODE_CHANGE_API, async () => {
          await held;
          return HttpResponse.json(THREE_CODE_CHANGES);
        }),
      );
      const { queryClient } = renderApp();
      await screen.findByRole('button', { name: ACCOUNT });
      await waitFor(() => expect(queryClient.isFetching()).toBe(1));

      expect(screen.queryByText(EMPTY)).not.toBeInTheDocument();
      expect(document.querySelector('main [aria-busy="true"]')).toBeInTheDocument();
      await expectNoNumber();

      act(answer);
      expect(await readRows()).toHaveLength(3);
      expect(await accountButtonOf(3)).toBeInTheDocument();
    });

    it('shows the payroll requests and says the code changes failed (R01)', async () => {
      answerPayroll(TWO_PAYROLL);
      failWith(CODE_CHANGE_API, 500);
      renderApp();

      expect(await readKinds()).toEqual([PAYROLL_KIND, PAYROLL_KIND]);
      expect(screen.getByText(CODE_CHANGES_FAILED)).toBeInTheDocument();
      // The account button read the same list before the page opened, so the page reads it again.
      await waitFor(() => expect(screen.getByRole('button', { name: 'Thử lại' })).toBeEnabled());
      await expectNoNumber();
    });

    it('does not say nothing waits when only one read came back, empty (R02)', async () => {
      failWith(CODE_CHANGE_API, 500);
      renderApp();

      expect(await screen.findByText(CODE_CHANGES_FAILED)).toBeInTheDocument();
      // The account button read the same list before the page opened, so the page reads it again.
      await waitFor(() => expect(screen.getByRole('button', { name: 'Thử lại' })).toBeEnabled());
      expect(screen.queryByText(EMPTY)).not.toBeInTheDocument();
      await expectNoNumber();
    });

    it('shows the code changes and says the payroll requests failed (R03)', async () => {
      failWith(PAYROLL_API, 500);
      answerCodeChanges(THREE_CODE_CHANGES);
      renderApp();

      expect(await readRows()).toHaveLength(3);
      expect(screen.getByText(PAYROLL_FAILED)).toBeInTheDocument();
      await expectNoNumber();
    });

    it('leaves the page to the error screen when both fail (R04)', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      failWith(PAYROLL_API, 500);
      failWith(CODE_CHANGE_API, 500);
      renderApp();

      expect(await screen.findByText('Đã có lỗi xảy ra')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
      expect(screen.queryByText(EMPTY)).not.toBeInTheDocument();
      await expectNoNumber();
      vi.restoreAllMocks();
    });

    it('says the read took too long in the words of the app (R05)', async () => {
      answerPayroll(TWO_PAYROLL);
      failWith(CODE_CHANGE_API, 504);
      renderApp();

      expect(await readRows()).toHaveLength(2);
      expect(screen.getByText(CODE_CHANGES_FAILED)).toBeInTheDocument();
      expect(await screen.findByText(/^Máy chủ phản hồi quá lâu/)).toBeInTheDocument();
      await expectNoNumber();
    });

    it('takes an answer of the wrong shape for a failed read (R06)', async () => {
      answerPayroll(TWO_PAYROLL);
      const [{ submittedAt: _missing, ...broken } = makeCodeChange('c1', at(5))] =
        THREE_CODE_CHANGES;
      server.use(http.get(CODE_CHANGE_API, () => HttpResponse.json([broken])));
      renderApp();

      expect(await readKinds()).toEqual([PAYROLL_KIND, PAYROLL_KIND]);
      expect(screen.getByText(CODE_CHANGES_FAILED)).toBeInTheDocument();
      await expectNoNumber();
    });

    it('reads the failed kind again on "Thử lại" (R07)', async () => {
      answerPayroll(TWO_PAYROLL);
      failWith(CODE_CHANGE_API, 500);
      renderApp();
      const retry = await screen.findByRole('button', { name: 'Thử lại' });

      server.use(
        http.get(CODE_CHANGE_API, async () => {
          await delay(50);
          return HttpResponse.json(THREE_CODE_CHANGES);
        }),
      );
      await userEvent.click(retry);

      // The rows already read stay while the others are asked for again.
      expect(await readRows()).toHaveLength(2);
      expect(await accountButtonOf(5)).toBeInTheDocument();
      expect(await readRows()).toHaveLength(5);
      expect(screen.getByText('5 đề nghị')).toBeInTheDocument();
      expect(screen.queryByText(CODE_CHANGES_FAILED)).not.toBeInTheDocument();
      expect(
        within(await openMenu()).getByRole('menuitem', { name: 'Đề nghị chờ tôi duyệt (5)' }),
      ).toBeInTheDocument();
    });

    it('keeps an open approval dialog while the failed kind is read again (R11)', async () => {
      answerPayroll([pendingApprovalFixture]);
      failWith(CODE_CHANGE_API, 500);
      const { queryClient } = renderApp();
      await userEvent.click(await screen.findByRole('button', { name: 'NV012 Đặng Thu Trang' }));
      await userEvent.type(await screen.findByLabelText('Lý do'), 'Sai tên chủ tài khoản');

      // As when the window comes back: a read that failed holds no data, so it is asked again.
      server.use(
        http.get(CODE_CHANGE_API, async () => {
          await delay(50);
          return HttpResponse.json(THREE_CODE_CHANGES);
        }),
      );
      await act(async () => queryClient.refetchQueries({ queryKey: ['partner-code-changes'] }));

      expect(await accountButtonOf(4)).toBeInTheDocument();
      expect(screen.getByLabelText('Lý do')).toHaveValue('Sai tên chủ tài khoản');
    });
  });

  describe('the tile of the home page (UC 4.1 bước 6)', () => {
    const TILE = /^Đề nghị chờ tôi duyệt/;
    const findTile = async (): Promise<HTMLElement> =>
      within(await screen.findByRole('main')).findByRole('listitem');

    /** The home page once it has read the roles, and every request of the frame. */
    const waitForHome = async (queryClient: QueryClient): Promise<HTMLElement> => {
      await screen.findByRole('heading', { level: 1, name: 'Finny' });
      await waitFor(() =>
        expect(queryClient.getQueryState(['profile', 'me'])?.status).toBe('success'),
      );
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      return screen.getByRole('main');
    };

    it('counts the code changes waiting for the CEO and opens the list (H09)', async () => {
      answerCodeChanges(THREE_CODE_CHANGES);
      const { router } = renderApp('/');

      const link = await screen.findByRole('link', { name: 'Đề nghị chờ tôi duyệt (3)' });
      expect(await findTile()).toHaveTextContent(
        /^Đề nghị chờ tôi duyệt \(3\)3 đề nghịĐổi tài khoản nhận lương, đổi mã đối tác$/,
      );
      await userEvent.click(link);
      expect(router.state.location.pathname).toBe(LIST);
      expect(await readRows()).toHaveLength(3);
    });

    it('is not there when nothing waits (H10)', async () => {
      const { queryClient } = renderApp('/');

      const page = await waitForHome(queryClient);
      expect(within(page).queryByRole('link', { name: TILE })).not.toBeInTheDocument();
    });

    it('counts both kinds, as the account button does (E13)', async () => {
      answerPayroll([makePayroll('p1', at(4))]);
      answerCodeChanges([makeCodeChange('c1', at(5)), makeCodeChange('c2', at(6))]);
      renderApp('/');

      // Without a number until the second kind is here.
      expect(await accountButtonOf(3)).toBeInTheDocument();
      expect(await findTile()).toHaveTextContent(/^Đề nghị chờ tôi duyệt \(3\)3 đề nghị/);
    });

    it('says no number when a kind is not read, and leads to the list that says why (R08)', async () => {
      failWith(PAYROLL_API, 500);
      answerCodeChanges([makeCodeChange('c1', at(5)), makeCodeChange('c2', at(6))]);
      const { queryClient } = renderApp('/');

      const page = await waitForHome(queryClient);
      expect(await findTile()).toHaveTextContent(
        /^Đề nghị chờ tôi duyệtĐổi tài khoản nhận lương, đổi mã đối tác$/,
      );
      await userEvent.click(within(page).getByRole('link', { name: TILE }));
      expect(await screen.findByText(PAYROLL_FAILED)).toBeInTheDocument();
    });

    it('is not there, with no error, when the kind that is read has nothing (R09)', async () => {
      failWith(CODE_CHANGE_API, 500);
      const { queryClient } = renderApp('/');

      const page = await waitForHome(queryClient);
      expect(within(page).queryByRole('link', { name: TILE })).not.toBeInTheDocument();
      expect(within(page).queryByRole('alert')).not.toBeInTheDocument();
      const menu = await openMenu();
      await userEvent.click(within(menu).getByRole('menuitem', { name: TILE }));
      expect(await screen.findByText(CODE_CHANGES_FAILED)).toBeInTheDocument();
      expect(screen.queryByText(EMPTY)).not.toBeInTheDocument();
    });
  });
});

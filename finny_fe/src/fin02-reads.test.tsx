import { EApiErrorCode, EPermissionAction } from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  answerReads,
  bankFixture,
  chooseInRow,
  FAILED_REQUEST_ID,
  failFin02,
  failReads,
  FIN01_CELLS,
  FIN01_FORMS,
  FIN01_HISTORIES,
  FIN01_OPENERS,
  FIN01_SCREENS,
  FIN02_EXPENSE_ITEM,
  FIN02_FORMS,
  FIN02_PROJECT,
  FIN02_SCREENS,
  FIN03_CELLS,
  FIN03_SCREENS,
  HISTORY_ROW,
  hoanLongFixture,
  makeAccount,
  makeCurrency,
  mindraFixture,
  OWN_REVIEW_SESSION,
  press,
  renderFin02App,
  rereadScreen,
  serveFin02,
  server,
  sessionUserFixture,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from './router';

import type { IWorkingCompany, TPermissionCode } from '@finny/shared';

import type { IAppHistory, IAppScreen, TFin02Read } from '@/test-utils';

const { View, Create, Update, Delete, ChangePolicy } = EPermissionAction;
const FAILED = 'Đã có lỗi xảy ra';
const LOST = 'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại';
const REQUEST_LINE = `Mã yêu cầu: ${FAILED_REQUEST_ID}`;

const SCREENS: Omit<IAppScreen, 'files'>[] = [...FIN02_SCREENS, ...FIN03_SCREENS, ...FIN01_SCREENS];

const openPage = (route: string, permissions?: TPermissionCode[]) => {
  const app = renderFin02App({
    routes,
    route,
    actions: [View, Create, Update, Delete, ChangePolicy],
    permissions,
    isApprovalParticipant: true,
  });
  const reload = async (): Promise<void> => rereadScreen(app.queryClient);
  return { ...app, reload };
};

const openForm = async (name: string) => {
  const row = FIN02_FORMS.find((form) => form.name === name);
  if (!row) throw new Error(`No form ${name}`);
  serveFin02();
  const app = openPage(row.route);
  await row.open();
  const form = await screen.findByRole('dialog');
  await row.change(form);
  return { ...app, form };
};

/** What the boxes of a form hold. */
const readFields = (form: HTMLElement): string[] =>
  [...form.querySelectorAll('input')].map((field) => `${field.id}=${field.value}`);

/** The one notice above the page. The screen of a failed load has the sentence as its heading. */
const findNotice = async (text: string): Promise<HTMLElement> => {
  const notice = (await screen.findByText(text)).closest('[role="alert"]');
  if (!(notice instanceof HTMLElement)) throw new Error('The sentence is in no alert');
  expect(screen.queryByRole('heading', { name: text })).not.toBeInTheDocument();
  return notice;
};

beforeEach(() => {
  stubModalDialogs();
  stubViewportWidth(1440);
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

describe('every screen when a read fails (mục 2.3 dòng 7; FIN-01 mục 6 dòng 17, 19 c)', () => {
  it.each(SCREENS)(
    'US-01 H44, H43 $name: a failed reload keeps the page and is told above it',
    async ({ route, permissions, serve = serveFin02, reads, shows }) => {
      serve();
      const { reload } = openPage(route, permissions);
      const main = within(await screen.findByRole('main'));
      expect((await main.findAllByText(shows))[0]).toBeInTheDocument();

      failReads(reads);
      await reload();

      const notice = await findNotice(FAILED);
      expect(notice).toHaveTextContent(REQUEST_LINE);
      expect(main.getAllByText(shows)[0]).toBeInTheDocument();

      serve();
      await userEvent.click(within(notice).getByRole('button', { name: 'Thử lại' }));
      await waitFor(() => expect(screen.queryByText(FAILED)).not.toBeInTheDocument());
      expect(main.getAllByText(shows)[0]).toBeInTheDocument();
    },
  );

  it.each(SCREENS.flatMap((screenRow) => [403, 404].map((status) => ({ ...screenRow, status }))))(
    'US-01 R44, US-07 R50 $name: a reload refused with $status',
    async ({
      route,
      permissions,
      serve = serveFin02,
      reads,
      shows,
      isKeptWhenRefused = false,
      status,
    }) => {
      serve();
      const { reload } = openPage(route, permissions);
      const main = within(await screen.findByRole('main'));
      await main.findAllByText(shows);

      failReads(reads, status);
      await reload();

      expect(main.queryAllByText(shows).length > 0).toBe(isKeptWhenRefused);
    },
  );

  it.each(SCREENS.filter(({ ownFailure }) => !ownFailure))(
    'US-01 R42 $name: a failed first read takes the place of the page',
    async ({ route, permissions, serve = serveFin02, reads }) => {
      serve();
      failReads(reads);
      openPage(route, permissions);

      const title = await screen.findByRole('heading', { name: FAILED });
      const failure = within(title.parentElement as HTMLElement);
      expect(failure.getByText(REQUEST_LINE)).toBeInTheDocument();
      expect(failure.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
      expect(screen.getAllByText(FAILED)).toHaveLength(1);
    },
  );
});

describe('the notice of a failed reload', () => {
  const openPeriods = async () => {
    serveFin02();
    const app = openPage('/catalogs/fiscal-years/fy-2027');
    await screen.findByText('01/01/2027');
    return app;
  };

  it('US-02 E27 tells of two at once, and one press reads both again', async () => {
    const { reload } = await openPeriods();
    failFin02(['/fiscal-years/:id', '/fiscal-years/:id/periods']);
    await reload();
    const notice = await findNotice(FAILED);
    expect(screen.getAllByText(FAILED)).toHaveLength(1);

    const read: string[] = [];
    const record = ({ request }: { request: Request }): void => {
      read.push(new URL(request.url).pathname.replace('/api/backend', ''));
    };
    server.events.on('request:start', record);
    await userEvent.click(within(notice).getByRole('button', { name: 'Thử lại' }));
    await waitFor(() =>
      expect(read.toSorted()).toEqual(['/fiscal-years/fy-2027', '/fiscal-years/fy-2027/periods']),
    );
    server.events.removeListener('request:start', record);

    // US-01 R46: refused again, the page and the notice stay.
    expect(await findNotice(FAILED)).toBeInTheDocument();
    expect(screen.getByText('01/01/2027')).toBeInTheDocument();
  });

  it('US-03 H120 a lost connection has its own sentence and button', async () => {
    const { reload } = await openPeriods();
    failFin02(['/fiscal-years/:id', '/fiscal-years/:id/periods'], 'offline');
    await reload();

    const notice = await findNotice(LOST);
    expect(within(notice).getByRole('button', { name: 'Tải lại' })).toBeInTheDocument();
  });

  it('US-02 E28 a lost connection beside another failure is told as a failure', async () => {
    const { reload } = await openPeriods();
    failFin02(['/fiscal-years/:id'], 'offline');
    failFin02(['/fiscal-years/:id/periods']);
    await reload();

    expect(await findNotice(FAILED)).toBeInTheDocument();
    expect(screen.queryByText(LOST)).not.toBeInTheDocument();
  });

  it('goes with the screen it is about', async () => {
    const { reload, router } = await openPeriods();
    failFin02(['/fiscal-years/:id']);
    await reload();
    await findNotice(FAILED);

    await act(async () => router.navigate('/catalogs'));

    await waitFor(() => expect(screen.queryByText(FAILED)).not.toBeInTheDocument());
  });
});

describe('what the server refuses to show again', () => {
  it.each([
    ['dự án', `/catalogs/projects/${FIN02_PROJECT.id}`, '/projects/:id', FIN02_PROJECT.code],
    [
      'hạng mục chi phí',
      `/catalogs/expense-items/${FIN02_EXPENSE_ITEM.id}`,
      '/expense-items/:id',
      FIN02_EXPENSE_ITEM.code,
    ],
  ] satisfies [string, string, TFin02Read, string][])(
    'US-07 R50 a deleted %s is not found any more',
    async (_what, route, read, code) => {
      serveFin02();
      const { reload } = openPage(route);
      await screen.findAllByText(code);

      failFin02([read], 404);
      await reload();

      expect(await screen.findByText('Không tìm thấy trang')).toBeInTheDocument();
      expect(screen.queryByText(FAILED)).not.toBeInTheDocument();
    },
  );

  it('US-01 R44 a right taken away takes the page and its dialog away', async () => {
    const { form, reload } = await openForm('Sửa tài khoản');

    failFin02(['/accounts'], 403);
    await reload();

    await waitFor(() => expect(form).not.toBeInTheDocument());
    expect(screen.queryByText('Chi phí bán hàng')).not.toBeInTheDocument();
    expect(screen.queryByText(FAILED)).not.toBeInTheDocument();
  });
});

describe('a cell of FIN-02 taken away while a form is filled in (US-01 E45)', () => {
  it('leads to the home page, and asks nothing about the form', async () => {
    const { reload, router } = await openForm('Sửa tài khoản');
    server.use(
      http.get('*/api/backend/auth/me', () =>
        HttpResponse.json({ ...sessionUserFixture, permissions: [] }),
      ),
      http.get('*/api/backend/accounts', () =>
        HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
      ),
    );

    await reload();

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(screen.queryByText('Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?')).not.toBeInTheDocument();
    expect(screen.queryByText(FAILED)).not.toBeInTheDocument();
  });
});

describe('a form open while another tab moves the session to a company of no right (UC 4.3, 3b)', () => {
  it.each([
    ['Sửa tài khoản', '/accounts'],
    ['Thêm nguồn tiền', '/cash-sources/options'],
    ['Thêm dự án', '/projects/form-options'],
  ] satisfies [string, TFin02Read][])(
    'US-01 R96 %s stays, as typed, once refused',
    async (name, path) => {
      const { form, router, queryClient } = await openForm(name);
      const typed = readFields(form);
      const askedWhereItIs = vi.fn();
      server.use(
        http.get('*/api/backend/auth/me', () => {
          askedWhereItIs();
          return HttpResponse.json({
            ...sessionUserFixture,
            activeCompany: mindraFixture,
            permissions: [],
          });
        }),
        ...[router.state.location.pathname.replace('/catalogs', ''), path].map((read) =>
          http.get(`*/api/backend${read}`, () =>
            HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
          ),
        ),
      );

      // The session is not among them: a tab reads it once, and hears of it from a refusal.
      await act(async () =>
        queryClient.refetchQueries({
          type: 'active',
          predicate: ({ queryKey }) => queryKey[0] !== 'auth',
        }),
      );
      await waitFor(() => expect(askedWhereItIs).toHaveBeenCalled());
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));

      expect(form).toBeInTheDocument();
      expect(readFields(form)).toEqual(typed);
      expect(router.state.location.pathname).not.toBe('/');
    },
  );
});

describe('the partner directory refused on a reload (FIN-03 TC-01 R16)', () => {
  const PARTNERS = '/catalogs/partners';
  const refuseWhileIn = (activeCompany: IWorkingCompany): void =>
    server.use(
      http.get('*/api/backend/auth/me', () =>
        HttpResponse.json({ ...sessionUserFixture, activeCompany, permissions: [] }),
      ),
      http.get('*/api/backend/partners', () =>
        HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
      ),
    );

  it('the View cell is gone: leads to the home page', async () => {
    const { router, reload } = openPage(PARTNERS, FIN03_CELLS);
    await screen.findAllByText('KH0001');
    refuseWhileIn(hoanLongFixture);

    await reload();

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(screen.queryByText('KH0001')).not.toBeInTheDocument();
  });

  it('another tab moved the session to another company: the list stays', async () => {
    const { router, queryClient } = openPage(PARTNERS, FIN03_CELLS);
    await screen.findAllByText('KH0001');
    refuseWhileIn(mindraFixture);

    await act(async () =>
      queryClient.refetchQueries({
        type: 'active',
        predicate: ({ queryKey }) => queryKey[0] !== 'auth',
      }),
    );
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));

    expect(router.state.location.pathname).toBe(PARTNERS);
    expect(screen.getAllByText('KH0001')[0]).toBeInTheDocument();
  });
});

describe('a change history read again (FIN-01 TC-06 R53, TC-07 R44, TC-08 R48, TC-09 R84)', () => {
  const openHistory = async ({ route, permissions, serve, open }: IAppHistory) => {
    serve?.();
    const app = openPage(route, permissions);
    await open();
    expect(await screen.findByRole('cell', { name: HISTORY_ROW })).toBeInTheDocument();
    return app;
  };

  it.each(FIN01_HISTORIES)(
    'of $name: 500 keeps the lines and says so under them, then reads them again',
    async (row) => {
      const { reload } = await openHistory(row);
      failReads([row.read]);
      await reload();

      const table = screen.getByRole('cell', { name: HISTORY_ROW }).closest('table');
      const failure = await screen.findByText('Đã có lỗi xảy ra. Vui lòng thử lại.');
      expect(table?.compareDocumentPosition(failure)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
      expect(screen.queryByText(FAILED)).not.toBeInTheDocument();

      row.serve?.();
      await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
      await waitFor(() => expect(failure).not.toBeInTheDocument());
      expect(screen.getByRole('cell', { name: HISTORY_ROW })).toBeInTheDocument();
    },
  );

  it.each(FIN01_HISTORIES)('of $name: a lost connection keeps the lines too', async (row) => {
    const { reload } = await openHistory(row);
    failReads([row.read], 'offline');
    await reload();

    expect(await screen.findByText(LOST)).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: HISTORY_ROW })).toBeInTheDocument();
  });

  it.each(FIN01_HISTORIES)('of $name: 403 takes the lines away', async (row) => {
    const { reload } = await openHistory(row);
    failReads([row.read], 403);
    await reload();

    await waitFor(() =>
      expect(screen.queryByRole('cell', { name: HISTORY_ROW })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('button', { name: 'Tải lại' })).toBeInTheDocument();
  });
});

describe('what is open over a screen of FIN-01 read again and failed', () => {
  it('TC-05 R20 the phone being typed stays, and is told above the page', async () => {
    const { reload } = openPage('/profile', FIN01_CELLS);
    const phone = await screen.findByLabelText('Số điện thoại');
    await userEvent.clear(phone);
    await userEvent.type(phone, '0987 111 222');

    failReads(['/me/profile']);
    await reload();

    expect(await findNotice(FAILED)).toBeInTheDocument();
    expect(phone).toBeInTheDocument();
    expect(phone).toHaveValue('0987 111 222');
  });

  it('TC-05 R20 the request for a payroll account being filled in stays', async () => {
    const { reload } = openPage('/profile', FIN01_CELLS);
    await press('Đề nghị đổi');
    const dialog = await screen.findByRole('dialog');
    const account = within(dialog).getByLabelText('Số tài khoản');
    await userEvent.type(account, '123456');

    failReads(['/me/profile']);
    await reload();

    expect(dialog).toBeInTheDocument();
    expect(account).toHaveValue('123456');
  });

  it.each([500, 403, 'offline'] as const)(
    'TC-05 R20 so does the bank picked in it, when the banks cannot be read again (%s)',
    async (status) => {
      const { reload } = openPage('/profile', FIN01_CELLS);
      await press('Đề nghị đổi');
      const dialog = await screen.findByRole('dialog');
      const bank = within(dialog).getByRole('combobox', { name: 'Ngân hàng' });
      await userEvent.click(bank);
      await userEvent.click(await screen.findByRole('option', { name: 'Vietcombank' }));

      failReads(['/banks'], status);
      await reload();

      expect(dialog).toBeInTheDocument();
      expect(bank).toHaveTextContent('Vietcombank');
      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    },
  );

  it('TC-05 R20 the banks never read are said in the request, with "Tải lại"', async () => {
    failReads(['/banks']);
    openPage('/profile', FIN01_CELLS);
    await press('Đề nghị đổi');
    const dialog = await screen.findByRole('dialog');
    const reload = await within(dialog).findByRole('button', { name: 'Tải lại' });

    answerReads({ '/banks': [bankFixture] });
    await userEvent.click(reload);

    await waitFor(() => expect(reload).not.toBeInTheDocument());
    await userEvent.click(within(dialog).getByRole('combobox', { name: 'Ngân hàng' }));
    expect(await screen.findByRole('option', { name: 'Vietcombank' })).toBeInTheDocument();
  });

  it('TC-08 R47 the question about ending the session in use stays', async () => {
    const row = FIN01_SCREENS.find(({ name }) => name === 'Phiên đăng nhập');
    row?.serve?.();
    const { reload } = openPage('/system/sessions', FIN01_CELLS);
    await screen.findAllByText(new RegExp(OWN_REVIEW_SESSION.userName));
    await chooseInRow(/Trung Anh/, 'Kết thúc phiên này');
    const question = await screen.findByRole('dialog');

    failReads(['/access-review/sessions', '/access-review/sessions/filters']);
    await reload();

    expect(await findNotice(FAILED)).toBeInTheDocument();
    expect(question).toBeInTheDocument();
  });
});

describe('a form of FIN-01 open while a reload fails', () => {
  const openFin01Form = async (name: string) => {
    const row = FIN01_FORMS.find((form) => form.name === name);
    if (!row) throw new Error(`No form ${name}`);
    row.serve?.();
    const app = openPage(row.route, row.permissions);
    await row.open();
    const form = (await screen.findByRole('button', { name: 'Lưu' })).closest('dialog');
    if (!form) throw new Error('"Lưu" is in no dialog');
    await row.change(form);
    return { ...app, form };
  };

  it.each([
    ['TC-07 R42', 'Thêm phòng ban', '/departments'],
    ['TC-07 R42', 'Sửa phòng ban', '/departments'],
    ['TC-09 R82', 'Sửa hồ sơ nhân viên', '/employees/:id'],
    ['TC-09 R82', 'Ghi nhận nghỉ việc', '/employees/:id'],
    ['TC-09 R82', 'Thêm nhân viên', '/employees'],
  ])('%s %s stays, as typed, when its page cannot be read again', async (_id, name, path) => {
    const { form, reload } = await openFin01Form(name);
    const typed = readFields(form);

    failReads([path]);
    await reload();

    expect(await findNotice(FAILED)).toBeInTheDocument();
    expect(form).toBeInTheDocument();
    expect(readFields(form)).toEqual(typed);
  });

  it('TC-09 R82 a record that is gone is not found any more', async () => {
    const { form, reload } = await openFin01Form('Sửa hồ sơ nhân viên');

    failReads(['/employees/:id'], 404);
    await reload();

    expect(await screen.findByText('Không tìm thấy trang')).toBeInTheDocument();
    expect(form).not.toBeInTheDocument();
  });

  it.each(
    FIN01_OPENERS.flatMap(({ name, reads }) =>
      ([500, 403, 'offline'] as const).map((status) => ({ name, reads, status })),
    ),
  )(
    'TC-07 R43, TC-09 R83 $name stays, as typed, when what it chooses from fails again: $status',
    async ({ name, reads, status }) => {
      const { form, reload } = await openFin01Form(name);
      const typed = readFields(form);

      failReads(reads, status);
      await reload();

      expect(form).toBeInTheDocument();
      expect(readFields(form)).toEqual(typed);
      expect(within(form).queryByRole('alert')).not.toBeInTheDocument();
    },
  );
});

describe('a dialog open while a reload fails or brings other data', () => {
  it('US-01 H42 keeps what was typed', async () => {
    const { form, reload } = await openForm('Sửa tài khoản');
    failFin02(['/accounts', '/accounts/:id']);
    await reload();

    expect(await findNotice(FAILED)).toBeInTheDocument();
    expect(form).toBeInTheDocument();
    expect(within(form).getByLabelText('Tên tài khoản')).toHaveValue('Chi phí bán hàng9');
  });

  it('US-01 E33 is saved all the same: the dialog closes and the page stays', async () => {
    const { form, reload } = await openForm('Thêm loại tiền');
    let answer = (): void => undefined;
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.post('*/api/backend/currencies', async () => {
        await answered;
        return HttpResponse.json(makeCurrency({ code: 'EUR', name: 'Euro' }), { status: 201 });
      }),
    );
    await userEvent.type(within(form).getByLabelText('Mã loại tiền'), 'EUR');
    await userEvent.click(within(form).getByRole('button', { name: 'Lưu' }));
    failFin02(['/currencies']);
    await reload();
    expect(form).toBeInTheDocument();

    answer();

    expect(await screen.findByText('Đã thêm loại tiền EUR')).toBeInTheDocument();
    expect(form).not.toBeInTheDocument();
    expect(await findNotice(FAILED)).toBeInTheDocument();
    expect(screen.getByText('VND')).toBeInTheDocument();
  });

  it('US-01 E29 does not write over what was typed', async () => {
    const { form, reload } = await openForm('Sửa tài khoản');
    server.use(
      http.get('*/api/backend/accounts', () =>
        HttpResponse.json([
          makeAccount({ id: 'a-641', code: '641', name: 'Tên từ phiên khác', parentId: null }),
        ]),
      ),
    );
    await reload();

    expect((await screen.findAllByText(/Tên từ phiên khác/))[0]).toBeInTheDocument();
    expect(within(form).getByLabelText('Tên tài khoản')).toHaveValue('Chi phí bán hàng9');
  });

  it.each([
    ['Thêm nghiệp vụ mẫu', ['/accounts', '/voucher-types', '/expense-items']],
    ['Thêm nghiệp vụ mẫu', ['/sample-entries/next-code']],
    ['Thêm nguồn tiền', ['/cash-sources/options']],
    ['Mở năm tài chính', ['/fiscal-years/defaults']],
    ['Gắn tài khoản vào chỉ tiêu', ['/accounts']],
    ['Thêm dòng nối lưu chuyển tiền', ['/cash-flow-mappings/choices', '/accounts']],
  ] satisfies [string, TFin02Read[]][])(
    'US-09 E35 %s stays open, as typed, when %s fail',
    async (name, reads) => {
      const { form, reload } = await openForm(name);
      const typed = readFields(form);

      failFin02(reads);
      await reload();

      expect(form).toBeInTheDocument();
      expect(readFields(form)).toEqual(typed);
      expect(within(form).queryByRole('alert')).not.toBeInTheDocument();
      // Told behind the dialog, where a failed list is told too.
      expect(await findNotice(FAILED)).toBeInTheDocument();
    },
  );

  it.each(
    (
      [
        ['Thêm nguồn tiền', ['/cash-sources/options']],
        ['Mở năm tài chính', ['/fiscal-years/defaults']],
        ['Sửa năm tài chính', ['/fiscal-years/defaults']],
        ['Gắn tài khoản vào chỉ tiêu', ['/accounts']],
        ['Thêm dòng nối lưu chuyển tiền', ['/cash-flow-mappings/choices']],
        ['Sửa lựa chọn chính sách', ['/accounting-policies/:id']],
        ['Sửa dòng tra MISA', ['/misa-accounts']],
      ] satisfies [string, TFin02Read[]][]
    ).flatMap(([name, reads]) => [403, 404].map((status) => ({ name, reads, status }))),
  )('US-03 E114 $name stays open, as typed, when $reads is refused with $status', async (row) => {
    const { form, reload } = await openForm(row.name);
    const typed = readFields(form);

    failFin02(row.reads, row.status);
    await reload();

    expect(form).toBeInTheDocument();
    expect(readFields(form)).toEqual(typed);
  });
});

describe('Lịch sử thay đổi of an account (US-01 E32)', () => {
  const HISTORY: TFin02Read = '/accounts/:id/history';
  const HISTORY_FAILED = `Hệ thống gặp lỗi, mã tra cứu ${FAILED_REQUEST_ID}. Hãy thử lại hoặc gửi mã này cho quản trị viên`;
  const openDetail = async () => {
    const app = openPage('/catalogs/accounts');
    await userEvent.click(await screen.findByText('Chi phí bán hàng'));
    return { ...app, detail: await screen.findByRole('region', { name: 'Chi tiết tài khoản' }) };
  };

  it('says in its own place that it could not be read, and reads again', async () => {
    serveFin02();
    failFin02([HISTORY]);
    const { detail } = await openDetail();

    expect(await within(detail).findByText(HISTORY_FAILED)).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();

    serveFin02();
    await userEvent.click(within(detail).getByRole('button', { name: 'Tải lại' }));
    await waitFor(() => expect(within(detail).queryByText(HISTORY_FAILED)).not.toBeInTheDocument());
  });

  it.each([500, 403, 404])('keeps the lines read before when read again: %d', async (status) => {
    serveFin02();
    server.use(
      http.get(`*/api/backend${HISTORY}`, () =>
        HttpResponse.json({
          items: [],
          meta: { page: 1, limit: 50, total: 0, totalPages: 0 },
        }),
      ),
    );
    const { detail, reload } = await openDetail();
    const empty = await within(detail).findByText(/^Chưa có/);

    failFin02([HISTORY], status);
    await reload();

    expect(await findNotice(FAILED)).toBeInTheDocument();
    expect(empty).toBeInTheDocument();
  });
});

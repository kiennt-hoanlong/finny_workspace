import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  hoanLongFixture,
  makeVoucherTypeDetail,
  mindraFixture,
  refuseConsoleErrors,
  renderFin02App,
  server,
  sessionUserFixture,
  settleHistory,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from './router';

const LEAVE = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';
const LOG_OUT = 'Dữ liệu chưa lưu sẽ mất. Vẫn đăng xuất?';
const SWITCH = 'Dữ liệu chưa lưu sẽ mất. Vẫn chuyển pháp nhân?';
const ENDED = 'Phiên đăng nhập đã kết thúc. Hãy đăng nhập lại';
const HOME = '/';
const CATALOGS = '/catalogs';
const LIST = '/catalogs/voucher-types';
const NEW = `${LIST}/new`;
const GBN = makeVoucherTypeDetail({ id: 'vt-gbn', code: 'GBN', name: 'Giấy báo nợ' });

const CHECK = 'GET /auth/session';
let calls: string[];
const recordCall = ({ request }: { request: Request }): void => {
  const [, path] = new URL(request.url).pathname.split('/api/backend');
  if (path) calls.push(`${request.method} ${path}`);
};
const countChecks = (): number => calls.filter((call) => call === CHECK).length;
const countWrites = (): number => calls.filter((call) => !call.startsWith('GET ')).length;

const codeBox = async () => screen.findByLabelText('Mã loại chứng từ');

/** Trang chủ › Danh mục › Thêm loại chứng từ, then the code typed unless it is empty. */
const openNewType = async (code = 'GBN') => {
  const app = renderFin02App({ routes, route: HOME });
  const go = async (to: string | number): Promise<void> =>
    act(async () => (typeof to === 'number' ? app.router.navigate(to) : app.router.navigate(to)));
  await screen.findByRole('navigation', { name: 'Menu chính' });
  await go(CATALOGS);
  await screen.findByRole('heading', { level: 1, name: 'Danh mục' });
  await go(NEW);
  if (code) await userEvent.type(await codeBox(), code);
  else await codeBox();
  await waitFor(() => expect(app.queryClient.isFetching()).toBe(0));
  calls = [];
  const path = (): string => app.router.state.location.pathname;
  return { ...app, go, path };
};

const clickMenu = async (name: string): Promise<void> => {
  const menu = screen.getByRole('navigation', { name: 'Menu chính' });
  await userEvent.click(within(menu).getByRole('link', { name }));
};

/** Answers the only dialog on screen, which must ask `question`. */
const answer = async (question: string, name: string): Promise<void> => {
  const dialog = await screen.findByRole('dialog', { name: question });
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  await userEvent.click(within(dialog).getByRole('button', { name }));
};

const expectStillTyping = async (path: string, code = 'GBN'): Promise<void> => {
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(path).toBe(NEW);
  expect(await codeBox()).toHaveValue(code);
};

/** What "Lưu" needs beside the code. */
const fillRest = async (): Promise<void> => {
  await userEvent.type(screen.getByLabelText('Tên loại chứng từ'), 'Giấy báo nợ');
  await userEvent.type(screen.getByLabelText('Tiền tố số chứng từ mặc định'), 'GBN');
  await userEvent.click(screen.getByRole('combobox', { name: 'Thời hạn lưu trữ' }));
  await userEvent.click(await screen.findByRole('option', { name: '10 năm' }));
};

/** Fills what "Lưu" needs, and answers it once `release` is called. */
const saveSlowly = async (): Promise<() => void> => {
  let release = (): void => undefined;
  const answered = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.post('*/api/backend/voucher-types', async () => {
      await answered;
      return HttpResponse.json(GBN, { status: 201 });
    }),
    http.get('*/api/backend/voucher-types/:id', () => HttpResponse.json(GBN)),
  );
  await fillRest();
  await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
  await waitFor(() => expect(countWrites()).toBe(1));
  return release;
};

/** Whether the browser would show its own warning on F5 or on closing the tab. */
const isUnloadHeld = (): boolean =>
  !fireEvent(window, new Event('beforeunload', { cancelable: true }));

refuseConsoleErrors();

beforeEach(() => {
  stubModalDialogs();
  stubViewportWidth(1440);
  calls = [];
  server.events.on('request:start', recordCall);
  server.use(
    http.get('*/api/backend/voucher-types', () => HttpResponse.json([])),
    http.get('*/api/backend/auth/companies', () =>
      HttpResponse.json([hoanLongFixture, mindraFixture]),
    ),
  );
});

afterEach(() => {
  server.events.removeListener('request:start', recordCall);
  cleanup();
  window.history.replaceState(null, '', HOME);
  vi.unstubAllGlobals();
});

describe('leaving a page of FIN-02 with typed data (mục 2.3 dòng 8; FIN-01 mục 6 dòng 19 g)', () => {
  it('US-08 H47, E52 a menu item asks once; "Ở lại" keeps the page and asks the server nothing', async () => {
    const { path } = await openNewType();

    await clickMenu('Tổng quan');
    await answer(LEAVE, 'Ở lại');

    await expectStillTyping(path());
    expect(countChecks()).toBe(0);
  });

  it('US-08 H47, E53 "Vẫn rời đi" opens the page asked for, checked once', async () => {
    const { path } = await openNewType();

    await clickMenu('Tổng quan');
    await answer(LEAVE, 'Vẫn rời đi');

    expect(await screen.findByRole('heading', { name: 'Finny' })).toBeInTheDocument();
    expect(path()).toBe(HOME);
    expect(countChecks()).toBe(1);
    expect(countWrites()).toBe(0);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each([
    ['Danh mục', CATALOGS],
    ['Loại chứng từ', LIST],
  ])('US-08 H48 "%s" above the title asks, then leads there', async (name, target) => {
    const { path } = await openNewType();
    const pressCrumb = async (): Promise<void> => {
      const main = within(screen.getByRole('main'));
      await userEvent.click(main.getByRole('link', { name }));
    };

    await pressCrumb();
    await answer(LEAVE, 'Ở lại');
    await expectStillTyping(path());

    await pressCrumb();
    await answer(LEAVE, 'Vẫn rời đi');
    await waitFor(() => expect(path()).toBe(target));
  });

  it('US-01 H48, US-08 E52, E53 Back asks each time; then it goes back, checked once', async () => {
    const { go, path } = await openNewType();

    await go(-1);
    await answer(LEAVE, 'Ở lại');
    await expectStillTyping(path());
    expect(countChecks()).toBe(0);

    await go(-1);
    await answer(LEAVE, 'Vẫn rời đi');
    expect(await screen.findByRole('heading', { level: 1, name: 'Danh mục' })).toBeInTheDocument();
    expect(path()).toBe(CATALOGS);
    expect(countChecks()).toBe(1);
  });

  it('US-01 H49 Forward asks too', async () => {
    const { go, path } = await openNewType('');
    await go(LIST);
    await go(-1);
    await userEvent.type(await codeBox(), 'GBN');

    await go(1);
    await answer(LEAVE, 'Ở lại');
    await expectStillTyping(path());

    await go(1);
    await answer(LEAVE, 'Vẫn rời đi');
    await waitFor(() => expect(path()).toBe(LIST));
  });

  it('US-08 H49, H50 F5 and closing the tab are held by the browser only while something is typed', async () => {
    await openNewType('');
    expect(isUnloadHeld()).toBe(false);

    await userEvent.type(await codeBox(), 'G');
    expect(isUnloadHeld()).toBe(true);

    await userEvent.clear(await codeBox());
    expect(isUnloadHeld()).toBe(false);
  });

  it('US-08 H50 nothing typed: nothing asked', async () => {
    const { path } = await openNewType('');

    await clickMenu('Tổng quan');

    await waitFor(() => expect(path()).toBe(HOME));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('US-01 E39 Back while "Hủy" asks leaves one question, and "Ở lại" leaves none', async () => {
    const { go, path } = await openNewType();
    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(await screen.findByRole('dialog', { name: LEAVE })).toBeInTheDocument();

    await go(-1);
    await answer(LEAVE, 'Ở lại');

    await expectStillTyping(path());
  });

  it('US-01 E40 Back again while Back asks keeps the question', async () => {
    const { go, path } = await openNewType();

    await go(-1);
    await go(-1);
    await answer(LEAVE, 'Ở lại');

    await expectStillTyping(path());
    await go(-1);
    expect(await screen.findByRole('dialog', { name: LEAVE })).toBeInTheDocument();
  });

  it.each([
    ['US-08 E54 only the search changes', `${NEW}?q=1`],
    ['US-08 E60 the page itself again', NEW],
  ])('%s: nothing asked, what was typed stays', async (_what, target) => {
    const { go, path } = await openNewType();

    await go(target);

    await expectStillTyping(path());
  });
});

describe('what asks nothing more', () => {
  const userAtMindra = {
    ...sessionUserFixture,
    activeCompany: mindraFixture,
    // The page left may still be opened there: only the answer already given spares a question.
    permissions: [
      composePermissionCode(EAuditModule.Fin02, EPermissionAction.View),
      composePermissionCode(EAuditModule.Fin02, EPermissionAction.Create),
    ],
  };

  it('US-08 H51 a save that leads to another page', async () => {
    const { path } = await openNewType();

    const release = await saveSlowly();
    release();

    await waitFor(() => expect(path()).toBe(`${LIST}/${GBN.id}`));
    expect(await screen.findByText('Đã thêm loại chứng từ GBN')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each([
    ['Back', CATALOGS, async (go: (to: number) => Promise<void>) => go(-1)],
    ['a menu item', HOME, async () => clickMenu('Tổng quan')],
  ])(
    'US-08 E58 saved while %s asks: the question goes, and so does the user',
    async (_way, to, leave) => {
      const { go, path } = await openNewType();
      const release = await saveSlowly();
      await leave(go);
      expect(await screen.findByRole('dialog', { name: LEAVE })).toBeInTheDocument();

      release();

      expect(await screen.findByText('Đã thêm loại chứng từ GBN')).toBeInTheDocument();
      await waitFor(() => expect(path()).toBe(to));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    },
  );

  it('US-08 E55 a logout already agreed to', async () => {
    const { path } = await openNewType();
    server.use(http.post('*/api/auth/logout', () => new HttpResponse(null, { status: 204 })));
    const pressLogout = async (): Promise<void> => {
      await userEvent.click(
        screen.getByRole('button', { name: `Tài khoản ${sessionUserFixture.name}` }),
      );
      await userEvent.click(screen.getByRole('menuitem', { name: 'Đăng xuất' }));
    };

    await pressLogout();
    await answer(LOG_OUT, 'Ở lại');
    await expectStillTyping(path());

    await pressLogout();
    await answer(LOG_OUT, 'Vẫn đăng xuất');
    expect(await screen.findByLabelText('Mật khẩu')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('US-08 E56 a change of company already agreed to', async () => {
    const { path } = await openNewType();
    server.use(
      http.post('*/api/backend/auth/active-company', () => HttpResponse.json(userAtMindra)),
    );

    await userEvent.click(await screen.findByRole('button', { name: /HL · Hoàn Long/ }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: /MDR · Mindra/ }));
    await answer(SWITCH, 'Vẫn chuyển');

    await waitFor(() => expect(path()).toBe(HOME));
    expect(await screen.findByRole('heading', { name: 'Finny' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  const chooseMindra = async (): Promise<void> => {
    await userEvent.click(await screen.findByRole('button', { name: /HL · Hoàn Long/ }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: /MDR · Mindra/ }));
  };

  it('US-08 E66 a change of company that goes through while Back asks leads to the home page', async () => {
    const { go, path } = await openNewType();
    let accept = (): void => undefined;
    const accepted = new Promise<void>((resolve) => {
      accept = resolve;
    });
    server.use(
      http.post('*/api/backend/auth/active-company', async () => {
        await accepted;
        return HttpResponse.json(userAtMindra);
      }),
    );
    await chooseMindra();
    await answer(SWITCH, 'Vẫn chuyển');
    await waitFor(() => expect(countWrites()).toBe(1));
    await go(-1);
    expect(await screen.findByRole('dialog', { name: LEAVE })).toBeInTheDocument();

    accept();

    expect(await screen.findByRole('heading', { name: 'Finny' })).toBeInTheDocument();
    await settleHistory();
    expect(path()).toBe(HOME);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each([
    [
      'a logout',
      LOG_OUT,
      async () => {
        await userEvent.click(
          screen.getByRole('button', { name: `Tài khoản ${sessionUserFixture.name}` }),
        );
        await userEvent.click(screen.getByRole('menuitem', { name: 'Đăng xuất' }));
      },
    ],
    ['a change of company', SWITCH, chooseMindra],
  ])('US-04 E59 Back while %s asks leaves one question', async (_what, question, ask) => {
    const { go, path } = await openNewType();
    await ask();
    expect(await screen.findByRole('dialog', { name: question })).toBeInTheDocument();

    await go(-1);

    await answer(LEAVE, 'Ở lại');
    await expectStillTyping(path());
  });

  it('US-08 E68 the company of the tab chosen again: the session comes back, the form stays unsaved', async () => {
    const { go, path } = await openNewType();
    server.use(
      http.post('*/api/backend/voucher-types', () =>
        HttpResponse.json({ code: EApiErrorCode.WorkingCompanyChanged }, { status: 409 }),
      ),
      http.post('*/api/backend/auth/active-company', () =>
        HttpResponse.json({ ...userAtMindra, activeCompany: hoanLongFixture }),
      ),
    );
    // Another tab moved the session: the refusal of "Lưu" is how this one learns of it.
    server.use(http.get('*/api/backend/auth/me', () => HttpResponse.json(userAtMindra)));
    await fillRest();
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(countWrites()).toBe(1));
    await settleHistory();

    await userEvent.click(await screen.findByRole('button', { name: /HL · Hoàn Long/ }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: /HL · Hoàn Long/ }));
    await waitFor(() => expect(countWrites()).toBe(2));
    await settleHistory();

    await expectStillTyping(path());
    expect(isUnloadHeld()).toBe(true);
    await go(-1);
    expect(await screen.findByRole('dialog', { name: LEAVE })).toBeInTheDocument();
  });

  it('US-08 E57 a change of company refused: the form stays, and Back asks', async () => {
    const { go, path } = await openNewType();
    server.use(
      http.post('*/api/backend/auth/active-company', () =>
        HttpResponse.json({ code: EApiErrorCode.NoRoleAtCompany }, { status: 409 }),
      ),
    );

    await userEvent.click(await screen.findByRole('button', { name: /HL · Hoàn Long/ }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: /MDR · Mindra/ }));
    await answer(SWITCH, 'Vẫn chuyển');
    expect(
      await screen.findByText(/^Bạn không còn quyền làm việc ở pháp nhân này/),
    ).toBeInTheDocument();
    await expectStillTyping(path());

    await go(-1);
    expect(await screen.findByRole('dialog', { name: LEAVE })).toBeInTheDocument();
  });

  it('US-08 R58, R59 a session that ended, found by the page opened or while the question is open', async () => {
    const { go, queryClient } = await openNewType();
    await go(-1);
    expect(await screen.findByRole('dialog', { name: LEAVE })).toBeInTheDocument();
    server.use(
      http.all('*/api/backend/*', () => HttpResponse.json({}, { status: 401 })),
      http.post('*/api/auth/refresh', () =>
        HttpResponse.json({ code: EApiErrorCode.InvalidRefreshToken }, { status: 401 }),
      ),
    );

    await act(async () => queryClient.refetchQueries({ type: 'active' }));

    expect(await screen.findByText(ENDED)).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveValue(sessionUserFixture.email);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

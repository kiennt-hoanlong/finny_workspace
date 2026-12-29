import { EApiErrorCode, EPermissionAction } from '@finny/shared';
import { onlineManager } from '@tanstack/react-query';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  answerReads,
  failFin02,
  failReads,
  FIN01_OPENERS,
  FIN02_OPENERS,
  holdFin02,
  holdReads,
  renderFin02App,
  serveFin02,
  server,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from './router';

import type { IAppOpener, TFin02Read } from '@/test-utils';

const { View, Create, Update, Delete, ChangePolicy } = EPermissionAction;
const LOST = 'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại';
const SESSION_OVER = 'Phiên đăng nhập đã kết thúc. Hãy đăng nhập lại';
const WAITING = 'Đang tải…';

const OPENERS: IAppOpener[] = [...FIN02_OPENERS, ...FIN01_OPENERS];

const openPage = ({ route, permissions }: IAppOpener) =>
  renderFin02App({
    routes,
    route,
    permissions,
    actions: [View, Create, Update, Delete, ChangePolicy],
  });

const hold = ({ reads, answers }: IAppOpener): ((status?: number) => void) =>
  answers ? holdReads(answers) : holdFin02(reads as TFin02Read[]);

/** The page and the dialog read what they need. */
const serve = (row: IAppOpener): void => {
  serveFin02();
  row.serve?.();
  if (row.answers) answerReads(row.answers);
};

const findGate = async ({ title }: IAppOpener): Promise<HTMLElement> => {
  const status = await screen.findByRole('status', { name: WAITING });
  const dialog = screen.getByRole('dialog', { name: title });
  expect(dialog).toContainElement(status);
  return dialog;
};

/** The form, once everything is read. */
const findForm = async ({ title, submit = 'Lưu' }: IAppOpener): Promise<void> => {
  const save = await screen.findByRole('button', { name: submit });
  expect(screen.getByRole('dialog', { name: title })).toContainElement(save);
};

const pressReload = async (): Promise<void> =>
  userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Tải lại' }));

const getOpener = (name: string): IAppOpener => {
  const row = FIN02_OPENERS.find((opener) => opener.name === name);
  if (!row) throw new Error(`No opener ${name}`);
  return row;
};

/** Counts the moments with no dialog on the page. */
const watchDialog = () => {
  const gaps = { count: 0 };
  const observer = new MutationObserver(() => {
    if (!document.querySelector('dialog')) gaps.count += 1;
  });
  observer.observe(document.body, { childList: true, subtree: true });
  return { gaps, stop: () => observer.disconnect() };
};

beforeEach(() => {
  stubModalDialogs();
  stubViewportWidth(1440);
  Element.prototype.scrollIntoView = vi.fn();
  serveFin02();
});

afterEach(() => {
  vi.unstubAllGlobals();
  onlineManager.setOnline(true);
  window.history.replaceState(null, '', '/');
});

describe('every dialog that reads before it opens (V2; FIN-01 mục 6 dòng 17)', () => {
  it.each(OPENERS)('US-09 H27 $name: waits on screen, then is the form', async (row) => {
    serve(row);
    const release = hold(row);
    openPage(row);
    await row.open();

    await findGate(row);
    release();

    await findForm(row);
    expect(screen.queryByRole('status', { name: WAITING })).not.toBeInTheDocument();
  });

  it.each(OPENERS)('US-02 H35, E39 $name: "Tải lại" never takes it away', async (row) => {
    serve(row);
    failReads(row.reads);
    openPage(row);
    await row.open();
    await within(await screen.findByRole('dialog', { name: row.title })).findByRole('alert');
    const watch = watchDialog();

    const release = hold(row);
    await pressReload();
    await findGate(row);
    release(500);
    await screen.findByRole('alert');
    expect(watch.gaps.count).toBe(0);

    serve(row);
    await pressReload();
    await findForm(row);
    watch.stop();
  });

  it.each(OPENERS.filter(({ isReadByPage }) => !isReadByPage))(
    'US-03 H122, E129 $name: offline it says so, and opens once back',
    async (row) => {
      serve(row);
      const { queryClient } = openPage(row);
      // The page is read before the network goes.
      await screen.findByRole('main');
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      act(() => onlineManager.setOnline(false));
      await row.open();

      const dialog = await screen.findByRole('dialog', { name: row.title });
      expect(await within(dialog).findByText(LOST)).toBeInTheDocument();
      await pressReload();
      expect(await within(dialog).findByText(LOST)).toBeInTheDocument();

      act(() => onlineManager.setOnline(true));
      await findForm(row);
    },
  );
});

describe('the dialog that waits', () => {
  it.each([
    ['its button', async () => userEvent.click(screen.getByRole('button', { name: 'Hủy' }))],
    ['Esc', async () => userEvent.keyboard('{Escape}')],
  ])(
    'US-03 E127 closes at once with %s, and the late answer opens nothing',
    async (_how, close) => {
      const row = getOpener('Thêm nguồn tiền');
      const release = hold(row);
      const { queryClient } = openPage(row);
      await row.open();
      await findGate(row);

      await close();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      release();
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    },
  );

  it('US-03 E126 is not shown again for what was read already', async () => {
    const row = getOpener('Thêm nguồn tiền');
    openPage(row);
    await row.open();
    await findForm(row);
    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));

    hold(row);
    await row.open();
    await findForm(row);
  });

  it('US-09 E36 asks again only for the read that failed', async () => {
    const row = getOpener('Thêm nghiệp vụ mẫu');
    failFin02(['/sample-entries/next-code']);
    openPage(row);
    await row.open();
    expect(await screen.findAllByRole('alert')).toHaveLength(1);

    serveFin02();
    const read: string[] = [];
    const record = ({ request }: { request: Request }): void => {
      read.push(new URL(request.url).pathname);
    };
    server.events.on('request:start', record);
    await pressReload();
    await findForm(row);
    server.events.removeListener('request:start', record);
    expect(read).toEqual(['/api/backend/sample-entries/next-code']);
  });

  it('US-03 R132 says the right is missing, and can be closed', async () => {
    const row = getOpener('Thêm nguồn tiền');
    failReads(row.reads, 403);
    openPage(row);
    await row.open();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Bạn không có quyền');
    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('US-03 R133 leads to the login page, and says why, once the session is over', async () => {
    const row = getOpener('Thêm nguồn tiền');
    const { router } = openPage(row);
    await screen.findByRole('row', { name: /^TM-HL/ });
    server.use(
      http.all('*/api/backend/*', () => HttpResponse.json({}, { status: 401 })),
      http.post('*/api/auth/refresh', () =>
        HttpResponse.json({ code: EApiErrorCode.InvalidRefreshToken }, { status: 401 }),
      ),
    );
    await row.open();
    expect(await screen.findByText(SESSION_OVER)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('US-03 R134 says it when the server took too long', async () => {
    const row = getOpener('Thêm nguồn tiền');
    failReads(row.reads, 504);
    openPage(row);
    await row.open();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(LOST);
    expect(within(alert).getByRole('button', { name: 'Tải lại' })).toBeInTheDocument();
  });
});

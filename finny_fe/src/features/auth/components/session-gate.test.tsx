import { StrictMode, useEffect, useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { createMemoryRouter, Navigate, Outlet } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { NetworkError, useUnsavedChanges } from '@/lib';
import { server, sessionUserFixture, stubModalDialogs } from '@/test-utils';
import { Dialog, DialogTitle, useToast } from '@mindra-ui';

import { SESSION_CHECK_TIMEOUT_MS } from '../config';
import { authKeys, sessionOptions } from '../queries';
import { useSessionEndRedirect } from '../use-session-end';
import { RequireAuth } from './require-auth';
import { SessionGate } from './session-gate';

const mounted = vi.fn();

const Root = () => {
  useSessionEndRedirect();
  return <Outlet />;
};

/** Tells each time it is mounted: a page that is held must not be. */
const Page = ({ name }: { name: string }) => {
  useEffect(() => {
    mounted(name);
  }, [name]);
  return <p>{`${name} page`}</p>;
};

const ToastPage = () => {
  const { showToast } = useToast();
  return (
    <button onClick={() => showToast('saved in the corner', 'success')} type="button">
      save
    </button>
  );
};

const FormPage = () => {
  const [text, setText] = useState('');
  useUnsavedChanges(text !== '');
  return <input aria-label="note" onChange={({ target }) => setText(target.value)} value={text} />;
};

const dialogClosed = vi.fn();

let askLater: () => void;

/** A page with a dialog opened from a button, which a late answer may put another one over. */
const OpenerPage = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  useEffect(() => {
    askLater = () => setIsAsking(true);
  }, []);
  return (
    <>
      <button onClick={() => setIsOpen(true)} type="button">
        add
      </button>
      <Dialog onOpenChange={setIsOpen} open={isOpen}>
        <DialogTitle>new user</DialogTitle>
        <input aria-label="name" />
      </Dialog>
      <Dialog onOpenChange={setIsAsking} open={isAsking}>
        <DialogTitle>saved</DialogTitle>
        <button type="button">ok</button>
      </Dialog>
    </>
  );
};

/** A dialog being filled in, with the question of another one over it. */
const DialogPage = () => {
  const [isAsking, setIsAsking] = useState(false);
  return (
    <Dialog open onOpenChange={dialogClosed}>
      <DialogTitle>new user</DialogTitle>
      <input aria-label="name" />
      <input aria-label="phone" />
      <button onClick={() => setIsAsking(true)} type="button">
        ask
      </button>
      <Dialog onOpenChange={dialogClosed} open={isAsking}>
        <DialogTitle>sure?</DialogTitle>
        <button type="button">yes</button>
      </Dialog>
    </Dialog>
  );
};

/** How many checks were sent, and how each is answered from now on. */
let checks: { answered: number; aborted: number };
const answerChecks = (answer: () => Response | Promise<Response>): void =>
  server.use(
    http.get('*/api/backend/auth/session', ({ request }) => {
      checks.answered += 1;
      request.signal.addEventListener('abort', () => {
        checks.aborted += 1;
      });
      return answer();
    }),
  );
const live = (): Response => new HttpResponse(null, { status: 204 });
const silence = async (): Promise<Response> => {
  await delay('infinite');
  return live();
};
const end = (): void => {
  answerChecks(() => HttpResponse.json({}, { status: 401 }));
  server.use(
    http.post('*/api/auth/refresh', () =>
      HttpResponse.json({ code: EApiErrorCode.InvalidRefreshToken }, { status: 401 }),
    ),
  );
};

const renderError = (error: unknown, onRetry: () => void) => (
  <button onClick={onRetry} type="button">
    {error instanceof NetworkError ? 'connection lost' : 'failed'}
  </button>
);

const renderApp = (route = '/one', { isStrict = false } = {}) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      {
        element: <Root />,
        children: [
          { path: '/login', element: <p>login page</p> },
          {
            element: <RequireAuth />,
            children: [
              {
                element: <SessionGate renderError={renderError} />,
                children: [
                  { path: '/one', element: <Page name="one" /> },
                  { path: '/two', element: <Page name="two" /> },
                  { path: '/three', element: <Page name="three" /> },
                  { path: '/items/:id', element: <Page name="item" /> },
                  { path: '/form', element: <FormPage /> },
                  { path: '/dialog', element: <DialogPage /> },
                  { path: '/opener', element: <OpenerPage /> },
                  { path: '/toast', element: <ToastPage /> },
                  { path: '/moved', element: <Navigate replace to="/two" /> },
                  { path: '/profile', element: <Page name="profile" /> },
                ],
              },
            ],
          },
        ],
      },
    ],
    { initialEntries: [route] },
  );
  const app = (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
  render(isStrict ? <StrictMode>{app}</StrictMode> : app);
  const go = async (to: string | number): Promise<void> =>
    act(async () => (typeof to === 'number' ? router.navigate(to) : router.navigate(to)));
  return { router, queryClient, go };
};

/** The browser keeps the page in its memory while another site is open, then brings it back. */
const leaveSite = (): void => {
  fireEvent(window, new PageTransitionEvent('pagehide', { persisted: true }));
};
const comeBack = (): void => {
  fireEvent(window, new PageTransitionEvent('pageshow', { persisted: true }));
};

beforeEach(() => {
  mounted.mockReset();
  dialogClosed.mockReset();
  checks = { answered: 0, aborted: 0 };
  server.use(http.get('*/api/backend/auth/me', () => HttpResponse.json(sessionUserFixture)));
  answerChecks(live);
  if (!('PageTransitionEvent' in window)) {
    vi.stubGlobal(
      'PageTransitionEvent',
      class extends Event {
        readonly persisted: boolean;

        constructor(type: string, { persisted = false } = {}) {
          super(type);
          this.persisted = persisted;
        }
      },
    );
  }
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('opening a page', () => {
  it('asks once for each change of page, Back and Forward included (H12)', async () => {
    const { go } = renderApp();
    expect(await screen.findByText('one page')).toBeInTheDocument();
    expect(checks.answered).toBe(1);

    await go('/two');
    expect(await screen.findByText('two page')).toBeInTheDocument();
    expect(checks.answered).toBe(2);
    await go(-1);
    expect(await screen.findByText('one page')).toBeInTheDocument();
    expect(checks.answered).toBe(3);
    await go(1);
    expect(await screen.findByText('two page')).toBeInTheDocument();
    expect(checks.answered).toBe(4);
  });

  it('asks again for another record of the same screen', async () => {
    const { go } = renderApp('/items/1');
    await screen.findByText('item page');

    await go('/items/2');

    await screen.findByText('item page');
    expect(checks.answered).toBe(2);
  });

  it('mounts nothing of the page before the answer, nor the page left', async () => {
    const { go } = renderApp();
    await screen.findByText('one page');
    let release: (() => void) | undefined;
    answerChecks(async () => {
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      return live();
    });

    await go('/two');
    await waitFor(() => expect(release).toBeDefined());

    expect(screen.queryByText(/page$/)).not.toBeInTheDocument();
    expect(mounted.mock.calls).toEqual([['one']]);
    release?.();
    expect(await screen.findByText('two page')).toBeInTheDocument();
  });

  it('keeps a toast while the next page waits, and after it opened (E38)', async () => {
    const { go } = renderApp('/toast');
    await userEvent.click(await screen.findByRole('button', { name: 'save' }));
    const { promise: answered, resolve: answer } = Promise.withResolvers<null>();
    answerChecks(async () => {
      await answered;
      return live();
    });

    await go('/two');
    await waitFor(() => expect(checks.answered).toBe(2));
    expect(screen.queryByText('two page')).not.toBeInTheDocument();
    expect(screen.getByText('saved in the corner')).toBeInTheDocument();
    answer(null);

    expect(await screen.findByText('two page')).toBeInTheDocument();
    expect(screen.getByText('saved in the corner')).toBeInTheDocument();
  });

  it.each([
    ['a link', '/two' as const],
    ['Back', -1 as const],
  ])(
    'goes to the login page by %s once the session ended, never mounting the page (H01, H05)',
    async (_way, to) => {
      const { go, router } = renderApp();
      await screen.findByText('one page');
      await go('/three');
      await screen.findByText('three page');
      mounted.mockReset();

      end();
      await go(to);

      expect(await screen.findByText('login page')).toBeInTheDocument();
      expect(router.state.location.search).toContain('reason=session-ended');
      expect(mounted).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['429', () => HttpResponse.json({}, { status: 429 })],
    ['500', () => HttpResponse.json({}, { status: 500 })],
    ['502', () => HttpResponse.json({}, { status: 502 })],
    ['504', () => HttpResponse.json({}, { status: 504 })],
    ['404, of the backend before this route (E36)', () => HttpResponse.json({}, { status: 404 })],
    ['a body it should not have (R14)', () => HttpResponse.json({ ok: true })],
    ['no answer at all (R01)', () => HttpResponse.error()],
  ])('opens the page all the same on %s (R02, R03)', async (_what, answer) => {
    const { go, router } = renderApp();
    await screen.findByText('one page');

    answerChecks(answer);
    await go('/two');

    expect(await screen.findByText('two page')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/two');
    // Asked once: the next navigation is the next try.
    expect(checks.answered).toBe(2);
  });

  it('opens the page when the refresh fails after a 401: the session may be live (R05)', async () => {
    const { go } = renderApp();
    await screen.findByText('one page');

    answerChecks(() => HttpResponse.json({}, { status: 401 }));
    server.use(http.post('*/api/auth/refresh', () => HttpResponse.json({}, { status: 503 })));
    await go('/two');

    expect(await screen.findByText('two page')).toBeInTheDocument();
  });

  it.each(['the check', 'the refresh'])(
    'waits three seconds at most for %s (R04)',
    async (what) => {
      const { go } = renderApp();
      await screen.findByText('one page');
      answerChecks(what === 'the check' ? silence : () => HttpResponse.json({}, { status: 401 }));
      // One refresh serves every request of the tab, so this one has to end with the test.
      const { promise: refreshed, resolve: finishRefresh } = Promise.withResolvers<null>();
      server.use(
        http.post('*/api/auth/refresh', async () => {
          await refreshed;
          return HttpResponse.json({}, { status: 503 });
        }),
      );
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

      await go('/two');
      await act(async () => vi.advanceTimersByTimeAsync(SESSION_CHECK_TIMEOUT_MS - 100));
      expect(screen.queryByText('two page')).not.toBeInTheDocument();
      await act(async () => vi.advanceTimersByTimeAsync(200));

      expect(SESSION_CHECK_TIMEOUT_MS).toBe(3000);
      expect(screen.getByText('two page')).toBeInTheDocument();
      finishRefresh(null);
    },
  );

  it('still leaves for the login page when the refusal comes after those three seconds', async () => {
    const { go } = renderApp();
    await screen.findByText('one page');
    let refuse: (() => void) | undefined;
    answerChecks(() => HttpResponse.json({}, { status: 401 }));
    server.use(
      http.post('*/api/auth/refresh', async () => {
        await new Promise<void>((resolve) => {
          refuse = resolve;
        });
        return HttpResponse.json({ code: EApiErrorCode.InvalidRefreshToken }, { status: 401 });
      }),
    );
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await go('/two');
    await act(async () => vi.advanceTimersByTimeAsync(SESSION_CHECK_TIMEOUT_MS + 100));
    expect(screen.getByText('two page')).toBeInTheDocument();
    vi.useRealTimers();

    refuse?.();

    expect(await screen.findByText('login page')).toBeInTheDocument();
  });

  it('asks at most twice when the page itself leads elsewhere (E09)', async () => {
    const { router } = renderApp('/moved');

    expect(await screen.findByText('two page')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/two');
    expect(checks.answered).toBeLessThanOrEqual(2);
  });

  it('gives up the check of a page already left (E07)', async () => {
    const { go } = renderApp();
    await screen.findByText('one page');
    answerChecks(silence);
    await go('/two');
    await waitFor(() => expect(checks.answered).toBe(2));

    answerChecks(live);
    await go('/three');

    expect(await screen.findByText('three page')).toBeInTheDocument();
    await waitFor(() => expect(checks.aborted).toBe(1));
    expect(checks.answered).toBe(3);
  });

  it('asks once in StrictMode as well (E08)', async () => {
    const { go } = renderApp('/one', { isStrict: true });
    await screen.findByText('one page');
    checks.answered = 0;

    await go('/two');

    expect(await screen.findByText('two page')).toBeInTheDocument();
    expect(checks.answered).toBe(1);
  });

  it('asks once in StrictMode when it is mounted', async () => {
    renderApp('/one', { isStrict: true });

    expect(await screen.findByText('one page')).toBeInTheDocument();
    expect(checks.answered).toBe(1);
  });

  it('leaves the session of the tab as it is (4.3, 3b)', async () => {
    const { go, queryClient } = renderApp();
    await screen.findByText('one page');
    const before = queryClient.getQueryState(authKeys.session);

    await go('/two');
    await screen.findByText('two page');

    expect(queryClient.getQueryState(authKeys.session)).toBe(before);
  });

  it('does not ask on its own: neither on focus nor when the network is back', async () => {
    renderApp();
    await screen.findByText('one page');

    fireEvent(window, new Event('visibilitychange'));
    fireEvent(window, new Event('focus'));
    fireEvent(window, new Event('online'));
    await delay(20);

    expect(checks.answered).toBe(1);
  });
});

describe('staying on a page', () => {
  it('asks once without covering the page when its own address is opened again (E04)', async () => {
    const { go } = renderApp();
    await screen.findByText('one page');

    await go('/one');

    expect(screen.getByText('one page')).toBeInTheDocument();
    await waitFor(() => expect(checks.answered).toBe(2));
    await delay(20);
    expect(checks.answered).toBe(2);
    expect(mounted.mock.calls).toEqual([['one']]);
  });

  it('leaves for the login page when that check finds the session ended (H01)', async () => {
    const { go } = renderApp();
    await screen.findByText('one page');

    end();
    await go('/one');

    expect(await screen.findByText('login page')).toBeInTheDocument();
  });

  it('asks once in five seconds while only the search changes, keeping what is typed (E05)', async () => {
    const { go } = renderApp('/form');
    const box = await screen.findByLabelText('note');
    await userEvent.type(box, 'pen');

    await go('/form?page=2');
    await go('/form?page=3');
    await go('/form?page=3&tab=b');

    expect(box).toBeInTheDocument();
    expect(box).toHaveFocus();
    expect(box).toHaveValue('pen');
    await waitFor(() => expect(checks.answered).toBe(2));
    await delay(20);
    expect(checks.answered).toBe(2);
  });

  it('asks again for a change of the search five seconds later', async () => {
    const { go } = renderApp();
    await screen.findByText('one page');
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() });
    await go('/one?page=2');
    await waitFor(() => expect(checks.answered).toBe(2));

    vi.setSystemTime(Date.now() + 5000);
    await go('/one?page=3');

    await waitFor(() => expect(checks.answered).toBe(3));
  });

  it('leaves for the login page when the search changes after the session ended (E06)', async () => {
    const { go } = renderApp();
    await screen.findByText('one page');

    end();
    await go('/one?tab=b');

    expect(await screen.findByText('login page')).toBeInTheDocument();
  });

  it('changes nothing on the page when that check cannot tell', async () => {
    const { go } = renderApp();
    await screen.findByText('one page');

    answerChecks(() => HttpResponse.error());
    await go('/one');
    await waitFor(() => expect(checks.answered).toBe(2));
    await delay(20);

    expect(screen.getByText('one page')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('a page the browser brings back from its memory', () => {
  const typeAndLeave = async (): Promise<HTMLElement> => {
    renderApp('/form');
    const box = await screen.findByLabelText('note');
    await userEvent.type(box, 'pen');
    leaveSite();
    return box;
  };

  it('is hidden as it is put away, so that it does not flash when it is back (E10)', async () => {
    const box = await typeAndLeave();

    expect(box).toBeInTheDocument();
    expect(box).not.toBeVisible();
  });

  it('gives the focus back to the box it was in (E11)', async () => {
    const box = await typeAndLeave();
    answerChecks(() => HttpResponse.error());
    comeBack();
    const retry = await screen.findByRole('button', { name: 'connection lost' });

    answerChecks(live);
    await userEvent.click(retry);

    await waitFor(() => expect(box).toBeVisible());
    expect(box).toHaveFocus();
  });

  it('shows again, with what was typed, once the session is confirmed (E11)', async () => {
    const box = await typeAndLeave();

    comeBack();

    expect(box).not.toBeVisible();
    await waitFor(() => expect(box).toBeVisible());
    expect(box).toHaveValue('pen');
    expect(checks.answered).toBe(2);
  });

  it('never shows again when the session has ended (E10)', async () => {
    const box = await typeAndLeave();
    const wasVisible = vi.fn();
    new MutationObserver(() => {
      if (box.isConnected && !box.closest('[hidden]')) wasVisible();
    }).observe(document.body, { attributes: true, childList: true, subtree: true });

    end();
    comeBack();

    expect(await screen.findByText('login page')).toBeInTheDocument();
    expect(wasVisible).not.toHaveBeenCalled();
  });

  it.each([
    ['the connection is lost (E45)', () => HttpResponse.error(), 'connection lost'],
    ['the server fails (R17)', () => HttpResponse.json({}, { status: 500 }), 'failed'],
    ['the server asks to wait (R17)', () => HttpResponse.json({}, { status: 429 }), 'failed'],
  ])(
    'stays hidden while %s, and shows with what was typed after another try',
    async (_what, answer, text) => {
      const box = await typeAndLeave();
      answerChecks(answer);
      comeBack();

      const retry = await screen.findByRole('button', { name: text });
      expect(box).toBeInTheDocument();
      expect(box).not.toBeVisible();

      answerChecks(live);
      await userEvent.click(retry);

      await waitFor(() => expect(box).toBeVisible());
      expect(box).toHaveValue('pen');
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    },
  );

  it('stays hidden while the server is silent, and says so after three seconds (R17)', async () => {
    const box = await typeAndLeave();
    answerChecks(silence);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    comeBack();
    await act(async () => vi.advanceTimersByTimeAsync(SESSION_CHECK_TIMEOUT_MS + 100));

    expect(screen.getByRole('button', { name: 'failed' })).toBeInTheDocument();
    expect(box).not.toBeVisible();
  });

  it('leads to the login page from there, once the server refuses the session (E44)', async () => {
    await typeAndLeave();
    answerChecks(() => HttpResponse.error());
    comeBack();
    const retry = await screen.findByRole('button', { name: 'connection lost' });

    end();
    await userEvent.click(retry);

    expect(await screen.findByText('login page')).toBeInTheDocument();
  });

  it('opens another page from there as from anywhere', async () => {
    const { go } = renderApp('/form');
    await screen.findByLabelText('note');
    leaveSite();
    answerChecks(() => HttpResponse.error());
    comeBack();
    await screen.findByRole('button', { name: 'connection lost' });

    await go('/two');

    expect(await screen.findByText('two page')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('is not mounted hidden when it had not opened yet', async () => {
    answerChecks(silence);
    renderApp();
    await waitFor(() => expect(checks.answered).toBe(1));
    leaveSite();
    answerChecks(() => HttpResponse.error());

    comeBack();

    expect(await screen.findByRole('button', { name: 'connection lost' })).toBeInTheDocument();
    expect(mounted).not.toHaveBeenCalled();
  });

  it('is left alone when it is only loaded', async () => {
    renderApp();
    await screen.findByText('one page');

    fireEvent(window, new PageTransitionEvent('pageshow', { persisted: false }));
    await delay(20);

    expect(screen.getByText('one page')).toBeVisible();
    expect(checks.answered).toBe(1);
  });
});

describe('a page put away with a dialog open (E49)', () => {
  // A modal dialog holds the whole document, hidden or not: the browser lets nothing else be used.
  beforeAll(stubModalDialogs);

  const openDialogs = (): string[] =>
    [...document.querySelectorAll('dialog[open]')].map(
      (dialog) => dialog.querySelector('h2')?.textContent ?? '',
    );
  const typeAndLeave = async (): Promise<HTMLElement> => {
    renderApp('/dialog');
    const box = await screen.findByLabelText('phone');
    await userEvent.type(box, '0912');
    leaveSite();
    return box;
  };

  it('lets go of the document while the page is hidden, waiting or failed', async () => {
    await typeAndLeave();
    expect(openDialogs()).toEqual([]);
    answerChecks(() => HttpResponse.error());

    comeBack();
    expect(openDialogs()).toEqual([]);
    await screen.findByRole('button', { name: 'connection lost' });

    expect(openDialogs()).toEqual([]);
    await userEvent.keyboard('{Escape}');
    expect(dialogClosed).not.toHaveBeenCalled();
  });

  it('keeps the cells of the tab while it is away, for what is typed in it to come back (TASK-1516, E128)', async () => {
    const { queryClient } = renderApp('/dialog');
    const box = await screen.findByLabelText('phone');
    await userEvent.type(box, '0912');
    const before = queryClient.getQueryData(sessionOptions.queryKey)?.permissions;
    const read = vi.fn();
    server.use(
      http.get('*/api/backend/auth/access', () => {
        read();
        return HttpResponse.json({
          activeCompanyId: sessionUserFixture.activeCompany?.id ?? null,
          permissions: ['FIN-21.view'],
          rootPermissions: [],
          isAdministrator: false,
          isActiveDirector: false,
        });
      }),
    );
    leaveSite();
    comeBack();

    await waitFor(() => expect(box).toBeVisible());
    expect(read).toHaveBeenCalled();
    expect(openDialogs()).toEqual(['new user']);
    expect(box).toHaveValue('0912');
    expect(queryClient.getQueryData(sessionOptions.queryKey)?.permissions).toEqual(before);
  });

  it('comes back as it was: open, with what was typed and the focus in the same box', async () => {
    const box = await typeAndLeave();
    answerChecks(() => HttpResponse.error());
    comeBack();
    const retry = await screen.findByRole('button', { name: 'connection lost' });

    answerChecks(live);
    await userEvent.click(retry);

    await waitFor(() => expect(box).toBeVisible());
    expect(openDialogs()).toEqual(['new user']);
    expect(box).toHaveValue('0912');
    expect(box).toHaveFocus();
    expect(dialogClosed).not.toHaveBeenCalled();
    // From here on Escape is for the dialog again.
    await userEvent.keyboard('{Escape}');
    expect(dialogClosed).toHaveBeenCalledTimes(1);
  });

  it('puts the dialogs back in their order, the last one on top', async () => {
    renderApp('/dialog');
    await userEvent.click(await screen.findByRole('button', { name: 'ask' }));
    leaveSite();
    expect(openDialogs()).toEqual([]);
    const opened: string[] = [];
    vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function show(
      this: HTMLDialogElement,
    ) {
      opened.push(this.querySelector('h2')?.textContent ?? '');
      this.setAttribute('open', '');
    });

    comeBack();

    await waitFor(() => expect(opened).toEqual(['new user', 'sure?']));
    vi.restoreAllMocks();
  });

  it('opens none of them again on the way to the login page', async () => {
    await typeAndLeave();
    const show = vi.spyOn(HTMLDialogElement.prototype, 'showModal');

    end();
    comeBack();

    expect(await screen.findByText('login page')).toBeInTheDocument();
    expect(show).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});

describe('the focus and the late dialogs of a page put away', () => {
  /** As browsers do: a dialog takes the focus, and gives it back to where it was when it closes. */
  const focusAsBrowsers = (): void => {
    const openers = new Map<HTMLDialogElement, Element | null>();
    const isSeen = (element: Element): boolean => element.closest('[hidden]') === null;
    vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function show(
      this: HTMLDialogElement,
    ) {
      openers.set(this, document.activeElement);
      this.setAttribute('open', '');
      if (isSeen(this)) this.querySelector<HTMLElement>('input, button')?.focus();
    });
    vi.spyOn(HTMLDialogElement.prototype, 'close').mockImplementation(function close(
      this: HTMLDialogElement,
    ) {
      if (!this.open) return;
      this.removeAttribute('open');
      const opener = openers.get(this);
      if (opener instanceof HTMLElement && isSeen(opener)) opener.focus();
    });
  };
  const titles = (): string[] =>
    [...document.querySelectorAll('dialog[open] h2')].map((title) => title.textContent);

  beforeAll(stubModalDialogs);
  beforeEach(focusAsBrowsers);
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('gives the focus back to the button that opened a dialog, once that closes (E59)', async () => {
    renderApp('/opener');
    const add = await screen.findByRole('button', { name: 'add' });
    await userEvent.click(add);
    const box = screen.getByLabelText('name');
    expect(box).toHaveFocus();
    leaveSite();
    answerChecks(() => HttpResponse.error());
    comeBack();
    const retry = await screen.findByRole('button', { name: 'connection lost' });
    answerChecks(live);
    await userEvent.click(retry);
    await waitFor(() => expect(box).toBeVisible());
    expect(box).toHaveFocus();

    await userEvent.keyboard('{Escape}');

    expect(titles()).toEqual([]);
    expect(add).toHaveFocus();
  });

  it('holds back a dialog that opens meanwhile, then opens it over the others (E58)', async () => {
    renderApp('/opener');
    await userEvent.click(await screen.findByRole('button', { name: 'add' }));
    leaveSite();
    answerChecks(() => HttpResponse.error());
    comeBack();
    const retry = await screen.findByRole('button', { name: 'connection lost' });

    await act(async () => askLater());
    expect(titles()).toEqual([]);
    const show = vi.mocked(HTMLDialogElement.prototype.showModal);
    show.mockClear();
    answerChecks(live);
    await userEvent.click(retry);

    await waitFor(() => expect(titles()).toEqual(['new user', 'saved']));
    expect(
      (show.mock.contexts as HTMLDialogElement[]).map(
        (dialog) => dialog.querySelector('h2')?.textContent,
      ),
    ).toEqual(['new user', 'saved']);
    expect(screen.getByRole('button', { name: 'ok' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
  });

  it('leaves the dialogs alone again once the page shows', async () => {
    renderApp('/opener');
    const add = await screen.findByRole('button', { name: 'add' });
    leaveSite();
    comeBack();
    await waitFor(() => expect(add).toBeVisible());

    await userEvent.click(add);
    await delay(0);

    expect(titles()).toEqual(['new user']);
  });
});

describe('what a screen reader is told', () => {
  it('is busy while a page waits for its check, and no longer once it opened', async () => {
    const { go } = renderApp();
    await screen.findByText('one page');
    expect(document.querySelector('[aria-busy="true"]')).not.toBeInTheDocument();
    const { promise: answered, resolve: answer } = Promise.withResolvers<null>();
    answerChecks(async () => {
      await answered;
      return live();
    });

    await go('/two');
    expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument();
    answer(null);

    await screen.findByText('two page');
    expect(document.querySelector('[aria-busy="true"]')).not.toBeInTheDocument();
  });

  it('is not busy when a page brought back asks for another try', async () => {
    renderApp();
    await screen.findByText('one page');
    leaveSite();
    answerChecks(() => HttpResponse.error());
    comeBack();
    expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument();

    await screen.findByRole('button', { name: 'connection lost' });

    expect(document.querySelector('[aria-busy="true"]')).not.toBeInTheDocument();
  });
});

describe('someone who resigned (FIN-01 QT-43.4 e)', () => {
  const resign = (): void =>
    answerChecks(() =>
      HttpResponse.json({ code: EApiErrorCode.ResignedProfileOnly }, { status: 403 }),
    );

  it('is taken to the profile without the page asked for being mounted (H18)', async () => {
    const { go, router } = renderApp();
    await screen.findByText('one page');

    resign();
    await go('/two');

    expect(await screen.findByText('profile page')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/profile');
    expect(mounted.mock.calls).toEqual([['one'], ['profile']]);
  });

  it('keeps the profile, asking once for each navigation (E40)', async () => {
    const { go } = renderApp();
    await screen.findByText('one page');
    resign();
    await go('/two');
    await screen.findByText('profile page');
    checks.answered = 0;

    await go('/one');
    expect(await screen.findByText('profile page')).toBeInTheDocument();
    await delay(20);

    expect(checks.answered).toBeLessThanOrEqual(2);
  });

  it('gets the profile back from the memory of the browser', async () => {
    const { go } = renderApp();
    await screen.findByText('one page');
    resign();
    await go('/two');
    const page = await screen.findByText('profile page');

    leaveSite();
    comeBack();

    await waitFor(() => expect(page).toBeVisible());
  });
});

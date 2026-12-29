import { EPermissionAction } from '@finny/shared';
import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { hasUnsavedChanges } from '@/lib';
import {
  FIN01_FORMS,
  FIN02_FORMS,
  pressBackTwiceFast,
  pressHistory,
  renderFin02App,
  serveFin02,
  server,
  settleHistory,
  slowHistory,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from './router';

import type { IAppForm } from '@/test-utils';

const { View, Create, Update, Delete, ChangePolicy } = EPermissionAction;
const LEAVE = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';
const CATALOGS = '/catalogs';
const FORMS: IAppForm[] = [...FIN02_FORMS, ...FIN01_FORMS];

let writes: string[];
/** Of the browser history: it listens to the window until it is disposed. */
let router: ReturnType<typeof renderFin02App>['router'] | undefined;
const recordWrite = ({ request }: { request: Request }): void => {
  if (request.method !== 'GET') writes.push(`${request.method} ${request.url}`);
};

const openForm = async ({ route, permissions, serve, open }: IAppForm) => {
  serveFin02();
  serve?.();
  const app = renderFin02App({
    routes,
    route,
    history: [CATALOGS],
    actions: [View, Create, Update, Delete, ChangePolicy],
    permissions,
  });
  await open();
  return { ...app, form: await screen.findByRole('dialog') };
};

/** What every field of the form holds. */
const readFields = (form: HTMLElement): string[] =>
  [...form.querySelectorAll<HTMLInputElement>('input, textarea, select, [role="combobox"]')].map(
    (field) =>
      `${field.id}=${field.value}|${field.textContent}|${field instanceof HTMLInputElement && field.checked}`,
  );

const pressCancel = async (form: HTMLElement): Promise<void> =>
  userEvent.click(within(form).getByRole('button', { name: 'Hủy' }));

const answer = async (name: 'Ở lại' | 'Vẫn rời đi'): Promise<void> => {
  const question = await screen.findByRole('dialog', { name: LEAVE });
  await userEvent.click(within(question).getByRole('button', { name }));
  await waitFor(() => expect(question).not.toBeInTheDocument());
};

beforeEach(() => {
  stubModalDialogs();
  stubViewportWidth(1440);
  Element.prototype.scrollIntoView = vi.fn();
  writes = [];
  server.events.on('request:start', recordWrite);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  router?.dispose();
  router = undefined;
  server.events.removeListener('request:start', recordWrite);
  window.history.replaceState(null, '', '/');
});

describe('every form in a dialog, when it is left (mục 2.3 dòng 8; FIN-01 mục 6 dòng 19 g)', () => {
  it.each(FORMS)(
    'US-01 H47 $name: Esc and "Hủy" close it at once while nothing was typed',
    async (row) => {
      const { form } = await openForm(row);

      await userEvent.keyboard('{Escape}');

      await waitFor(() => expect(form).not.toBeInTheDocument());
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      await row.open();
      await pressCancel(await screen.findByRole('dialog'));

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    },
  );

  it.each(FORMS)('US-01 H47 $name: "Hủy" and Esc ask once something was typed', async (row) => {
    const { form } = await openForm(row);
    await row.change(form);
    const typed = readFields(form);
    expect(hasUnsavedChanges()).toBe(true);

    await pressCancel(form);
    await answer('Ở lại');
    expect(form).toBeInTheDocument();
    expect(readFields(form)).toEqual(typed);

    await userEvent.keyboard('{Escape}');
    await answer('Vẫn rời đi');
    await waitFor(() => expect(form).not.toBeInTheDocument());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(writes).toEqual([]);
  });

  /** `/system`, then "Danh mục", then the form, in the history of the browser. */
  const openInBrowser = async (row: IAppForm, history = ['/system', CATALOGS]) => {
    serveFin02();
    row.serve?.();
    const app = renderFin02App({
      routes,
      route: row.route,
      history,
      hasBrowserHistory: true,
      actions: [View, Create, Update, Delete, ChangePolicy],
      permissions: row.permissions,
    });
    await app.opened;
    router = app.router;
    await row.open();
    const form = await screen.findByRole('dialog');
    await row.change(form);
    await settleHistory();
    slowHistory();
    return { ...app, form, typed: readFields(form), address: window.location.href };
  };

  it.each(FORMS)(
    'US-01 H48, E42 $name: Back asks, and leaves only on "Vẫn rời đi"',
    async (row) => {
      const { form, typed, address } = await openInBrowser(row);

      await pressHistory(-1);
      await answer('Ở lại');
      await settleHistory();
      // The address too, with the row, tab or filter that the page keeps in it.
      expect(window.location.href).toBe(address);
      expect(form).toBeInTheDocument();
      expect(readFields(form)).toEqual(typed);

      await pressHistory(-1);
      await answer('Vẫn rời đi');
      await waitFor(() => expect(window.location.pathname).toBe(CATALOGS));
      expect(router?.state.location.pathname).toBe(CATALOGS);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(writes).toEqual([]);
    },
  );

  // The last is TC-07 E38 of FIN-01.
  const IN_ADDRESS = FORMS.filter(({ name }) =>
    ['Sửa tài khoản', 'Sửa tham số', 'Gắn tài khoản vào chỉ tiêu', 'Sửa phòng ban'].includes(name),
  );

  it.each(IN_ADDRESS)('US-01 E43 $name: Forward asks, and "Ở lại" keeps it', async (row) => {
    const { form, typed, address } = await openInBrowser(row, [CATALOGS]);
    // Another page after this one, and back: the form is opened anew with a page to go forward to.
    await userEvent.keyboard('{Escape}');
    await answer('Vẫn rời đi');
    await act(async () => router?.navigate(CATALOGS));
    await pressHistory(-1);
    await row.open();
    const again = await screen.findByRole('dialog');
    await row.change(again);
    expect(form).not.toBeInTheDocument();

    await pressHistory(1);
    await answer('Ở lại');
    await settleHistory();

    expect(window.location.href).toBe(address);
    expect(again).toBeInTheDocument();
    expect(readFields(again)).toEqual(typed);
  });

  it.each(IN_ADDRESS)('US-01 E44 $name: two fast Backs ask, and "Ở lại" keeps it', async (row) => {
    const { form, typed, address } = await openInBrowser(row);

    await pressBackTwiceFast();
    await answer('Ở lại');
    await settleHistory();

    expect(window.location.href).toBe(address);
    expect(form).toBeInTheDocument();
    expect(readFields(form)).toEqual(typed);
  });
});

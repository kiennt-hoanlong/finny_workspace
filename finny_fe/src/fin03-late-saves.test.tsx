import { EPermissionAction } from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  fillNewPartner,
  FIN03_LEADS_AWAY,
  fin03Cells,
  partnerDuplicateSuggestionFixtures,
  press,
  refuseConsoleErrors,
  renderFin02App,
  server,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from './router';

import type { IAppRow } from '@/test-utils';

const LEAVE = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';
const CATALOGS = '/catalogs';

/** A write of the partner directory, from its page to the press that sends it. */
interface ILateSave extends IAppRow {
  send: () => Promise<void>;
  /** What the corner of the screen says once it went through. */
  said: string;
}

const SAID_BY_FORM: Record<string, string> = {
  'Thêm đối tác': 'Đã thêm đối tác NCC0001',
  'Sửa đối tác': 'Đã lưu đối tác NCC0001',
};

const SAVES: ILateSave[] = [
  ...FIN03_LEADS_AWAY.map(({ fill, save, ...row }) => ({
    ...row,
    send: async () => {
      await fill();
      await save();
    },
    said: SAID_BY_FORM[row.name] ?? '',
  })),
  {
    name: 'Dùng đối tác này',
    files: ['partner/use-duplicate-partner-choice.ts'],
    route: '/catalogs/partners/new',
    permissions: fin03Cells(EPermissionAction.Create),
    serve: () =>
      server.use(
        http.post('*/api/backend/partners/duplicate-suggestions', () =>
          HttpResponse.json(partnerDuplicateSuggestionFixtures),
        ),
      ),
    send: async () => {
      await fillNewPartner();
      await press('Lưu');
      await press('Dùng đối tác này');
    },
    said: 'Đã dùng NCC0001. Tên Minh An được lưu làm tên gọi khác',
  },
];

/** Every write waits for the call of the function given; the common handlers answer it then. */
const holdWrites = () => {
  const { promise, resolve } = Promise.withResolvers<undefined>();
  const held: string[] = [];
  server.use(
    http.all('*/api/backend/*', async ({ request }) => {
      if (request.method === 'GET') return;
      held.push(new URL(request.url).pathname);
      await promise;
    }),
  );
  return { held, answer: () => act(() => resolve(undefined)) };
};

/** Back, past the question of the form left. */
const leave = async (goBack: () => Promise<void>): Promise<void> => {
  await act(goBack);
  const question = screen.queryByRole('dialog', { name: LEAVE });
  if (question) {
    await userEvent.click(within(question).getByRole('button', { name: 'Vẫn rời đi' }));
  }
};

refuseConsoleErrors();

beforeEach(() => {
  stubModalDialogs();
  stubViewportWidth(1440);
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

describe('a write of FIN-03 answered once its page was left (FIN-01 mục 6 dòng 19 g)', () => {
  it.each(SAVES)('$name: tells that it is done, and leads nowhere', async (row) => {
    const { held, answer } = holdWrites();
    row.serve?.();
    const { router } = renderFin02App({
      routes,
      route: row.route,
      history: [CATALOGS],
      permissions: row.permissions,
    });
    await row.send();
    await waitFor(() => expect(held).toHaveLength(1));

    await leave(async () => router.navigate(-1));
    await waitFor(() => expect(router.state.location.pathname).toBe(CATALOGS));
    answer();

    expect(await screen.findByText(row.said)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(CATALOGS);
    expect(held).toHaveLength(1);
  });
});

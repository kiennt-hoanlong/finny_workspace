import { EPartnerStatus } from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  fillNewPartner,
  FIN03_CELLS,
  holdWrites,
  partnerFixture,
  press,
  refuseConsoleErrors,
  renderFin02App,
  server,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from './router';

import type { IPartner } from '@finny/shared';

const LEAVE = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';
const CATALOGS = '/catalogs';
const PARTNERS = `${CATALOGS}/partners`;
const NEW = `${PARTNERS}/new`;
const otherPartner: IPartner = {
  ...partnerFixture,
  id: 'pt-2',
  code: 'KH0001',
  name: 'Binh Minh Trading',
  updatedAt: '2026-02-02T00:00:00.000Z',
};
const editPath = ({ id }: IPartner): string => `${PARTNERS}/${id}/edit`;

let writes: { path: string; body: unknown }[];
const recordWrite = async ({ request }: { request: Request }): Promise<void> => {
  if (request.method === 'GET') return;
  const { pathname } = new URL(request.url);
  writes.push({ path: pathname, body: await request.clone().json() });
};

const openPage = (route: string, history = [CATALOGS]) =>
  renderFin02App({ routes, route, history, permissions: FIN03_CELLS });

const nameBox = async () => screen.findByLabelText('Tên đối tác');

/** The only dialog on screen, which must be the question. */
const answer = async (name: 'Ở lại' | 'Vẫn rời đi'): Promise<void> => {
  const question = await screen.findByRole('dialog', { name: LEAVE });
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  await userEvent.click(within(question).getByRole('button', { name }));
  await waitFor(() => expect(question).not.toBeInTheDocument());
};

const clickLink = async (area: string, name: string): Promise<void> => {
  const nav = screen.getByRole('navigation', { name: area });
  await userEvent.click(within(nav).getByRole('link', { name }));
};

type TApp = ReturnType<typeof openPage>;
const goBack = async ({ router }: TApp): Promise<void> => act(async () => router.navigate(-1));
const WAYS_OUT: [string, (app: TApp) => Promise<void>, string][] = [
  ['"Hủy"', async () => userEvent.click(screen.getByRole('link', { name: 'Hủy' })), PARTNERS],
  ['a breadcrumb', async () => clickLink('Đường dẫn', 'Danh bạ đối tác'), PARTNERS],
  ['the menu', async () => clickLink('Menu chính', 'Tổng quan'), '/'],
  ['Back', goBack, CATALOGS],
];

refuseConsoleErrors();

beforeEach(() => {
  stubModalDialogs();
  stubViewportWidth(1440);
  writes = [];
  server.events.on('request:start', recordWrite);
});

afterEach(() => {
  server.events.removeListener('request:start', recordWrite);
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

describe('the partner form while it is left (FIN-01 mục 6 dòng 19 g)', () => {
  it.each(WAYS_OUT)('TC-01 H14 %s asks once, and leaves only when told to', async (_, go, to) => {
    const app = openPage(NEW);
    await userEvent.type(await nameBox(), 'Minh An');

    await go(app);
    await answer('Ở lại');
    expect(await nameBox()).toHaveValue('Minh An');
    expect(app.router.state.location.pathname).toBe(NEW);

    await go(app);
    await answer('Vẫn rời đi');
    await waitFor(() => expect(app.router.state.location.pathname).toBe(to));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(writes).toEqual([]);
  });

  it('TC-01 H14 "Hủy" of a partner being edited asks, and leads back to it', async () => {
    const { router } = openPage(editPath(partnerFixture));
    await userEvent.type(await nameBox(), ' mới');

    await userEvent.click(screen.getByRole('link', { name: 'Hủy' }));
    await answer('Vẫn rời đi');

    await waitFor(() => expect(router.state.location.pathname).toBe(`${PARTNERS}/pt-1`));
    expect(writes).toEqual([]);
  });

  it.each(
    WAYS_OUT.flatMap(([how, go, to]) =>
      ['nothing typed', 'typed and taken back'].map((what) => ({ how, go, to, what })),
    ),
  )('TC-01 E15 $how leaves at once: $what', async ({ go, to, what }) => {
    const app = openPage(NEW);
    const box = await nameBox();
    if (what !== 'nothing typed') await userEvent.type(box, 'a{Backspace}');

    await go(app);

    await waitFor(() => expect(app.router.state.location.pathname).toBe(to));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('TC-01 E16 saved while Back is asked about: goes back, not to the partner', async () => {
    const app = openPage(NEW);
    server.use(
      http.post('*/api/backend/partners/duplicate-suggestions', () => HttpResponse.json([])),
    );
    await fillNewPartner();
    const save = holdWrites();
    server.use(
      http.post('*/api/backend/partners/duplicate-suggestions', () => HttpResponse.json([])),
    );
    await press('Lưu');
    await waitFor(() => expect(writes).toHaveLength(2));

    await goBack(app);
    expect(await screen.findByRole('dialog', { name: LEAVE })).toBeInTheDocument();
    const opened: string[] = [];
    app.router.subscribe(({ location }) => opened.push(location.pathname));
    save(partnerFixture, 201);

    await waitFor(() => expect(app.router.state.location.pathname).toBe(CATALOGS));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opened).not.toContain(`${PARTNERS}/pt-1`);
  });

  it('TC-01 E17 a jump from editing one partner to editing another shows, and saves, that one', async () => {
    server.use(
      http.get<{ id: string }>('*/api/backend/partners/:id', ({ params }) =>
        HttpResponse.json(params.id === otherPartner.id ? otherPartner : partnerFixture),
      ),
    );
    const app = openPage(editPath(partnerFixture));
    expect(await nameBox()).toHaveValue(partnerFixture.name);
    await act(async () => app.router.navigate(editPath(otherPartner)));
    await waitFor(async () => expect(await nameBox()).toHaveValue(otherPartner.name));

    await goBack(app);

    expect(await nameBox()).toHaveValue(partnerFixture.name);
    await userEvent.type(await nameBox(), ' mới');
    await press('Lưu');
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]?.path).toBe('/api/backend/partners/pt-1');
    expect(writes[0]?.body).toMatchObject({
      name: `${partnerFixture.name} mới`,
      expectedUpdatedAt: partnerFixture.updatedAt,
    });
  });

  it('TC-01 E18 merged by someone meanwhile: the partner opens, and nothing is asked', async () => {
    const { router, queryClient } = openPage(editPath(partnerFixture));
    await userEvent.type(await nameBox(), ' mới');
    const states: string[] = [];
    router.subscribe(({ blockers }) => blockers.forEach(({ state }) => states.push(state)));
    server.use(
      http.get('*/api/backend/partners/:id', () =>
        HttpResponse.json({
          ...partnerFixture,
          status: EPartnerStatus.Merged,
          mergedInto: { id: 'pt-9', code: 'NCC0009', name: 'An Phat Group' },
        }),
      ),
    );

    await act(async () => queryClient.refetchQueries({ type: 'active' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(`${PARTNERS}/pt-1`));
    expect(states).not.toContain('blocked');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

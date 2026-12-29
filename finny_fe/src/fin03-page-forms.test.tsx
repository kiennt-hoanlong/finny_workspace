import { EPartnerStatus } from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import writeXlsxFile from 'write-excel-file/browser';

import {
  failReads,
  fillNewPartner,
  FIN03_CELLS,
  holdWrites,
  internalCompanyFixture,
  partnerCodeChangeAtChiefAccountantFixture,
  partnerFixture,
  partnerMergeSuggestionMismatchFixture,
  press,
  refuseConsoleErrors,
  renderFin02App,
  rereadScreen,
  server,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from './router';

import type { IPartner } from '@finny/shared';

const LEAVE = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';
const CATALOGS = '/catalogs';
const PARTNERS = `${CATALOGS}/partners`;
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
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

const pressEscape = async (): Promise<void> => {
  await userEvent.keyboard('{Escape}');
};

/** Out of a confirmation with a reason: it names the deed, so nothing is asked (dòng 19 d). */
const CONFIRMATION_WAYS_OUT: [string, (dialog: HTMLElement, app: TApp) => Promise<void>][] = [
  ['Esc', pressEscape],
  ['"Hủy"', async (dialog) => press('Hủy', dialog)],
  ['Back', async (_dialog, app) => goBack(app)],
];
/** The same, of the dialog whose button says "Không". */
const REJECTION_WAYS_OUT = CONFIRMATION_WAYS_OUT.map(
  ([how, leave]): (typeof CONFIRMATION_WAYS_OUT)[number] =>
    how === '"Hủy"' ? ['"Không"', async (dialog) => press('Không', dialog)] : [how, leave],
);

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

  it.each([500, 403, 'offline'] as const)(
    'TC-01 R17 the companies read again and failed (%s): the one picked and the list stay',
    async (status) => {
      const { queryClient } = openPage(NEW);
      await userEvent.click(await screen.findByLabelText('Đối tác là pháp nhân khác trong nhóm'));
      const field = await screen.findByRole('combobox', { name: 'Pháp nhân tương ứng' });
      await userEvent.click(field);
      await userEvent.click(
        await screen.findByRole('option', { name: internalCompanyFixture.name }),
      );

      failReads(['/internal-companies'], status);
      await rereadScreen(queryClient);

      expect(field).toHaveTextContent(internalCompanyFixture.name);
      expect(field).not.toHaveAttribute('aria-invalid', 'true');
      await userEvent.click(field);
      expect(
        await screen.findByRole('option', { name: internalCompanyFixture.name }),
      ).toBeInTheDocument();
    },
  );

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

describe('the page that imports partners (FIN-03 TC-03)', () => {
  const IMPORT = `${PARTNERS}/import`;
  const chooseFile = async (): Promise<void> => {
    const rows = [
      ['Tên đối tác *', 'Loại đối tác *', 'Mã số thuế', 'Là nhà cung cấp *'],
      ['Cty Minh An', 'Tổ chức', '0101234567', 'x'],
    ];
    const file = new File([await writeXlsxFile(rows).toBlob()], 'DoiTac.xlsx', { type: XLSX_TYPE });
    await userEvent.upload(await screen.findByLabelText('Tệp Excel theo mẫu'), file);
  };
  const isFileChosen = (): boolean => screen.queryByText('DoiTac.xlsx') !== null;

  it('H15 a file chosen is asked about, and once uploaded no more', async () => {
    const { router } = openPage(IMPORT);
    await chooseFile();

    await clickLink('Menu chính', 'Tổng quan');
    await answer('Ở lại');
    expect(isFileChosen()).toBe(true);
    expect(router.state.location.pathname).toBe(IMPORT);

    await press('Tải lên');
    await waitFor(() => expect(writes).toHaveLength(1));
    await waitFor(() => expect(isFileChosen()).toBe(false));
    await clickLink('Menu chính', 'Tổng quan');
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('E13 the file stays while the other tab is read', async () => {
    openPage(IMPORT);
    await chooseFile();

    await userEvent.click(screen.getByRole('tab', { name: /^Dòng chờ chọn/ }));
    await screen.findByRole('button', { name: 'Bỏ qua dòng này' });
    await userEvent.click(screen.getByRole('tab', { name: 'Lượt nhập' }));

    await waitFor(() => expect(isFileChosen()).toBe(true));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  const openSkip = async () => {
    const app = openPage(`${IMPORT}?tab=pending`);
    await press('Bỏ qua dòng này');
    const dialog = await screen.findByRole('dialog', { name: 'Bỏ qua dòng 5?' });
    await userEvent.type(within(dialog).getByLabelText('Lý do bỏ qua'), 'Ngừng giao dịch');
    return { app, dialog };
  };

  it.each(CONFIRMATION_WAYS_OUT)(
    'E12 "Bỏ qua dòng này" with a reason typed: %s asks nothing',
    async (_how, leave) => {
      const { app, dialog } = await openSkip();

      await leave(dialog, app);

      await waitFor(() => expect(dialog).not.toBeInTheDocument());
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(writes).toEqual([]);
    },
  );
});

describe('the page that compares two partners (FIN-03 TC-04)', () => {
  const suggestion = partnerMergeSuggestionMismatchFixture;
  const COMPARE = `${PARTNERS}/merge-suggestions/${suggestion.id}`;
  const { code: mergedCode } = suggestion.first.partner;
  const noteBox = async () => screen.findByLabelText('Nội dung xác minh');
  const codeBox = () => screen.getByLabelText('Gõ mã đối tác bị gộp để xác nhận');
  const keepOther = async (): Promise<HTMLElement> => {
    const other = await screen.findByRole('radio', { checked: false });
    await userEvent.click(other);
    return other;
  };

  it('H17 the note and the code typed are asked about, and stay with the partner kept', async () => {
    const app = openPage(COMPARE);
    const kept = await keepOther();
    await userEvent.type(await noteBox(), 'Đã gọi điện');
    await userEvent.type(codeBox(), 'DT');

    await goBack(app);
    await answer('Ở lại');

    expect(await noteBox()).toHaveValue('Đã gọi điện');
    expect(codeBox()).toHaveValue('DT');
    expect(kept).toBeChecked();
    expect(app.router.state.location.pathname).toBe(COMPARE);
    await goBack(app);
    await answer('Vẫn rời đi');
    await waitFor(() => expect(app.router.state.location.pathname).toBe(CATALOGS));
    expect(writes).toEqual([]);
  });

  it('E18 the other partner kept is asked about, and nothing once they are merged', async () => {
    const app = openPage(COMPARE);
    await keepOther();
    await goBack(app);
    await answer('Ở lại');

    await userEvent.click(screen.getByRole('radio', { checked: false }));
    await userEvent.type(await noteBox(), 'Đã gọi điện');
    await userEvent.type(codeBox(), mergedCode);
    await press('Xác nhận gộp');
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Xác nhận' })).not.toBeInTheDocument(),
    );
    await goBack(app);

    await waitFor(() => expect(app.router.state.location.pathname).toBe(CATALOGS));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each(REJECTION_WAYS_OUT)(
    'E17 "Không phải một đối tượng" with a reason typed: %s asks nothing',
    async (_how, leave) => {
      const app = openPage(COMPARE);
      await press('Không phải một đối tượng');
      const dialog = await screen.findByRole('dialog', { name: 'Từ chối đề xuất gộp' });
      await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Hai pháp nhân khác nhau');

      await leave(dialog, app);

      await waitFor(() => expect(dialog).not.toBeInTheDocument());
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(writes).toEqual([]);
    },
  );
});

describe('the page of a code change (FIN-03 TC-05)', () => {
  it('E17 a reason typed in the card of the approver is not asked about', async () => {
    const { router } = openPage(
      `${PARTNERS}/code-changes/${partnerCodeChangeAtChiefAccountantFixture.id}`,
    );
    await userEvent.type(await screen.findByLabelText('Lý do từ chối'), 'Sai mã');

    await clickLink('Menu chính', 'Tổng quan');

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(writes).toEqual([]);
  });
});

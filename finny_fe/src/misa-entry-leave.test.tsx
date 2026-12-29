import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { misaEntryEditPath, misaEntryPath } from '@/features/journal';
import {
  editedMisaEntryDetailFixture,
  findToast,
  holdWrites,
  mindraFixture,
  misaEntryDetailFixture,
  orphanMisaEntryDetailFixture,
  press,
  refuseConsoleErrors,
  renderFin02App,
  server,
  settleHistory,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from './router';

import type { IMisaEntryDetail } from '@finny/shared';

const LEAVE = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';
const CATALOGS = '/catalogs';
const ENTRY = misaEntryPath('je-1');
const EDIT = misaEntryEditPath('je-1');
const EDITED = 'Đã sửa bút toán BT-2027-00001 ở version MISA';

const openPage = (route: string, detail: IMisaEntryDetail = misaEntryDetailFixture) => {
  server.use(
    http.get('*/journal-entries/:id/misa-version', () => HttpResponse.json(detail)),
    http.get('*/accounts', () => HttpResponse.json([])),
  );
  const app = renderFin02App({
    routes,
    route,
    history: [CATALOGS],
    actions: [EPermissionAction.View],
    permissions: [EPermissionAction.View, EPermissionAction.AmendPosted].map((action) =>
      composePermissionCode(EAuditModule.Fin13, action),
    ),
    company: mindraFixture,
  });
  /** Whether a way out was held back, for a question or for a moment. */
  const states: string[] = [];
  app.router.subscribe(({ blockers }) => blockers.forEach(({ state }) => states.push(state)));
  return {
    ...app,
    wasHeldBack: () => states.includes('blocked'),
    /** Goes on to another page, and waits until the one left is gone from the screen. */
    goElsewhere: async (): Promise<void> => {
      const left = screen.getByRole('heading', { level: 1 });
      await act(async () => app.router.navigate(CATALOGS));
      await waitFor(() => expect(left).not.toBeInTheDocument());
    },
  };
};

const typeDescription = async (): Promise<void> =>
  userEvent.type(await screen.findByRole('textbox', { name: 'Diễn giải' }), ' (đã sửa)');

const cancel = async (): Promise<void> =>
  userEvent.click(await screen.findByRole('link', { name: 'Hủy' }));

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

describe('the edit of an entry in the MISA version, when it is left (UC 4.18 bước 3)', () => {
  it('closes at once while nothing was changed', async () => {
    const { router, wasHeldBack } = openPage(EDIT);

    await cancel();

    await waitFor(() => expect(router.state.location.pathname).toBe(ENTRY));
    expect(wasHeldBack()).toBe(false);
  });

  it('asks first once something was changed, and stays or leaves as told (MSG-CHUNG-37)', async () => {
    const { router } = openPage(EDIT);
    await typeDescription();

    await cancel();
    const question = await screen.findByRole('dialog', { name: LEAVE });
    await userEvent.click(within(question).getByRole('button', { name: 'Ở lại' }));
    await settleHistory();
    expect(router.state.location.pathname).toBe(EDIT);
    expect(screen.getByRole('textbox', { name: 'Diễn giải' })).toHaveValue(
      'Thuê văn phòng tháng 1 (đã sửa)',
    );

    await cancel();
    await press('Vẫn rời đi');
    await waitFor(() => expect(router.state.location.pathname).toBe(ENTRY));
  });
});

describe('a write of the MISA version answered after its page was left (FIN-01 mục 6 dòng 19 g)', () => {
  /** "Lưu" was pressed, and the user is on another page: nothing is answered yet. */
  const saveThenGoElsewhere = async () => {
    const { router, goElsewhere } = openPage(EDIT);
    await typeDescription();
    const answer = holdWrites();
    await press('Lưu');
    await cancel();
    await press('Vẫn rời đi');
    await waitFor(() => expect(router.state.location.pathname).toBe(ENTRY));
    await goElsewhere();
    return { router, answer };
  };

  it('"Lưu": says so, and opens nothing', async () => {
    const { router, answer } = await saveThenGoElsewhere();

    answer(editedMisaEntryDetailFixture);

    await findToast(EDITED);
    await settleHistory();
    expect(router.state.location.pathname).toBe(CATALOGS);
  });

  it.each([
    [
      'refused',
      409,
      {
        code: EApiErrorCode.MisaEntryChangedByYou,
        mentions: ['BT-2027-00001', '2027-01-28T02:15:00.000Z'],
      },
      'Bạn vừa đổi bút toán BT-2027-00001 ở thẻ trình duyệt khác lúc 09:15 28/01/2027. Hãy tải lại trang để xem bản mới nhất',
    ],
    [
      'failed midway',
      500,
      { code: EApiErrorCode.Internal },
      'Sửa bút toán không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    ],
  ])('"Lưu" %s: says which entry was not changed, and why', async (_, status, body, reason) => {
    const { router, answer } = await saveThenGoElsewhere();

    answer(body, status);

    await findToast('Chưa sửa được bút toán BT-2027-00001 ở version MISA');
    expect(screen.getByText(reason)).toBeInTheDocument();
    await settleHistory();
    expect(router.state.location.pathname).toBe(CATALOGS);
  });

  it('"Lấy theo version gốc" refused: says so, and leads nowhere', async () => {
    const { router, goElsewhere } = openPage(ENTRY, orphanMisaEntryDetailFixture);
    await screen.findByRole('button', { name: 'Lấy theo version gốc' });
    const answer = holdWrites();
    await press('Lấy theo version gốc');
    await goElsewhere();
    server.use(
      http.get('*/journal-entries/:id/misa-version', () =>
        HttpResponse.json({ code: EApiErrorCode.MisaEntryNotFound }, { status: 404 }),
      ),
    );

    answer({ code: EApiErrorCode.MisaEntryHandled }, 409);

    await findToast('Việc này vừa được người khác làm. Hãy tải lại trang');
    await settleHistory();
    expect(router.state.location.pathname).toBe(CATALOGS);
  });

  it('"Lấy theo version gốc" of a cancelled entry: says so, and does not lead to the list', async () => {
    const { router, goElsewhere } = openPage(ENTRY, orphanMisaEntryDetailFixture);
    await screen.findByRole('button', { name: 'Lấy theo version gốc' });
    const answer = holdWrites();
    await press('Lấy theo version gốc');
    await goElsewhere();

    answer({ detail: null });

    await findToast('Đã đưa bút toán BT-2027-00001 ra khỏi version MISA');
    await settleHistory();
    expect(router.state.location.pathname).toBe(CATALOGS);
  });
});

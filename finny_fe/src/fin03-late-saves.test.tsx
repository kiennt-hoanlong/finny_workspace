import { EPermissionAction } from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  fillNewPartner,
  FIN03_LEADS_AWAY,
  fin03Cells,
  partnerDuplicateSuggestionFixtures,
  partnerMergeSuggestionFixture,
  partnerPageFixture,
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
const PARTNERS = `${CATALOGS}/partners`;

/** A write of the partner directory, from its page to the press that sends it. */
interface ILateSave extends IAppRow {
  send: () => Promise<void>;
  /** What the corner of the screen says once it went through. */
  said: string;
}

const SAID_BY_FORM: Record<string, string> = {
  'Thêm đối tác': 'Đã thêm đối tác NCC0001',
  'Sửa đối tác': 'Đã lưu đối tác NCC0001',
  'Từ chối đề xuất gộp':
    'Đã ghi DT00131 và DT00125 không phải một đối tượng. ' +
    'Hệ thống sẽ không tự đề xuất cặp này nữa',
};

const { first, second } = partnerMergeSuggestionFixture;
/** The request that waits for the chief accountant, whom the test user is. */
const CODE_CHANGE = `${PARTNERS}/code-changes/pcc-2`;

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
    route: `${PARTNERS}/new`,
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
  {
    name: 'Đề xuất gộp',
    files: ['partner/use-partner-merge-suggest-creation.ts'],
    route: `${PARTNERS}/${first.partner.id}`,
    permissions: fin03Cells(EPermissionAction.Create),
    serve: () =>
      server.use(
        http.get('*/api/backend/partners', () =>
          HttpResponse.json({ ...partnerPageFixture, items: [second.partner] }),
        ),
        http.get(`*/api/backend/partners/${first.partner.id}`, () =>
          HttpResponse.json(first.partner),
        ),
      ),
    send: async () => {
      await press('Đề xuất gộp');
      await userEvent.click(screen.getByRole('combobox', { name: 'Đối tác thứ hai' }));
      await userEvent.click(await screen.findByRole('option', { name: /DT00125/ }));
      await press('Thêm đề xuất');
    },
    said: 'Đã thêm đề xuất gộp DT00131 với DT00125. Kế toán sẽ xem và quyết',
  },
  {
    name: 'Duyệt đổi mã',
    files: ['partner/use-partner-code-change-commands.ts'],
    route: CODE_CHANGE,
    send: async () => press('Duyệt'),
    said: 'Đã duyệt bước kế toán trưởng. Yêu cầu chuyển sang Tổng giám đốc Hoàn Long',
  },
  {
    name: 'Từ chối đổi mã',
    files: ['partner/use-partner-code-change-commands.ts'],
    route: CODE_CHANGE,
    send: async () => {
      await userEvent.type(await screen.findByLabelText('Lý do'), 'Sai mã');
      await press('Từ chối');
    },
    said: 'Đã từ chối yêu cầu đổi mã DT00127 thành DT00210. Người gửi đã được báo',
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

describe('a card that decides, left with something typed in it (MSG-CHUNG-37)', () => {
  it.each([
    {
      name: 'the code that confirms a merge',
      route: `${PARTNERS}/merge-suggestions/${partnerMergeSuggestionFixture.id}`,
      box: 'Gõ mã đối tác bị gộp để xác nhận',
    },
    { name: 'the reason to reject a change of code', route: CODE_CHANGE, box: 'Lý do' },
  ])('asks about $name, which "Ở lại" keeps', async ({ route, box }) => {
    const { router } = renderFin02App({
      routes,
      route,
      history: [CATALOGS],
      permissions: fin03Cells(),
    });
    await userEvent.type(await screen.findByLabelText(box), 'DT00131');

    await act(async () => router.navigate(-1));
    const question = await screen.findByRole('dialog', { name: LEAVE });
    await userEvent.click(within(question).getByRole('button', { name: 'Ở lại' }));

    expect(screen.getByLabelText(box)).toHaveValue('DT00131');
    expect(router.state.location.pathname).toBe(route);
  });
});

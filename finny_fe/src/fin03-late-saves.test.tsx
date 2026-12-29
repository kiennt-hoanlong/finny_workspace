import { EPartnerStatus, EPermissionAction } from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  chooseInRow,
  fillNewPartner,
  FIN03_LEADS_AWAY,
  fin03Cells,
  partnerDuplicateSuggestionFixtures,
  partnerFixture,
  partnerGroupFixture,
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
const PARTNER = `${PARTNERS}/${partnerFixture.id}`;

/** Agrees in the question `title` asks. */
const agree = async (title: string, answer: string): Promise<void> =>
  press(answer, await screen.findByRole('dialog', { name: title }));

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
    name: 'Thêm nhóm đối tác',
    files: ['partner/use-partner-group-row.ts'],
    route: PARTNERS,
    permissions: fin03Cells(EPermissionAction.Update),
    send: async () => {
      await press('Nhóm đối tác');
      await press('Thêm');
      await userEvent.type(screen.getByLabelText('Mã nhóm'), partnerGroupFixture.code);
      await userEvent.type(screen.getByLabelText('Tên nhóm'), partnerGroupFixture.name);
      await press('Lưu');
    },
    said: 'Đã thêm nhóm VPP Office supplies',
  },
  {
    name: 'Sửa nhóm đối tác',
    files: ['partner/use-partner-group-row.ts'],
    route: PARTNERS,
    permissions: fin03Cells(EPermissionAction.Update),
    send: async () => {
      await press('Nhóm đối tác');
      await press('Sửa nhóm VPP');
      await userEvent.type(screen.getByLabelText('Tên nhóm'), ' A4');
      await press('Lưu');
    },
    said: 'Đã sửa nhóm VPP',
  },
  {
    name: 'Xóa nhóm đối tác',
    files: ['partner/components/delete-partner-group-dialog.tsx'],
    route: PARTNERS,
    permissions: fin03Cells(EPermissionAction.Update),
    send: async () => {
      await press('Nhóm đối tác');
      await press('Xóa nhóm VT');
      await agree('Xóa nhóm VT? Việc này không hoàn tác được', 'Xóa');
    },
    said: 'Đã xóa nhóm VT',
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
  {
    name: 'Ngừng dùng đối tác',
    files: ['partner/use-partner-status-action.ts'],
    route: PARTNER,
    permissions: fin03Cells(EPermissionAction.Delete),
    send: async () => {
      await press('Ngừng dùng');
      await agree('Ngừng dùng đối tác NCC0001?', 'Ngừng dùng');
    },
    said: 'Đã ngừng dùng đối tác NCC0001',
  },
  {
    name: 'Dùng lại đối tác',
    files: ['partner/use-partner-status-action.ts'],
    route: PARTNER,
    permissions: fin03Cells(EPermissionAction.Delete),
    serve: () =>
      server.use(
        http.get('*/api/backend/partners/:id', () =>
          HttpResponse.json({ ...partnerFixture, status: EPartnerStatus.Inactive }),
        ),
      ),
    send: async () => press('Dùng lại'),
    said: 'Đã dùng lại đối tác NCC0001',
  },
  {
    name: 'Xóa đối tác',
    files: ['partner/use-partner-delete-action.ts'],
    route: PARTNER,
    permissions: fin03Cells(EPermissionAction.Delete),
    send: async () => {
      await press('Xóa');
      await agree('Xóa đối tác NCC0001?', 'Xóa');
    },
    said: 'Đã xóa đối tác NCC0001',
  },
  {
    name: 'Thêm tài khoản',
    files: ['partner/components/add-partner-bank-account-dialog.tsx'],
    route: PARTNER,
    permissions: fin03Cells(EPermissionAction.Update),
    send: async () => {
      await press('Thêm tài khoản');
      const dialog = within(await screen.findByRole('dialog', { name: 'Thêm tài khoản' }));
      await userEvent.click(dialog.getByRole('combobox', { name: 'Ngân hàng' }));
      await userEvent.click(await screen.findByRole('option', { name: /^Vietcombank/ }));
      await userEvent.type(dialog.getByLabelText('Số tài khoản'), '0011004567890');
      await userEvent.type(dialog.getByLabelText('Chủ tài khoản'), 'Giấy An Phát');
      await userEvent.click(dialog.getByRole('button', { name: 'Lưu' }));
    },
    said: 'Đã thêm tài khoản Vietcombank, số cuối 7890',
  },
  {
    name: 'Sửa tài khoản',
    files: ['partner/components/edit-partner-bank-account-dialog.tsx'],
    route: PARTNER,
    permissions: fin03Cells(EPermissionAction.Update),
    send: async () => {
      await chooseInRow(/Vietcombank/, 'Sửa');
      await agree('Sửa tài khoản', 'Lưu');
    },
    said: 'Đã lưu tài khoản Vietcombank, số cuối 7890',
  },
  {
    name: 'Ngừng dùng tài khoản',
    files: ['partner/use-partner-bank-account-change.ts'],
    route: PARTNER,
    permissions: fin03Cells(EPermissionAction.Update, EPermissionAction.Delete),
    send: async () => chooseInRow(/Vietcombank/, 'Ngừng dùng'),
    said: 'Đã ngừng dùng tài khoản Vietcombank, số cuối 7890',
  },
  {
    name: 'Xóa tài khoản',
    files: ['partner/components/delete-partner-bank-account-dialog.tsx'],
    route: PARTNER,
    permissions: fin03Cells(EPermissionAction.Update, EPermissionAction.Delete),
    send: async () => {
      await chooseInRow(/Vietcombank/, 'Xóa');
      await agree('Xóa tài khoản Vietcombank, số cuối 7890?', 'Xóa');
    },
    said: 'Đã xóa tài khoản Vietcombank, số cuối 7890',
  },
  {
    name: 'Sửa thiết lập theo pháp nhân',
    files: ['partner/components/edit-partner-company-setting-dialog.tsx'],
    route: PARTNER,
    permissions: fin03Cells(EPermissionAction.Update),
    send: async () => {
      await press('Sửa thiết lập tại Hoàn Long');
      await agree('Sửa thiết lập theo pháp nhân', 'Lưu');
    },
    said: 'Đã lưu thiết lập của NCC0001 tại Hoàn Long',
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
    const page = screen.getByRole('heading', { level: 1 });

    await leave(async () => router.navigate(-1));
    // The address changes a moment before the page goes: only then was it left.
    await waitFor(() => expect(page).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe(CATALOGS);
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

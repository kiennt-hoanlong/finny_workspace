import { ECompanyRole, EPartnerStatus, EPermissionAction } from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  bankFixture,
  duplicatePartnerFileFixture,
  fillNewPartner,
  FIN03_LEADS_AWAY,
  fin03Cells,
  partnerAliasFixtures,
  partnerAttachmentFixtures,
  partnerBankAccountFixture,
  partnerCodeChangeFixture,
  partnerDuplicateSuggestionFixtures,
  partnerFixture,
  partnerGroupFixture,
  partnerImportedCodeFixture,
  partnerMergeSuggestionFixture,
  partnerPageFixture,
  press,
  pressInRow,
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
  /** What it says under that: what else came of the write, or what the page would remind of. */
  reminder?: string;
}

const REJECTED = {
  said:
    'Đã ghi DT00131 và DT00125 không phải một đối tượng. ' +
    'Hệ thống sẽ không tự đề xuất cặp này nữa',
};
const MERGED = {
  said: 'Đã gộp DT00131 vào DT00125, chuyển 0 chứng từ chưa ghi sổ',
  reminder: 'Nhớ gộp bên MISA của Hoàn Long: DT00131 vào DT00125',
};
const SAID_BY_FORM: Record<string, Pick<ILateSave, 'said' | 'reminder'>> = {
  'Thêm đối tác': { said: 'Đã thêm đối tác NCC0001' },
  'Sửa đối tác': { said: 'Đã lưu đối tác NCC0001' },
  'Xác nhận gộp': MERGED,
  'Từ chối đề xuất gộp': REJECTED,
};

const { first, second } = partnerMergeSuggestionFixture;
const MERGE = `${PARTNERS}/merge-suggestions/${partnerMergeSuggestionFixture.id}`;
/** The box of the card that confirms a merge. */
const CODE_TO_CONFIRM = 'Gõ mã đối tác bị gộp để xác nhận';
/** The request that waits for the chief accountant, whom the test user is. */
const CODE_CHANGE = `${PARTNERS}/code-changes/pcc-2`;
const PARTNER = `${PARTNERS}/${partnerFixture.id}`;

/** Types the code of the partner merged away, then confirms. */
const confirmMerge = async (): Promise<void> => {
  await userEvent.type(await screen.findByLabelText(CODE_TO_CONFIRM), 'DT00131');
  await press('Xác nhận gộp');
};

/** The other request, `pcc-1`, waits for the test user too: at its last step. */
const LAST_STEP = `${PARTNERS}/code-changes/${partnerCodeChangeFixture.id}`;
const offerLastStep = (): void =>
  server.use(
    http.get(`*/api/backend/partner-code-changes/${partnerCodeChangeFixture.id}`, () =>
      HttpResponse.json({
        ...partnerCodeChangeFixture,
        viewer: { canWithdraw: false, decidableRole: ECompanyRole.Ceo, isKeptOffCeoStep: false },
      }),
    ),
  );
const CODE_CHANGED = {
  said: 'Đã duyệt bước Tổng giám đốc. Mã đổi thành DT00200',
  reminder: 'Nhớ đổi mã này bên MISA của Hoàn Long: DT00126 thành DT00200',
};

/** Row 5 of an import, which waits for a choice: every choice is answered as DT00131. */
const WAITING_ROW = {
  files: ['partner/use-partner-import-pending.ts'],
  route: `${PARTNERS}/import?tab=pending`,
  permissions: fin03Cells(EPermissionAction.Create),
};

/** Agrees in the question `title` asks. One that reads first is another dialog while it does. */
const agree = async (title: string, answer: string): Promise<void> => {
  const button = await waitFor(() =>
    within(screen.getByRole('dialog', { name: title })).getByRole('button', { name: answer }),
  );
  await userEvent.click(button);
};

const CONTACTS = 'DanhSachLienHe.xlsx';
/** A partner with files, whose writes the server answers with one of them. */
const FILES_OF_PARTNER = {
  route: PARTNER,
  permissions: fin03Cells(EPermissionAction.Update),
  serve: () =>
    server.use(
      http.get('*/api/backend/partners/:id/attachments', () =>
        HttpResponse.json(partnerAttachmentFixtures),
      ),
    ),
};

const SAVES: ILateSave[] = [
  ...FIN03_LEADS_AWAY.map(({ fill, save, ...row }) => ({
    ...row,
    send: async () => {
      await fill();
      await save();
    },
    ...(SAID_BY_FORM[row.name] ?? { said: '' }),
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
    ...WAITING_ROW,
    name: 'Dùng đối tác này, dòng chờ chọn',
    send: async () => press('Dùng đối tác này'),
    said: 'Đã dùng DT00131',
  },
  {
    ...WAITING_ROW,
    name: 'Không phải, thêm đối tác mới, dòng chờ chọn',
    send: async () => press('Không phải, thêm đối tác mới'),
    said: 'Đã thêm đối tác DT00131 từ dòng 5 của lượt nhập DanhBaDoiTac-MISA.xlsx',
  },
  {
    ...WAITING_ROW,
    name: 'Bỏ qua dòng chờ chọn',
    send: async () => {
      await press('Bỏ qua dòng này');
      const dialog = within(await screen.findByRole('dialog', { name: 'Bỏ qua dòng 5?' }));
      await userEvent.type(dialog.getByLabelText('Lý do'), 'Ngừng giao dịch');
      await userEvent.click(dialog.getByRole('button', { name: 'Bỏ qua dòng này' }));
    },
    said: 'Đã bỏ qua dòng 5 của lượt nhập DanhBaDoiTac-MISA.xlsx',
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
    name: 'Rút đề nghị đổi mã',
    files: ['partner/use-partner-code-change-commands.ts'],
    route: LAST_STEP,
    send: async () => {
      await press('Rút đề nghị');
      await agree('Rút đề nghị đổi mã DT00126 thành DT00200?', 'Rút đề nghị');
    },
    said: 'Đã rút đề nghị đổi mã DT00126 thành DT00200',
  },
  {
    name: 'Duyệt đổi mã',
    files: ['partner/use-partner-code-change-commands.ts'],
    route: CODE_CHANGE,
    send: async () => press('Duyệt'),
    said: 'Đã duyệt bước kế toán trưởng. Yêu cầu chuyển sang Tổng giám đốc Hoàn Long',
  },
  {
    name: 'Duyệt đổi mã, bước cuối',
    files: ['partner/use-partner-code-change-commands.ts'],
    route: LAST_STEP,
    serve: offerLastStep,
    send: async () => press('Duyệt'),
    ...CODE_CHANGED,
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
      await userEvent.type(dialog.getByLabelText('Chủ tài khoản'), 'An Phat Paper');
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
      await pressInRow(/Vietcombank/, /^Sửa/);
      await agree('Sửa tài khoản', 'Lưu');
    },
    said: 'Đã lưu tài khoản Vietcombank, số cuối 7890',
  },
  {
    name: 'Ngừng dùng tài khoản',
    files: ['partner/components/deactivate-partner-bank-account-dialog.tsx'],
    route: PARTNER,
    permissions: fin03Cells(EPermissionAction.Update, EPermissionAction.Delete),
    // The page goes before the accounts could be read again: they still tell which one is next.
    serve: () =>
      server.use(
        http.get('*/api/backend/partners/:id/bank-accounts', () =>
          HttpResponse.json([
            partnerBankAccountFixture,
            {
              ...partnerBankAccountFixture,
              id: 'pba-2',
              bank: { ...bankFixture, id: 'bk-2', shortName: 'Techcombank' },
              accountNo: '19034567894999',
              isDefault: false,
            },
          ]),
        ),
      ),
    send: async () => {
      await pressInRow(/Vietcombank/, /^Ngừng dùng/);
      await agree('Ngừng dùng tài khoản Vietcombank, số cuối 7890?', 'Ngừng dùng');
    },
    said: 'Đã ngừng dùng tài khoản Vietcombank, số cuối 7890',
    reminder: 'Tài khoản mặc định chuyển sang Techcombank, số cuối 4999',
  },
  {
    name: 'Dùng lại tài khoản',
    files: ['partner/use-partner-bank-account-change.ts'],
    route: PARTNER,
    permissions: fin03Cells(EPermissionAction.Update, EPermissionAction.Delete),
    serve: () =>
      server.use(
        http.get('*/api/backend/partners/:id/bank-accounts', () =>
          HttpResponse.json([{ ...partnerBankAccountFixture, isActive: false, isDefault: false }]),
        ),
      ),
    send: async () => pressInRow(/Vietcombank/, /^Dùng lại/),
    said: 'Đã dùng lại tài khoản Vietcombank, số cuối 7890',
  },
  {
    name: 'Xóa tài khoản',
    files: ['partner/components/delete-partner-bank-account-dialog.tsx'],
    route: PARTNER,
    permissions: fin03Cells(EPermissionAction.Update, EPermissionAction.Delete),
    send: async () => {
      await pressInRow(/Vietcombank/, /^Xóa/);
      await agree('Xóa tài khoản Vietcombank, số cuối 7890?', 'Xóa');
    },
    said: 'Đã xóa tài khoản Vietcombank, số cuối 7890',
  },
  {
    name: 'Xóa tên gọi khác',
    files: ['partner/components/remove-partner-alias-dialog.tsx'],
    route: PARTNER,
    permissions: fin03Cells(EPermissionAction.Update),
    serve: () =>
      server.use(
        http.get('*/api/backend/partners/:id/aliases', () =>
          HttpResponse.json(partnerAliasFixtures),
        ),
      ),
    send: async () => {
      await press('Xóa tên gọi khác Cty Thiết bị An Phú');
      await agree('Xóa tên gọi khác Cty Thiết bị An Phú?', 'Xóa');
    },
    said: 'Đã xóa tên gọi khác Cty Thiết bị An Phú',
  },
  {
    name: 'Xóa mã cũ',
    files: ['partner/components/remove-partner-old-code-dialog.tsx'],
    route: PARTNER,
    permissions: fin03Cells(EPermissionAction.Update),
    serve: () =>
      server.use(
        http.get('*/api/backend/partners/:id/provenance', () =>
          HttpResponse.json({ importedFrom: null, oldCodes: [partnerImportedCodeFixture] }),
        ),
      ),
    send: async () => {
      await press('Xóa mã cũ DT00131');
      await agree('Xóa mã cũ DT00131?', 'Xóa');
    },
    said: 'Đã xóa mã cũ DT00131',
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
  {
    ...FILES_OF_PARTNER,
    name: 'Sửa thông tin tệp',
    files: ['partner/use-partner-attachment-form.ts'],
    send: async () => {
      await press(`Sửa thông tin tệp ${CONTACTS}`);
      await userEvent.type(await screen.findByLabelText('Ghi chú'), 'Danh bạ người liên hệ');
      await press('Lưu');
    },
    said: 'Đã lưu thông tin tệp',
  },
  {
    ...FILES_OF_PARTNER,
    name: 'Gỡ tệp',
    files: ['partner/components/remove-partner-attachment-dialog.tsx'],
    send: async () => {
      await press(`Gỡ tệp ${CONTACTS}`);
      await agree('Gỡ tệp khỏi đối tác', 'Gỡ');
    },
    said: 'Đã gỡ tệp khỏi đối tác',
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

const expectTold = async ({ said, reminder }: Pick<ILateSave, 'said' | 'reminder'>) => {
  const toast = (await screen.findByText(said)).closest('[role="status"]');
  expect(toast).toHaveTextContent(reminder ? `${said}${reminder}` : said);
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

    await expectTold(row);
    expect(router.state.location.pathname).toBe(CATALOGS);
    expect(held).toHaveLength(1);
  });

  // Two files, two requests each: the sending goes on after the first one is answered.
  it('Thêm tệp: sends every file, and tells how many went through', async () => {
    const { held, answer } = holdWrites();
    const { router } = renderFin02App({
      routes,
      route: PARTNER,
      history: [CATALOGS],
      permissions: fin03Cells(EPermissionAction.Update),
    });
    await press('Thêm tệp');
    await userEvent.upload(screen.getByLabelText('Chọn tệp', { selector: 'input' }), [
      new File(['a'], 'GiayPhepKD.pdf'),
      new File(['bb'], 'HopDongKhung.pdf'),
    ]);
    await press('Tải lên');
    await waitFor(() => expect(held).toHaveLength(1));
    const page = screen.getByRole('heading', { level: 1 });

    await leave(async () => router.navigate(-1));
    await waitFor(() => expect(page).not.toBeInTheDocument());
    answer();

    await expectTold({ said: 'Đã đính kèm 2 tệp' });
    expect(held).toHaveLength(4);
    expect(router.state.location.pathname).toBe(CATALOGS);
  });

  // The question about a copy waits in the middle of the sending: nobody is left to answer it.
  it('Thêm tệp: left at the question about a copy, leaves that file out and sends the next', async () => {
    const { router } = renderFin02App({
      routes,
      route: PARTNER,
      history: [CATALOGS],
      permissions: fin03Cells(EPermissionAction.Update),
    });
    let uploadCount = 0;
    const attached: unknown[] = [];
    server.use(
      http.post('*/api/backend/partners/attachments/upload', () => {
        uploadCount += 1;
        // The first file is a copy of one the store has; the next is left to the common handler.
        return uploadCount === 1
          ? HttpResponse.json(duplicatePartnerFileFixture, { status: 201 })
          : undefined;
      }),
      http.post('*/api/backend/partners/:id/attachments', async ({ request }) => {
        attached.push(await request.clone().json());
      }),
    );
    await press('Thêm tệp');
    await userEvent.upload(screen.getByLabelText('Chọn tệp', { selector: 'input' }), [
      new File(['a'], 'HD-0001234-ban-sao.pdf'),
      new File(['bb'], 'HopDongKhung.pdf'),
    ]);
    await press('Tải lên');
    expect(
      await screen.findByRole('dialog', { name: 'Tệp đã có trong kho tệp' }),
    ).toBeInTheDocument();
    const page = screen.getByRole('heading', { level: 1 });

    await leave(async () => router.navigate(-1));
    await waitFor(() => expect(page).not.toBeInTheDocument());

    await expectTold({ said: 'Đã đính kèm 1 tệp. 1 tệp không tải được' });
    expect([uploadCount, attached.length]).toEqual([2, 1]);
    expect(router.state.location.pathname).toBe(CATALOGS);
  });

  // The card goes once it decided, and the question with it: the user leaves without a word.
  it.each<Pick<ILateSave, 'name' | 'route' | 'serve' | 'send' | 'said' | 'reminder'>>([
    { name: 'Xác nhận gộp', route: MERGE, send: confirmMerge, ...MERGED },
    {
      name: 'Từ chối đề xuất gộp',
      route: MERGE,
      send: async () => {
        await userEvent.type(await screen.findByLabelText(CODE_TO_CONFIRM), 'DT00131');
        await press('Không phải một đối tượng');
        await userEvent.type(screen.getByLabelText('Lý do'), 'Hai công ty khác nhau');
        await press('Từ chối đề xuất');
      },
      ...REJECTED,
    },
    {
      name: 'Duyệt đổi mã, bước cuối',
      route: LAST_STEP,
      serve: offerLastStep,
      send: async () => {
        await userEvent.type(await screen.findByLabelText('Lý do'), 'Khớp hợp đồng');
        await press('Duyệt');
      },
      ...CODE_CHANGED,
    },
  ])('$name: tells it while the user is asked about leaving, then lets them go', async (row) => {
    // The frame of an accountant has no list of requests to read again before the page is told.
    server.use(
      http.get('*/api/backend/me/approver-status', () =>
        HttpResponse.json({ showsPendingApprovals: false }),
      ),
    );
    const { held, answer } = holdWrites();
    row.serve?.();
    const { router } = renderFin02App({
      routes,
      route: row.route,
      history: [CATALOGS],
      permissions: fin03Cells(),
    });
    await row.send();
    await waitFor(() => expect(held).toHaveLength(1));

    await act(async () => router.navigate(-1));
    expect(await screen.findByRole('dialog', { name: LEAVE })).toBeInTheDocument();
    answer();

    await expectTold(row);
    await waitFor(() => expect(router.state.location.pathname).toBe(CATALOGS));
    expect(screen.queryByRole('dialog', { name: LEAVE })).not.toBeInTheDocument();
  });
});

describe('a card that decides, left with something typed in it (MSG-CHUNG-37)', () => {
  it.each([
    {
      name: 'the code that confirms a merge',
      route: MERGE,
      box: CODE_TO_CONFIRM,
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

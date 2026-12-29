import { EPermissionAction } from '@finny/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { answerReads } from './fin02-backend';
import { chooseInRow, press, typeIn } from './fin02-forms';
import {
  partnerCodeChangeFixture,
  partnerDuplicateSuggestionFixtures,
  partnerFixture,
  partnerPageFixture,
} from './msw/fixtures';
import {
  partnerMergeSuggestionFixture,
  partnerMergeSuggestionPageFixture,
} from './msw/partner-merge-fixtures';
import { server } from './msw/server';
import { fin03Cells } from './session';

import type { IAppForm, IAppScreen, ILeadsAway } from './app-tables';

const { Create, Update, Delete } = EPermissionAction;

const PARTNERS = '/catalogs/partners';
const PARTNER = `${PARTNERS}/${partnerFixture.id}`;

/** Every cell of FIN-03 a screen of the directory asks about. */
export const FIN03_CELLS = fin03Cells(Create, Update, Delete);

/** Types in a field of the page. */
const type = async (label: string, text: string): Promise<void> =>
  userEvent.type(await screen.findByLabelText(label), text);

/** Fills "Thêm đối tác" with what "Lưu" needs, and an address `partnerFixture` lacks. */
export const fillNewPartner = async (): Promise<void> => {
  await type('Tên đối tác', 'Minh An');
  await type('Mã số thuế', '0101234567');
  await type('Địa chỉ', '12 Láng Hạ');
  await userEvent.click(screen.getByLabelText('Là nhà cung cấp'));
};

/** The partners the server finds alike when "Lưu" of a new one is pressed. */
const serveAlike = (alike: typeof partnerDuplicateSuggestionFixtures) => (): void =>
  server.use(
    http.post('*/api/backend/partners/duplicate-suggestions', () => HttpResponse.json(alike)),
  );

const NEW_PARTNER = {
  files: ['partner/components/create-partner-form.tsx'],
  route: `${PARTNERS}/new`,
  permissions: FIN03_CELLS,
  serve: serveAlike(partnerDuplicateSuggestionFixtures),
  lands: PARTNER,
};

/** The lists of FIN-03 (TC-01 R15, TC-04 R14). */
export const FIN03_SCREENS: IAppScreen[] = [
  {
    name: 'Danh bạ đối tác',
    files: ['partner/components/partner-list.tsx'],
    route: PARTNERS,
    permissions: FIN03_CELLS,
    serve: () => answerReads({ '/partners': partnerPageFixture }),
    reads: ['/partners'],
    shows: 'KH0001',
  },
  {
    name: 'Đề xuất gộp',
    files: ['partner/components/partner-merge-suggestion-list.tsx'],
    route: `${PARTNERS}/merge-suggestions`,
    permissions: FIN03_CELLS,
    serve: () => answerReads({ '/partner-merge-suggestions': partnerMergeSuggestionPageFixture }),
    reads: ['/partner-merge-suggestions'],
    shows: new RegExp(partnerMergeSuggestionFixture.first.partner.code),
  },
];

/** Another partner than the one of the page, to pair with it. */
const OTHER_PARTNER = { ...partnerFixture, id: 'pt-125', code: 'DT00125', name: 'Vật tư Minh An' };

const serveOtherPartner = (): void =>
  server.use(
    http.get('*/api/backend/partners', () =>
      HttpResponse.json({
        items: [OTHER_PARTNER],
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      }),
    ),
  );

const pickOtherPartner = async (form: HTMLElement): Promise<void> => {
  await userEvent.type(within(form).getByRole('combobox'), 'minh an');
  await userEvent.click(await screen.findByRole('option', { name: /DT00125/ }));
};

const typeNewCode = typeIn('Mã mới', 'DT00200');

/** Every dialog of FIN-03 with a form (TC-02 H09, TC-04 H16, TC-05 H14). */
export const FIN03_FORMS: IAppForm[] = [
  {
    name: 'Thêm tài khoản ngân hàng',
    files: ['partner/components/add-partner-bank-account-dialog.tsx'],
    open: async () => press('Thêm tài khoản'),
    change: typeIn('Số tài khoản'),
  },
  {
    name: 'Sửa tài khoản ngân hàng',
    files: ['partner/components/edit-partner-bank-account-dialog.tsx'],
    open: async () => chooseInRow(/Vietcombank/, 'Sửa'),
    change: typeIn('Chủ tài khoản'),
  },
  {
    name: 'Đổi mã đối tác',
    files: ['partner/use-partner-code-change-form.ts'],
    open: async () => press('Đổi mã'),
    change: typeNewCode,
  },
  {
    name: 'Đề xuất gộp',
    files: ['partner/components/partner-merge-suggest-dialog.tsx'],
    serve: serveOtherPartner,
    open: async () => press('Đề xuất gộp'),
    change: pickOtherPartner,
  },
].map((row) => ({ ...row, route: PARTNER, permissions: FIN03_CELLS }));

const openPartnerForm = async (name: string): Promise<HTMLElement> => {
  await press(name);
  return screen.findByRole('dialog');
};

/** Every form of FIN-03 whose save opens another page (TC-01 H15). */
export const FIN03_LEADS_AWAY: ILeadsAway[] = [
  {
    ...NEW_PARTNER,
    name: 'Thêm đối tác',
    serve: serveAlike([]),
    fill: fillNewPartner,
    save: async () => press('Lưu'),
  },
  {
    ...NEW_PARTNER,
    name: 'Thêm đối tác, "Dùng đối tác này"',
    // Lacks nothing that was typed: nothing is asked about it.
    serve: () => {
      NEW_PARTNER.serve();
      server.use(
        http.post('*/api/backend/partners/:id/aliases', () =>
          HttpResponse.json({ ...partnerFixture, address: '1 Tràng Tiền' }),
        ),
      );
    },
    fill: async () => {
      await fillNewPartner();
      await press('Lưu');
    },
    save: async () => press('Dùng đối tác này'),
  },
  ...['Bổ sung', 'Bỏ qua'].map((answer) => ({
    ...NEW_PARTNER,
    name: `Thêm đối tác, "Dùng đối tác này" rồi "${answer}"`,
    fill: async (): Promise<void> => {
      await fillNewPartner();
      await press('Lưu');
      await press('Dùng đối tác này');
    },
    save: async () => press(answer),
  })),
  {
    name: 'Sửa đối tác',
    files: ['partner/components/edit-partner-form.tsx'],
    route: `${PARTNER}/edit`,
    permissions: FIN03_CELLS,
    fill: async () => type('Tên đối tác', ' mới'),
    save: async () => press('Lưu'),
    lands: PARTNER,
  },
  {
    name: 'Đổi mã đối tác',
    files: ['partner/use-partner-code-change-form.ts'],
    route: PARTNER,
    permissions: FIN03_CELLS,
    fill: async () => {
      const form = await openPartnerForm('Đổi mã');
      await typeNewCode(form);
      await typeIn('Lý do', 'Thống nhất mã')(form);
    },
    save: async () => press('Gửi duyệt'),
    lands: `${PARTNERS}/code-changes/${partnerCodeChangeFixture.id}`,
  },
  {
    name: 'Đề xuất gộp',
    files: ['partner/components/partner-merge-suggest-dialog.tsx'],
    route: PARTNER,
    permissions: FIN03_CELLS,
    serve: serveOtherPartner,
    fill: async () => pickOtherPartner(await openPartnerForm('Đề xuất gộp')),
    save: async () => press('Tạo đề xuất'),
    lands: `${PARTNERS}/merge-suggestions/${partnerMergeSuggestionFixture.id}`,
  },
];

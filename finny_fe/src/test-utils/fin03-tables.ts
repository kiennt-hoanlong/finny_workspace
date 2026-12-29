import { EPermissionAction } from '@finny/shared';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { press } from './fin02-forms';
import { partnerDuplicateSuggestionFixtures, partnerFixture } from './msw/fixtures';
import { server } from './msw/server';
import { fin03Cells } from './session';

import type { ILeadsAway } from './app-tables';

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
];

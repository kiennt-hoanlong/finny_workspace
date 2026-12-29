import { EPermissionAction } from '@finny/shared';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { press } from './fin02-forms';
import { partnerFixture } from './msw/fixtures';
import { server } from './msw/server';
import { fin03Cells } from './session';

import type { ILeadsAway } from './app-tables';

const PARTNERS = '/catalogs/partners';
const PARTNER = `${PARTNERS}/${partnerFixture.id}`;

/** Fills "Thêm đối tác" in with a supplier the schema accepts. */
export const fillNewPartner = async (): Promise<void> => {
  await userEvent.type(await screen.findByLabelText('Tên đối tác'), 'Minh An');
  await userEvent.type(screen.getByLabelText('Mã số thuế'), '0101234567');
  await userEvent.click(screen.getByLabelText('Là nhà cung cấp'));
};

/** Every form of the partner directory (FIN-03) whose save opens another page. */
export const FIN03_LEADS_AWAY: ILeadsAway[] = [
  {
    name: 'Thêm đối tác',
    files: ['partner/components/create-partner-form.tsx'],
    route: `${PARTNERS}/new`,
    permissions: fin03Cells(EPermissionAction.Create),
    serve: () =>
      server.use(
        http.post('*/api/backend/partners/duplicate-suggestions', () => HttpResponse.json([])),
      ),
    fill: fillNewPartner,
    save: async () => press('Lưu'),
    lands: PARTNER,
  },
  {
    name: 'Sửa đối tác',
    files: ['partner/components/edit-partner-form.tsx'],
    route: `${PARTNER}/edit`,
    permissions: fin03Cells(EPermissionAction.Update),
    fill: async () => userEvent.type(await screen.findByLabelText('Địa chỉ'), ' số 9'),
    save: async () => press('Lưu'),
    lands: PARTNER,
  },
];

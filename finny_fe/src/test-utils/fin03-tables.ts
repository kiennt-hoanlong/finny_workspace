import { EPermissionAction } from '@finny/shared';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { press } from './fin02-forms';
import { partnerFixture } from './msw/fixtures';
import { partnerMergeFixtures } from './msw/partner-detail-fixtures';
import { partnerMergeSuggestionFixture } from './msw/partner-merge-fixtures';
import { server } from './msw/server';
import { fin03Cells } from './session';

import type { ILeadsAway } from './app-tables';

const PARTNERS = '/catalogs/partners';
const PARTNER = `${PARTNERS}/${partnerFixture.id}`;
const MERGE_SUGGESTIONS = `${PARTNERS}/merge-suggestions`;

/** Fills "Thêm đối tác" in with a supplier the schema accepts. */
export const fillNewPartner = async (): Promise<void> => {
  await userEvent.type(await screen.findByLabelText('Tên đối tác'), 'Minh An');
  await userEvent.type(screen.getByLabelText('Mã số thuế'), '0101234567');
  await userEvent.click(screen.getByLabelText('Là nhà cung cấp'));
};

/** Types the code of the partner merged away in the card of the compare page. */
const typeMergedCode = async (): Promise<void> =>
  userEvent.type(await screen.findByLabelText('Gõ mã đối tác bị gộp để xác nhận'), 'DT00131');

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
  {
    name: 'Xác nhận gộp',
    files: ['partner/use-partner-merge-decision.ts'],
    route: `${MERGE_SUGGESTIONS}/${partnerMergeSuggestionFixture.id}`,
    permissions: fin03Cells(),
    serve: () =>
      server.use(
        http.get('*/api/backend/partners/:id/merges', () =>
          HttpResponse.json(partnerMergeFixtures),
        ),
      ),
    fill: typeMergedCode,
    save: async () => press('Xác nhận gộp'),
    lands: `${PARTNERS}/${partnerMergeSuggestionFixture.suggestedKeepId}`,
    focuses: 'Lịch sử gộp',
  },
  {
    // The dialog leads away from the card under it, with a code typed to merge the pair.
    name: 'Từ chối đề xuất gộp',
    files: ['partner/components/partner-merge-confirm-card.tsx'],
    route: `${MERGE_SUGGESTIONS}/${partnerMergeSuggestionFixture.id}`,
    permissions: fin03Cells(),
    fill: async () => {
      await typeMergedCode();
      await press('Không phải một đối tượng');
      await userEvent.type(screen.getByLabelText('Lý do'), 'Hai công ty khác nhau');
    },
    save: async () => press('Từ chối đề xuất'),
    lands: MERGE_SUGGESTIONS,
  },
];

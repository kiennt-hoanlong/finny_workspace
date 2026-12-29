import {
  composePermissionCode,
  EAuditModule,
  EPartnerStatus,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { sessionOptions } from '@/features/auth';
import {
  hoanLongFixture,
  partnerMergeSuggestionFixture,
  renderWithProviders,
  server,
  sessionUserFixture,
  stubViewportWidth,
} from '@/test-utils';

import { PartnerDetailPage } from './partner-detail-page';
import { RouteError } from './route-error';

import type { IPartner } from '@finny/shared';

import type { TAuthUser } from '@/features/auth';

const VIEW = composePermissionCode(EAuditModule.Fin03, EPermissionAction.View);
const CREATE = composePermissionCode(EAuditModule.Fin03, EPermissionAction.Create);
const UPDATE = composePermissionCode(EAuditModule.Fin03, EPermissionAction.Update);

/** DT00131 "Cty Minh An", the first partner of design 4.9 Bước 2. */
const minhAn = partnerMergeSuggestionFixture.first.partner;
const SUGGEST = 'Đề xuất gộp';
const DIALOG = 'Đề xuất gộp DT00131 Cty Minh An';

interface IPageSetup {
  permissions?: string[];
  activeCompany?: TAuthUser['activeCompany'];
  partner?: IPartner;
}

/**
 * The page of DT00131 once the partner and the session are read: what it offers is settled. By
 * default the user may view, create and update partners in Hoàn Long, which is active.
 */
const openPage = async ({
  permissions = [VIEW, CREATE, UPDATE],
  activeCompany = hoanLongFixture,
  partner = minhAn,
}: IPageSetup = {}) => {
  const user: TAuthUser = { ...sessionUserFixture, permissions, activeCompany };
  server.use(
    http.get('*/api/backend/auth/me', () => HttpResponse.json(user)),
    http.get('*/partners/:id', () => HttpResponse.json(partner)),
  );
  const result = renderWithProviders(
    <Routes>
      <Route element={<PartnerDetailPage />} path="catalogs/partners/:id" />
    </Routes>,
    { route: `/catalogs/partners/${partner.id}`, locale: 'vi', errorElement: <RouteError /> },
  );
  await screen.findByRole('heading', { level: 1, name: `${partner.code} ${partner.name}` });
  await result.queryClient.query(sessionOptions);
  await waitFor(() => expect(result.queryClient.isFetching()).toBe(0));
  return result;
};

const getMenuItemNames = (): (string | null)[] =>
  screen.getAllByRole('menuitem').map((item) => item.textContent);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('"Đề xuất gộp" on the partner page (design 4.9 Bước 2)', () => {
  it('is a button after "Sửa" on a desktop, which opens the dialog (S2-T13)', async () => {
    stubViewportWidth(1440);
    await openPage();

    const edit = screen.getByRole('link', { name: 'Sửa' });
    const suggest = screen.getByRole('button', { name: SUGGEST });
    expect(edit.compareDocumentPosition(suggest)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await userEvent.click(suggest);

    const dialog = screen.getByRole('dialog', { name: DIALOG });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('is an item of "Thao tác khác" below a desktop, which opens the dialog (S2-T14)', async () => {
    stubViewportWidth(768);
    await openPage();

    expect(screen.queryByRole('button', { name: SUGGEST })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Thao tác khác' }));
    // In the order of design 4.3.
    expect(getMenuItemNames()).toEqual(['Sửa', 'Đổi mã', SUGGEST]);
    await userEvent.click(screen.getByRole('menuitem', { name: SUGGEST }));

    expect(await screen.findByRole('dialog', { name: DIALOG })).toBeInTheDocument();
  });

  it('closes the dialog once the right goes away, and leaves it closed when it comes back', async () => {
    stubViewportWidth(1440);
    const { queryClient } = await openPage();
    await userEvent.click(screen.getByRole('button', { name: SUGGEST }));
    expect(screen.getByRole('dialog', { name: DIALOG })).toBeInTheDocument();

    // The working company was deactivated, then active again.
    queryClient.setQueryData(sessionOptions.queryKey, (user) =>
      user ? { ...user, activeCompany: { ...hoanLongFixture, isActive: false } } : user,
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    queryClient.setQueryData(sessionOptions.queryKey, (user) =>
      user ? { ...user, activeCompany: hoanLongFixture } : user,
    );

    expect(await screen.findByRole('button', { name: SUGGEST })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  describe('is not offered (S2-T15 to S2-T17)', () => {
    it('to a user who may update partners and not create them, on a desktop', async () => {
      stubViewportWidth(1440);
      await openPage({ permissions: [VIEW, UPDATE] });

      expect(screen.getByRole('link', { name: 'Sửa' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: SUGGEST })).not.toBeInTheDocument();
    });

    it('to a user who may update partners and not create them, in "Thao tác khác"', async () => {
      stubViewportWidth(768);
      await openPage({ permissions: [VIEW, UPDATE] });

      await userEvent.click(screen.getByRole('button', { name: 'Thao tác khác' }));

      expect(getMenuItemNames()).not.toContain(SUGGEST);
    });

    it.each([
      { who: 'to a user who may only view partners', setup: { permissions: [VIEW] } },
      {
        who: 'while the working company is inactive',
        setup: { activeCompany: { ...hoanLongFixture, isActive: false } },
      },
    ])('$who, who is offered nothing at all', async ({ setup }) => {
      stubViewportWidth(768);
      await openPage(setup);

      expect(screen.queryByRole('link', { name: 'Sửa' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Thao tác khác' })).not.toBeInTheDocument();
    });

    it.each([1440, 768])('for a merged partner, at %ipx', async (width) => {
      stubViewportWidth(width);
      await openPage({
        partner: {
          ...minhAn,
          status: EPartnerStatus.Merged,
          mergedInto: { id: 'pt-125', code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' },
        },
      });

      expect(
        screen.getByRole('link', { name: 'Mở DT00125 Công ty TNHH Vật tư Minh An' }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: SUGGEST })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Thao tác khác' })).not.toBeInTheDocument();
    });
  });
});

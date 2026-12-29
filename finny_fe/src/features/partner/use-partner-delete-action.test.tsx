import {
  EApiErrorCode,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  EPartnerStatus,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { Can } from '@/features/access';
import {
  fin03Cells,
  hoanLongFixture,
  partnerFixture,
  partnerMergedFixture,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { DeletePartnerDialog } from './components/delete-partner-dialog';
import { PartnerDeleteBlockedNotice } from './components/partner-delete-blocked-notice';
import { PartnerDetailHeader } from './components/partner-detail-header';
import { usePartnerQuery } from './hooks';
import { partnerKeys } from './queries';
import { usePartnerDeleteAction } from './use-partner-delete-action';

import type { IPartner } from '@finny/shared';

stubModalDialogs();

const PARTNER_ROUTE = '/catalogs/partners/pt-1';

/** Once it shows, the session has loaded: every set of cells here holds View. */
const SessionLoaded = () => (
  <Can action={EPermissionAction.View} module={EAuditModule.Fin03}>
    <p>signed in</p>
  </Can>
);

/** "Xóa" as the partner page wires it: the title row, the notice of 3a and 3b, and the question. */
const DeleteOnPage = ({ partner }: { partner: IPartner }) => {
  const deletion = usePartnerDeleteAction(partner);

  return (
    <>
      <PartnerDetailHeader actions={deletion.actions} partner={partner} />
      {deletion.block ? <PartnerDeleteBlockedNotice block={deletion.block} /> : null}
      {deletion.isDialogOpen ? (
        <DeletePartnerDialog
          code={partner.code}
          error={deletion.error}
          isConfirmDisabled={deletion.isConfirmDisabled}
          isPending={deletion.isDeleting}
          onCancel={deletion.closeDialog}
          onConfirm={deletion.remove}
        />
      ) : null}
    </>
  );
};

/** Reads the partner as the page does, so that what the server says of it next shows. */
const PartnerPage = () => {
  const { data: partner } = usePartnerQuery('pt-1');
  return (
    <>
      <SessionLoaded />
      {partner ? <DeleteOnPage partner={partner} /> : null}
    </>
  );
};

/** The actions the hook gives for `partner`, listed under its code. */
const ActionsOf = ({ partner }: { partner: IPartner }) => {
  const { actions } = usePartnerDeleteAction(partner);
  return (
    <ul aria-label={partner.code}>
      {actions.map((action) => (
        <li key={action.id}>{action.label}</li>
      ))}
    </ul>
  );
};

/** Answers the DELETE of the partner with `status` and `code`, keeping the ids it was sent. */
const failDeletion = (status: number, code: EApiErrorCode, mentions?: string[]): string[] => {
  const sent: string[] = [];
  server.use(
    http.delete('*/partners/:id', ({ params }) => {
      sent.push(String(params.id));
      return HttpResponse.json({ code, mentions }, { status });
    }),
  );
  return sent;
};

/** Counts the reads of the partner, which answer with `partner`. */
const countReads = (partner: () => IPartner): { count: number } => {
  const reads = { count: 0 };
  server.use(
    http.get('*/partners/:id', () => {
      reads.count += 1;
      return HttpResponse.json(partner());
    }),
  );
  return reads;
};

const renderPage = (locale: 'en' | 'vi' = 'en') =>
  renderWithProviders(<PartnerPage />, { route: PARTNER_ROUTE, locale });

/** Presses "Xóa" in the title row, then the dialog's own "Xóa". */
const confirmDeletion = async (user: ReturnType<typeof userEvent.setup>, label = 'Delete') => {
  await user.click(await screen.findByRole('button', { name: label }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: label }));
};

describe('usePartnerDeleteAction', () => {
  beforeEach(() => {
    stubViewportWidth(1440);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('asks in the words of design 4.8, then deletes and leaves for the list (UC 4.8, step 3)', async () => {
    const user = userEvent.setup();
    signInWith(fin03Cells(EPermissionAction.Delete));
    const sent: string[] = [];
    server.use(
      http.delete('*/partners/:id', ({ params }) => {
        sent.push(String(params.id));
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { router } = renderPage('vi');

    await user.click(await screen.findByRole('button', { name: 'Xóa' }));
    const dialog = screen.getByRole('dialog', { name: 'Xóa đối tác NCC0001?' });
    expect(dialog).toHaveAccessibleDescription(
      'Tài khoản ngân hàng, thiết lập và tên gọi khác của đối tác bị xóa theo. ' +
        'Việc này không hoàn tác được',
    );
    expect(within(dialog).getByRole('button', { name: 'Không' })).toBeEnabled();
    expect(sent).toEqual([]);
    await user.click(within(dialog).getByRole('button', { name: 'Xóa' }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/catalogs/partners');
    });
    // "Back" does not lead to a page that no longer opens.
    expect(router.state.historyAction).toBe('REPLACE');
    expect(sent).toEqual(['pt-1']);
    expect(screen.getByText('Đã xóa đối tác NCC0001')).toBeVisible();
  });

  it('sends nothing when the answer is "Không"', async () => {
    const user = userEvent.setup();
    signInWith(fin03Cells(EPermissionAction.Delete));
    const sent = failDeletion(500, EApiErrorCode.Internal);
    const { router } = renderPage();

    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'No' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(sent).toEqual([]);
    expect(router.state.location.pathname).toBe(PARTNER_ROUTE);
  });

  it('waits for the deletion it sent', async () => {
    const user = userEvent.setup();
    signInWith(fin03Cells(EPermissionAction.Delete));
    let answer = (): void => undefined;
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.delete('*/partners/:id', async () => {
        await answered;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { router } = renderPage();

    await confirmDeletion(user);

    const dialog = screen.getByRole('dialog');
    expect(await within(dialog).findByRole('button', { name: 'Deleting…' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'No' })).toBeDisabled();
    answer();
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/catalogs/partners');
    });
  });

  it('keeps "Xóa" a button from a tablet up, and in "…" on a phone (design 4.3)', async () => {
    const user = userEvent.setup();
    signInWith(fin03Cells(EPermissionAction.Delete));
    stubViewportWidth(1024);
    const { unmount } = renderPage();

    expect(await screen.findByRole('button', { name: 'Delete' })).toBeInTheDocument();
    unmount();

    stubViewportWidth(375);
    renderPage();
    await screen.findByText('signed in');
    await user.click(await screen.findByRole('button', { name: 'More actions' }));

    expect(screen.getByRole('menuitem', { name: 'Delete' })).toBeInTheDocument();
  });

  it('offers "Xóa" only with the Delete cell, in an active working company (QT-19)', async () => {
    signInWith(fin03Cells(EPermissionAction.Create, EPermissionAction.Update));
    const { unmount } = renderWithProviders(
      <>
        <SessionLoaded />
        <ActionsOf partner={partnerFixture} />
      </>,
    );

    await screen.findByText('signed in');
    expect(
      within(screen.getByRole('list', { name: 'NCC0001' })).queryByRole('listitem'),
    ).toBeNull();
    unmount();

    signInWith(fin03Cells(EPermissionAction.Delete), { ...hoanLongFixture, isActive: false });
    renderWithProviders(
      <>
        <SessionLoaded />
        <ActionsOf partner={partnerFixture} />
      </>,
    );

    await screen.findByText('signed in');
    expect(
      within(screen.getByRole('list', { name: 'NCC0001' })).queryByRole('listitem'),
    ).toBeNull();
  });

  it('offers no "Xóa" for a merged partner, which no longer changes (UC 4.3, 1a)', async () => {
    signInWith(fin03Cells(EPermissionAction.Delete));
    renderWithProviders(
      <>
        <ActionsOf partner={{ ...partnerFixture, id: 'pt-2', code: 'NCC0002' }} />
        <ActionsOf partner={partnerMergedFixture} />
      </>,
    );

    expect(
      await within(screen.getByRole('list', { name: 'NCC0002' })).findByText('Delete'),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('list', { name: 'NCC0001' })).queryByRole('listitem'),
    ).toBeNull();
  });

  describe('when the server refuses', () => {
    it('shows 3b under the title row for a partner of a confirmed merge (UC 4.8, 3b)', async () => {
      const user = userEvent.setup();
      signInWith(fin03Cells(EPermissionAction.Delete));
      failDeletion(409, EApiErrorCode.PartnerInConfirmedMerge);
      const reads = countReads(() => partnerFixture);
      const { queryClient } = renderPage('vi');

      await confirmDeletion(user, 'Xóa');

      const notice = await screen.findByRole('alert');
      expect(notice).toHaveTextContent(
        'Đối tác đã tham gia một lần gộp đã xác nhận nên không xóa được',
      );
      expect(notice).toHaveTextContent('Hãy ngừng dùng đối tác này');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      // "Xóa" stays, as design 4.8 step 4 draws it; the partner is read again.
      expect(screen.getByRole('button', { name: 'Xóa' })).toBeInTheDocument();
      await waitFor(() => {
        expect(reads.count).toBe(2);
      });

      // Stopped, as 3b advises: the notice has said what it had to.
      queryClient.setQueryData(partnerKeys.detail('pt-1'), {
        ...partnerFixture,
        status: EPartnerStatus.Inactive,
      });
      await waitFor(() => {
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      });

      // Used again, it does not come back: nothing was refused since.
      queryClient.setQueryData(partnerKeys.detail('pt-1'), partnerFixture);
      expect(await screen.findByText('Đang dùng')).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it.each([
      [
        'a partner in use cannot be deleted (UC 4.8, 3a)',
        EApiErrorCode.PartnerHasEntries,
        ['1206'],
        'Đối tác đã được dùng nên không xóa được',
      ],
      [
        'the customer of a project cannot be deleted (UC 4.8, 3f)',
        EApiErrorCode.PartnerIsProjectCustomer,
        undefined,
        'Đối tác đang là khách hàng của dự án nên không xóa được',
      ],
    ])('says that %s', async (_case, code, mentions, sentence) => {
      const user = userEvent.setup();
      signInWith(fin03Cells(EPermissionAction.Delete));
      failDeletion(409, code, mentions);
      countReads(() => partnerFixture);
      renderPage('vi');

      await confirmDeletion(user, 'Xóa');

      const notice = await screen.findByRole('alert');
      expect(notice).toHaveTextContent(sentence);
      expect(notice).toHaveTextContent('Hãy ngừng dùng đối tác này');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('says a partner merged meanwhile is not deleted (3e), and reads it again', async () => {
      const user = userEvent.setup();
      signInWith(fin03Cells(EPermissionAction.Delete));
      failDeletion(409, EApiErrorCode.PartnerMerged, ['NCC0001', 'DT00125']);
      let partner = partnerFixture;
      countReads(() => partner);
      renderPage('vi');

      await user.click(await screen.findByRole('button', { name: 'Xóa' }));
      partner = partnerMergedFixture;
      const dialog = within(screen.getByRole('dialog'));
      await user.click(dialog.getByRole('button', { name: 'Xóa' }));

      expect(await dialog.findByRole('alert')).toHaveTextContent(
        'Đối tác NCC0001 đang ở trạng thái Đã gộp nên không xóa được. ' +
          'Hãy làm việc này ở đối tác giữ lại DT00125',
      );
      await user.click(dialog.getByRole('button', { name: 'Không' }));
      // The page has read it again: nothing is offered any more.
      expect(await screen.findByText('Đã gộp')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Xóa' })).not.toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('says who deleted the partner first (MSG-CHUNG-10)', async () => {
      const user = userEvent.setup();
      signInWith(fin03Cells(EPermissionAction.Delete));
      failDeletion(409, EApiErrorCode.RecordRemoved, [
        EAuditObjectType.Partner,
        'NCC0001',
        '',
        'Trần Thị Bình',
        ECompanyRole.Accountant,
        '2027-01-12T03:05:00.000Z',
      ]);
      const { router } = renderPage('vi');

      await confirmDeletion(user, 'Xóa');

      expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent(
        'Đối tác NCC0001 đã được Trần Thị Bình, Kế toán, xóa lúc 10:05 12/01/2027. ' +
          'Hãy tải lại trang',
      );
      expect(router.state.location.pathname).toBe(PARTNER_ROUTE);
    });

    it('takes a partner already gone as deleted, and leaves for the list', async () => {
      const user = userEvent.setup();
      signInWith(fin03Cells(EPermissionAction.Delete));
      failDeletion(404, EApiErrorCode.NotFound);
      const { router } = renderPage();

      await confirmDeletion(user);

      await waitFor(() => {
        expect(router.state.location.pathname).toBe('/catalogs/partners');
      });
      expect(router.state.historyAction).toBe('REPLACE');
    });

    it('shows a refusal in the dialog in the common words, the dialog staying open', async () => {
      const user = userEvent.setup();
      signInWith(fin03Cells(EPermissionAction.Delete));
      // The cell was taken away after the session was read: its button still shows (QT-19).
      failDeletion(403, EApiErrorCode.PermissionDenied);
      const { router } = renderPage();

      await confirmDeletion(user);

      const dialog = screen.getByRole('dialog', { name: 'Delete partner NCC0001?' });
      const callout = await within(dialog).findByRole('alert');
      expect(callout).toHaveTextContent('The partner was not deleted');
      expect(callout).toHaveTextContent(
        'You do not have permission to do this. Contact your administrator',
      );
      expect(within(dialog).getByRole('button', { name: 'Delete' })).toBeEnabled();
      expect(router.state.location.pathname).toBe(PARTNER_ROUTE);
    });

    it('says 4a when the deletion failed on the way and was undone (UC 4.8, 4a)', async () => {
      const user = userEvent.setup();
      signInWith(fin03Cells(EPermissionAction.Delete));
      failDeletion(500, EApiErrorCode.Internal);
      renderPage('vi');

      await confirmDeletion(user, 'Xóa');

      const callout = await within(screen.getByRole('dialog')).findByRole('alert');
      expect(callout).toHaveTextContent('Chưa xóa được đối tác');
      expect(callout).toHaveTextContent('Xóa không thành công, dữ liệu chưa thay đổi. Hãy thử lại');
    });

    it('does not claim nothing changed after a timeout: the partner may be gone', async () => {
      const user = userEvent.setup();
      signInWith(fin03Cells(EPermissionAction.Delete));
      failDeletion(504, EApiErrorCode.UpstreamUnavailable);
      renderPage();

      await confirmDeletion(user);

      const callout = await within(screen.getByRole('dialog')).findByRole('alert');
      expect(callout).toHaveTextContent(
        'The server took too long to answer. Your action may have gone through',
      );
      expect(callout).not.toHaveTextContent('nothing changed');
    });

    it('asks again with no trace of the last failure', async () => {
      const user = userEvent.setup();
      signInWith(fin03Cells(EPermissionAction.Delete));
      failDeletion(403, EApiErrorCode.PermissionDenied);
      renderPage();

      await confirmDeletion(user);
      await within(screen.getByRole('dialog')).findByRole('alert');
      await user.click(screen.getByRole('button', { name: 'No' }));
      await user.click(screen.getByRole('button', { name: 'Delete' }));

      expect(within(screen.getByRole('dialog')).queryByRole('alert')).not.toBeInTheDocument();
    });
  });
});

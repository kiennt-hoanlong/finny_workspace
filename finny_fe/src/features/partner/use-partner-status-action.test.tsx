import { EApiErrorCode, EAuditModule, EPartnerStatus, EPermissionAction } from '@finny/shared';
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

import { DeactivatePartnerDialog } from './components/deactivate-partner-dialog';
import { PartnerDetailHeader } from './components/partner-detail-header';
import { PartnerInactiveNotice } from './components/partner-inactive-notice';
import { usePartnerQuery } from './hooks';
import { usePartnerStatusAction } from './use-partner-status-action';

import type { IPartner, IUpdatePartnerInput } from '@finny/shared';

stubModalDialogs();

const inactivePartner: IPartner = { ...partnerFixture, status: EPartnerStatus.Inactive };

/** Once it shows, the session has loaded: every set of cells here holds View. */
const SessionLoaded = () => (
  <Can action={EPermissionAction.View} module={EAuditModule.Fin03}>
    <p>signed in</p>
  </Can>
);

/** "Ngừng dùng" and "Dùng lại" as the partner page wires them. */
const StatusOnPage = ({ partner }: { partner: IPartner }) => {
  const status = usePartnerStatusAction(partner);

  return (
    <>
      <PartnerDetailHeader actions={status.actions} partner={partner} />
      {partner.status === EPartnerStatus.Inactive ? (
        <PartnerInactiveNotice activateError={status.activateError} />
      ) : null}
      {status.isDialogOpen ? (
        <DeactivatePartnerDialog
          code={partner.code}
          error={status.deactivateError}
          isPending={status.isDeactivating}
          onCancel={status.closeDialog}
          onConfirm={status.deactivate}
        />
      ) : null}
    </>
  );
};

/** Reads the partner as the page does, so that the status the server answers with shows. */
const PartnerPage = () => {
  const { data: partner } = usePartnerQuery('pt-1');
  return (
    <>
      <SessionLoaded />
      {partner ? <StatusOnPage partner={partner} /> : null}
    </>
  );
};

/** The actions the hook gives for `partner`, listed under its code. */
const ActionsOf = ({ partner }: { partner: IPartner }) => {
  const { actions } = usePartnerStatusAction(partner);
  return (
    <ul aria-label={partner.code}>
      {actions.map((action) => (
        <li key={action.id}>{action.label}</li>
      ))}
    </ul>
  );
};

/**
 * The partner as the server keeps it: a PATCH changes what it was sent and gives the partner a new
 * version, and the bodies are kept. As the backend, it refuses a PATCH that names another version
 * than the partner's (409 CHANGED_SINCE_READ). `refusal` answers every PATCH instead, until it is
 * cleared.
 */
const servePartner = (initial: IPartner) => {
  const state = {
    partner: initial,
    bodies: [] as IUpdatePartnerInput[],
    refusal: null as { status: number; code: EApiErrorCode } | null,
  };
  server.use(
    http.get('*/partners/:id', () => HttpResponse.json(state.partner)),
    http.patch('*/partners/:id', async ({ request }) => {
      const body = (await request.json()) as IUpdatePartnerInput;
      state.bodies.push(body);
      if (state.refusal) {
        return HttpResponse.json({ code: state.refusal.code }, { status: state.refusal.status });
      }
      const { expectedUpdatedAt, ...fields } = body;
      if (expectedUpdatedAt !== undefined && expectedUpdatedAt !== state.partner.updatedAt) {
        return HttpResponse.json({ code: EApiErrorCode.ChangedSinceRead }, { status: 409 });
      }
      const updatedAt = new Date(Date.parse(state.partner.updatedAt) + 60_000).toISOString();
      state.partner = { ...state.partner, ...fields, updatedAt };
      return HttpResponse.json(state.partner);
    }),
  );
  return state;
};

const renderPage = (locale: 'en' | 'vi' = 'en') =>
  renderWithProviders(<PartnerPage />, { route: '/catalogs/partners/pt-1', locale });

describe('usePartnerStatusAction', () => {
  beforeEach(() => {
    stubViewportWidth(1440);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('asks before stopping, in the words of UC 4.8, and sends the status with the version read', async () => {
    const user = userEvent.setup();
    signInWith(fin03Cells(EPermissionAction.Delete));
    const backend = servePartner(partnerFixture);
    renderPage('vi');

    await user.click(await screen.findByRole('button', { name: 'Ngừng dùng' }));
    const dialog = screen.getByRole('dialog', { name: 'Ngừng dùng NCC0001?' });
    expect(dialog).toHaveAccessibleDescription('Đối tác sẽ không chọn được trên chứng từ mới');
    expect(within(dialog).getByRole('button', { name: 'Không' })).toBeEnabled();
    expect(backend.bodies).toEqual([]);
    await user.click(within(dialog).getByRole('button', { name: 'Ngừng dùng' }));

    // Design 4.8 step 2: "Dùng lại" in the place of "Ngừng dùng", and the notice under the title.
    expect(await screen.findByRole('button', { name: 'Dùng lại' })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    const notice = screen.getByRole('status');
    expect(notice).toHaveTextContent('Đối tác đang Ngừng dùng');
    expect(notice).toHaveTextContent(
      'Không chọn được trên chứng từ mới. Chứng từ đã có giữ nguyên; bấm Dùng lại để chọn lại được.',
    );
    // The Update cell is not held: the body holds the status and the version of the partner the
    // page read, which needs no cell. Any other field would be refused.
    expect(backend.bodies).toEqual([
      { status: EPartnerStatus.Inactive, expectedUpdatedAt: partnerFixture.updatedAt },
    ]);
  });

  it('uses a partner again at once, with no question (UC 4.8, step 2)', async () => {
    const user = userEvent.setup();
    signInWith(fin03Cells(EPermissionAction.Delete));
    const backend = servePartner(inactivePartner);
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Use again' }));

    expect(await screen.findByRole('button', { name: 'Stop using' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('This partner is not in use')).not.toBeInTheDocument();
    expect(backend.bodies).toEqual([
      { status: EPartnerStatus.Active, expectedUpdatedAt: inactivePartner.updatedAt },
    ]);
  });

  it('sends nothing when the answer is "Không"', async () => {
    const user = userEvent.setup();
    signInWith(fin03Cells(EPermissionAction.Delete));
    const backend = servePartner(partnerFixture);
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Stop using' }));
    await user.click(screen.getByRole('button', { name: 'No' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(backend.bodies).toEqual([]);
  });

  it('waits for "Dùng lại" before it can be pressed again', async () => {
    const user = userEvent.setup();
    signInWith(fin03Cells(EPermissionAction.Delete));
    let answer = (): void => undefined;
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.get('*/partners/:id', () => HttpResponse.json(inactivePartner)),
      http.patch('*/partners/:id', async () => {
        await answered;
        return HttpResponse.json(partnerFixture);
      }),
    );
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Use again' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Use again' })).toBeDisabled();
    });
    answer();
    expect(await screen.findByRole('button', { name: 'Stop using' })).toBeEnabled();
  });

  it('keeps the action a button from a tablet up (design 4.3)', async () => {
    signInWith(fin03Cells(EPermissionAction.Delete));
    servePartner(partnerFixture);
    stubViewportWidth(1024);
    renderPage();

    expect(await screen.findByRole('button', { name: 'Stop using' })).toBeInTheDocument();
  });

  it('offers neither without the Delete cell, nor in an inactive working company (QT-19)', async () => {
    signInWith(fin03Cells(EPermissionAction.Create, EPermissionAction.Update));
    const { unmount } = renderWithProviders(
      <>
        <SessionLoaded />
        <ActionsOf partner={partnerFixture} />
        <ActionsOf partner={{ ...inactivePartner, code: 'NCC0002' }} />
      </>,
    );

    await screen.findByText('signed in');
    expect(screen.queryAllByRole('listitem')).toEqual([]);
    unmount();

    signInWith(fin03Cells(EPermissionAction.Delete), { ...hoanLongFixture, isActive: false });
    renderWithProviders(
      <>
        <SessionLoaded />
        <ActionsOf partner={partnerFixture} />
      </>,
    );

    await screen.findByText('signed in');
    expect(screen.queryAllByRole('listitem')).toEqual([]);
  });

  it('offers nothing for a merged partner, which no longer changes (UC 4.3, 1a)', async () => {
    signInWith(fin03Cells(EPermissionAction.Delete));
    renderWithProviders(
      <>
        <ActionsOf partner={{ ...partnerFixture, code: 'NCC0002' }} />
        <ActionsOf partner={{ ...inactivePartner, code: 'NCC0003' }} />
        <ActionsOf partner={partnerMergedFixture} />
      </>,
    );

    expect(
      await within(screen.getByRole('list', { name: 'NCC0002' })).findByText('Stop using'),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('list', { name: 'NCC0003' })).getByText('Use again'),
    ).toBeVisible();
    expect(
      within(screen.getByRole('list', { name: 'NCC0001' })).queryByRole('listitem'),
    ).toBeNull();
  });

  describe('when the server refuses', () => {
    it('shows why "Ngừng dùng" failed in the dialog, which stays open', async () => {
      const user = userEvent.setup();
      signInWith(fin03Cells(EPermissionAction.Delete));
      const backend = servePartner(partnerFixture);
      // The cell was taken away after the session was read: its button still shows (QT-19).
      backend.refusal = { status: 403, code: EApiErrorCode.PermissionDenied };
      renderPage();

      await user.click(await screen.findByRole('button', { name: 'Stop using' }));
      const dialog = screen.getByRole('dialog');
      await user.click(within(dialog).getByRole('button', { name: 'Stop using' }));

      const callout = await within(dialog).findByRole('alert');
      expect(callout).toHaveTextContent('The status was not changed');
      expect(callout).toHaveTextContent(
        'You do not have permission to do this. Contact your administrator',
      );
      expect(within(dialog).getByRole('button', { name: 'Stop using' })).toBeEnabled();

      // Asked again, the dialog no longer shows the last failure.
      await user.click(within(dialog).getByRole('button', { name: 'No' }));
      await user.click(screen.getByRole('button', { name: 'Stop using' }));
      expect(within(screen.getByRole('dialog')).queryByRole('alert')).not.toBeInTheDocument();
    });

    it('shows why "Dùng lại" failed under the title row, above the notice', async () => {
      const user = userEvent.setup();
      signInWith(fin03Cells(EPermissionAction.Delete));
      const backend = servePartner(inactivePartner);
      backend.refusal = { status: 403, code: EApiErrorCode.PermissionDenied };
      renderPage('vi');

      await user.click(await screen.findByRole('button', { name: 'Dùng lại' }));

      const callout = await screen.findByRole('alert');
      expect(callout).toHaveTextContent('Chưa đổi được trạng thái');
      expect(callout).toHaveTextContent(
        'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
      );
      expect(callout.compareDocumentPosition(screen.getByRole('status'))).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
      expect(screen.getByRole('button', { name: 'Dùng lại' })).toBeEnabled();

      // A try that goes through clears it.
      backend.refusal = null;
      await user.click(screen.getByRole('button', { name: 'Dùng lại' }));
      expect(await screen.findByRole('button', { name: 'Ngừng dùng' })).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('says a partner merged meanwhile no longer changes, and reads it again', async () => {
      const user = userEvent.setup();
      signInWith(fin03Cells(EPermissionAction.Delete));
      const backend = servePartner(partnerFixture);
      renderPage();

      await user.click(await screen.findByRole('button', { name: 'Stop using' }));
      backend.partner = partnerMergedFixture;
      backend.refusal = { status: 409, code: EApiErrorCode.PartnerMerged };
      const dialog = screen.getByRole('dialog');
      await user.click(within(dialog).getByRole('button', { name: 'Stop using' }));

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        'This partner was merged into another one and can no longer change',
      );
      // Read again, the page shows it merged: no action is left behind the dialog.
      await waitFor(() => {
        expect(screen.getByText('Merged')).toBeInTheDocument();
      });
      expect(screen.queryByRole('link', { name: 'Edit' })).not.toBeInTheDocument();
    });

    it('says someone else saved the partner since the page read it (409), and reads it again', async () => {
      const user = userEvent.setup();
      signInWith(fin03Cells(EPermissionAction.Delete));
      const backend = servePartner(partnerFixture);
      renderPage('vi');

      await user.click(await screen.findByRole('button', { name: 'Ngừng dùng' }));
      // Someone else saves the partner while the question is open.
      backend.partner = {
        ...partnerFixture,
        name: 'Công ty CP Giấy An Phát',
        updatedAt: '2026-01-02T00:00:00.000Z',
      };
      const dialog = screen.getByRole('dialog');
      await user.click(within(dialog).getByRole('button', { name: 'Ngừng dùng' }));

      const callout = await within(dialog).findByRole('alert');
      expect(callout).toHaveTextContent('Chưa đổi được trạng thái');
      expect(callout).toHaveTextContent('Dữ liệu đã được người khác thay đổi. Hãy tải lại trang');
      expect(backend.bodies).toEqual([
        { status: EPartnerStatus.Inactive, expectedUpdatedAt: partnerFixture.updatedAt },
      ]);
      expect(backend.partner.status).toBe(EPartnerStatus.Active);
      // Nothing changed, and the page reads the partner again: it shows the other save.
      expect(
        await screen.findByRole('heading', { level: 1, name: 'NCC0001 Công ty CP Giấy An Phát' }),
      ).toBeInTheDocument();
    });
  });
});

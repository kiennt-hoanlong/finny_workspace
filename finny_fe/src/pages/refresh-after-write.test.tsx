import {
  composePermissionCode,
  EApprovalRequestStatus,
  EAuditModule,
  ECatalogStatus,
  EControlSettingKey,
  ENumberingChoiceStatus,
  ENumberResetCycle,
  EPermissionAction,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { sessionOptions } from '@/features/auth';
import {
  accountingLookupsFixture,
  journalEntryDetailFixture,
  makeAccount,
  makeApprovalRequest,
  makeCostType,
  makeExpenseGroup,
  makeExpenseItem,
  makeMisaAccount,
  makeProjectDetail,
  makeSubItem,
  makeVoucherType,
  postedJournalEntryDetailFixture,
  postedJournalEntryFixture,
  renderFin02App,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type { IControlSettings, INumberingScreen } from '@finny/shared';

/** As in the app (`makeQueryClient`): a screen left and opened again within a minute is not read. */
const STALE_TIME_MS = 60_000;

const { View, Create, Update, Delete, Post } = EPermissionAction;
const fin13Cells = [View, Create, Post].map((action) =>
  composePermissionCode(EAuditModule.Fin13, action),
);

/** The whole app, moved from screen to screen in one tab, as a user does. */
const openApp = (route: string, isApprovalParticipant = false) => {
  const { router, queryClient } = renderFin02App({
    routes,
    route,
    actions: [View, Create, Update, Delete],
    canViewLedger: true,
    isApprovalParticipant,
  });
  queryClient.setDefaultOptions({ queries: { retry: false, staleTime: STALE_TIME_MS } });
  return {
    goTo: async (path: string) => act(async () => router.navigate(path)),
    /** The cells of FIN-13 that write; call it once the first screen shows. */
    allowEntries: () => {
      act(() => {
        queryClient.setQueryData(
          sessionOptions.queryKey,
          (user) => user && { ...user, permissions: [...user.permissions, ...fin13Cells] },
        );
      });
    },
  };
};

const press = async (name: string, inside: HTMLElement = document.body) =>
  userEvent.click(within(inside).getByRole('button', { name }));

const retype = async (field: HTMLElement, text: string) => {
  await userEvent.clear(field);
  await userEvent.type(field, text);
};

const findRow = async (name: RegExp) => screen.findByRole('row', { name });

describe('a write, then another screen of the same tab', () => {
  beforeEach(() => {
    stubModalDialogs();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('US-04 H66 V12: a request rejected leaves no "Chờ xác nhận" on the parameters', async () => {
    const request = makeApprovalRequest();
    const parameter = {
      key: EControlSettingKey.PeriodLockDeadlineDay,
      value: 20,
      pending: { requestId: request.id, value: 15, canWithdraw: false },
      updatedAt: null,
    };
    const db: { settings: IControlSettings; status: EApprovalRequestStatus } = {
      settings: {
        parameters: [parameter],
        ceoOptions: [],
        requiresCeoConfirmation: true,
        canEditCeoOptions: false,
      },
      status: EApprovalRequestStatus.Pending,
    };
    server.use(
      http.get('*/api/backend/accounting-regulations', () => HttpResponse.json([])),
      http.get('*/api/backend/fiscal-years', () => HttpResponse.json([])),
      http.get('*/api/backend/control-settings', () => HttpResponse.json(db.settings)),
      http.get('*/api/backend/approvals', () =>
        HttpResponse.json([{ ...request, status: db.status }]),
      ),
      http.post('*/api/backend/approvals/:id/reject', () => {
        db.status = EApprovalRequestStatus.Rejected;
        db.settings = {
          ...db.settings,
          parameters: db.settings.parameters.map((one) => ({ ...one, pending: null })),
        };
        return HttpResponse.json({ ...request, status: db.status });
      }),
    );
    const { goTo } = openApp('/catalogs/accounting-policies?tab=choices', true);
    expect(await findRow(/Hạn khóa kỳ.*Chờ xác nhận/)).toBeInTheDocument();

    await goTo('/system/ceo-approvals');
    await userEvent.click(await findRow(/VCB-HL/));
    await userEvent.type(await screen.findByLabelText(/Ý kiến/), 'Giữ hạn cũ');
    await press('Từ chối');
    await screen.findByText('Đã từ chối thay đổi');
    await goTo('/catalogs/accounting-policies?tab=choices');

    expect(await findRow(/Hạn khóa kỳ/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Chờ xác nhận')).not.toBeInTheDocument());
  });

  it('US-08 H44 V15: a voucher type stopped is no longer a choice of a new entry', async () => {
    const PC = makeVoucherType();
    const db = { types: [PC], lookups: accountingLookupsFixture };
    server.use(
      http.get('*/api/backend/voucher-types', () => HttpResponse.json(db.types)),
      http.get('*/api/backend/accounts', () => HttpResponse.json([])),
      http.get('*/accounting/lookups', () => HttpResponse.json(db.lookups)),
      http.post('*/api/backend/voucher-types/:id/deactivate', () => {
        db.types = [];
        db.lookups = {
          ...db.lookups,
          documentTypes: db.lookups.documentTypes.filter(({ code }) => code !== 'PC'),
        };
        return HttpResponse.json({ ...PC, status: ECatalogStatus.Inactive });
      }),
    );
    const { goTo, allowEntries } = openApp('/catalogs/voucher-types');
    await findRow(/^PC /);
    allowEntries();
    const openChoices = async () => {
      await goTo('/ledger/entries/new');
      await userEvent.click(await screen.findByRole('combobox', { name: 'Loại chứng từ' }));
    };
    await openChoices();
    expect(await screen.findByRole('option', { name: /Phiếu chi/ })).toBeInTheDocument();

    await goTo('/catalogs/voucher-types');
    await press('Ngừng dùng', await findRow(/^PC /));
    await press('Ngừng dùng', await screen.findByRole('dialog', { name: /PC/ }));
    await screen.findByText('Đã ngừng dùng loại chứng từ PC');
    await openChoices();

    expect(await screen.findByRole('option', { name: /Phiếu kế toán/ })).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('option', { name: /Phiếu chi/ })).not.toBeInTheDocument(),
    );
  });

  it('US-11 H23 T14: an account renamed shows its new name on the MISA lookup', async () => {
    const db = { account: makeAccount({ parentId: null, level: 1 }) };
    server.use(
      http.get('*/api/backend/misa-accounts', () => {
        const { id, code, name } = db.account;
        return HttpResponse.json([makeMisaAccount({ finnyAccount: { id, code, name } })]);
      }),
      http.get('*/api/backend/accounts', () => HttpResponse.json([db.account])),
      http.get('*/api/backend/accounts/:id/history', () =>
        HttpResponse.json({ items: [], meta: { page: 1, limit: 50, total: 0, totalPages: 0 } }),
      ),
      http.patch('*/api/backend/accounts/:id', () => {
        db.account = { ...db.account, name: 'Dịch vụ thuê ngoài' };
        return HttpResponse.json(db.account);
      }),
    );
    const { goTo } = openApp('/catalogs/misa-accounts');
    await findRow(/Chi phí dịch vụ mua ngoài/);

    await goTo('/catalogs/accounts');
    await userEvent.click(await findRow(/^6417/));
    await press('Sửa', await screen.findByRole('region', { name: 'Chi tiết tài khoản' }));
    const form = await screen.findByRole('dialog', { name: 'Sửa tài khoản 6417' });
    await retype(within(form).getByLabelText(/^Tên tài khoản/), 'Dịch vụ thuê ngoài');
    await press('Lưu', form);
    await waitFor(() => expect(form).not.toBeInTheDocument());
    await goTo('/catalogs/misa-accounts');

    expect(await findRow(/Dịch vụ thuê ngoài/)).toBeInTheDocument();
  });

  it('US-07 H24 T14: an expense item renamed shows its new name on a project', async () => {
    const group = makeExpenseGroup();
    const db = { item: makeExpenseItem() };
    const project = makeProjectDetail();
    server.use(
      http.get('*/api/backend/projects/:id', () => {
        const { id, code, name } = db.item;
        return HttpResponse.json({
          ...project,
          subItems: [makeSubItem({ costType: makeCostType({ id, code, name }) })],
        });
      }),
      http.get('*/api/backend/accounts', () => HttpResponse.json([])),
      http.get('*/api/backend/expense-items', () => HttpResponse.json([group, db.item])),
      http.get('*/api/backend/expense-items/:id', () => HttpResponse.json(db.item)),
      http.patch('*/api/backend/expense-items/:id', () => {
        db.item = { ...db.item, name: 'Thuê trụ sở' };
        return HttpResponse.json(db.item);
      }),
    );
    const { goTo } = openApp(`/catalogs/projects/${project.id}`);
    await screen.findByText(new RegExp(db.item.name));

    await goTo(`/catalogs/expense-items/${db.item.id}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Sửa' }));
    const form = await screen.findByRole('dialog', { name: 'Sửa hạng mục VP-THUE' });
    await retype(within(form).getByLabelText(/^Tên hạng mục/), 'Thuê trụ sở');
    await press('Lưu', form);
    await screen.findByText('Đã lưu hạng mục VP-THUE');
    await goTo(`/catalogs/projects/${project.id}`);

    expect(await screen.findByText(/Thuê trụ sở/)).toBeInTheDocument();
  });

  it('US-08 H45 T14: an entry posted locks the numbering of its type', async () => {
    const makeScreen = (isLocked: boolean): INumberingScreen => ({
      suggestedTypeCount: 0,
      rows: [
        {
          voucherType: { id: 't-pt', code: 'PT', name: 'Phiếu thu' },
          rules: [
            {
              id: 'r-pt',
              prefix: 'PT',
              pattern: '{PREFIX}-{YYYY}-{SEQ}',
              seqLength: 5,
              resetCycle: ENumberResetCycle.Yearly,
              startNumber: 1,
              effectiveFrom: '2027-01-01',
              effectiveTo: null,
              choiceStatus: ENumberingChoiceStatus.Custom,
              isLocked,
              sampleNumber: 'PT-2027-00001',
            },
          ],
          lastIssuedNumber: isLocked ? 'PT-2027-00001' : null,
          lastIssued: isLocked ? 1 : null,
        },
      ],
    });
    const db = { isPosted: false };
    server.use(
      http.get('*/api/backend/numbering-rules', () => HttpResponse.json(makeScreen(db.isPosted))),
      http.get('*/journal-entries/:id', () =>
        HttpResponse.json(
          db.isPosted ? postedJournalEntryDetailFixture : journalEntryDetailFixture,
        ),
      ),
      http.post('*/journal-entries/:id/post', () => {
        db.isPosted = true;
        return HttpResponse.json({ entry: postedJournalEntryFixture, notices: [] });
      }),
    );
    const { goTo, allowEntries } = openApp('/catalogs/numbering-rules');
    within(await findRow(/^Phiếu thu /)).getByRole('button', { name: 'Thiết lập' });
    allowEntries();

    await goTo(`/ledger/entries/${journalEntryDetailFixture.id}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Ghi sổ' }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Ghi sổ' })).not.toBeInTheDocument(),
    );
    await goTo('/catalogs/numbering-rules');

    await waitFor(async () =>
      expect(
        within(await findRow(/^Phiếu thu /)).getByRole('button', { name: 'Đổi từ ngày' }),
      ).toBeInTheDocument(),
    );
  });
});

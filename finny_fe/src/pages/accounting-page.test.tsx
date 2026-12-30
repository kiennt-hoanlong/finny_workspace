import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  accountingOverviewFixture,
  expectRefusedPage,
  mindraFixture,
  renderWithProviders,
  server,
  sessionUserFixture,
  signInWith,
} from '@/test-utils';

import { routes } from '../router';
import { AccountingPage } from './accounting-page';

import type { IAccountingOverview } from '@finny/shared';

const cells = (...actions: EPermissionAction[]) =>
  actions.map((action) => composePermissionCode(EAuditModule.Fin13, action));

const VIEW = cells(EPermissionAction.View);
const OVERVIEW_URL = '*/accounting/overview';

const answerWith = (overview: IAccountingOverview): void => {
  server.use(http.get(OVERVIEW_URL, () => HttpResponse.json(overview)));
};

const renderPage = () => renderWithProviders(<AccountingPage />, { locale: 'vi' });

const tileOf = async (title: string): Promise<HTMLElement> => {
  const heading = await screen.findByRole('heading', { level: 2, name: title });
  const tile = heading.closest('li');
  if (!tile) throw new Error(`no tile holds "${title}"`);
  return tile;
};

describe('AccountingPage', () => {
  // The day the design is drawn for: "số liệu đến 28/01/2027".
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-28T03:00:00.000Z'), toFake: ['Date'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the title row and the tiles whose screen exists (Figma 385:700)', async () => {
    signInWith(cells(EPermissionAction.View, EPermissionAction.Create), mindraFixture);
    renderPage();

    expect(await screen.findByRole('heading', { level: 1, name: 'Kế toán' })).toBeInTheDocument();
    expect(screen.getByText('Kỳ 01/2027 đang mở')).toBeInTheDocument();
    expect(screen.getByText('Kế toán · Mindra · số liệu đến 28/01/2027')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Kỳ' })).toHaveTextContent('Kỳ: 01/2027');
    expect(screen.getByRole('link', { name: 'Thêm bút toán' })).toHaveAttribute(
      'href',
      '/ledger/entries/new',
    );
    expect(screen.getAllByRole('heading', { level: 2 }).map((node) => node.textContent)).toEqual([
      'Bút toán nháp',
      'Đối soát',
      'Lương nhập bù',
      'Bút toán nhập bù',
    ]);

    const drafts = await tileOf('Bút toán nháp');
    expect(drafts).toHaveTextContent(
      'Bút toán nhápNhápBấm để mở thẻ "Bút toán nháp và đã hủy" của Sổ Nhật ký chung2 bút toánMở',
    );
    expect(within(drafts).getByRole('link', { name: 'Mở Bút toán nháp' })).toHaveAttribute(
      'href',
      '/ledger/journal/drafts?status=DRAFT',
    );

    const reconciliation = await tileOf('Đối soát');
    expect(reconciliation).toHaveTextContent(
      'Đối soátCó chênh lệchLượt đối soát gần nhất: Hằng đêm 28/01/2027 23:00. Bấm để mở Đối soát số dư1 dòng chênh lệch chưa xử lýMở',
    );
    expect(within(reconciliation).getByRole('link', { name: 'Mở Đối soát' })).toHaveAttribute(
      'href',
      '/ledger/reconciliation',
    );

    const payroll = await tileOf('Lương nhập bù');
    expect(payroll).toHaveTextContent(
      'Lương nhập bùNhập bảng lương các tháng từ 07/2025 tới 12/2026. Bấm để mở danh sách lần nhập3 lần nhậpMở',
    );
    expect(within(payroll).getByRole('link', { name: 'Mở Lương nhập bù' })).toHaveAttribute(
      'href',
      '/ledger/payroll-imports',
    );

    const entries = await tileOf('Bút toán nhập bù');
    expect(entries).toHaveTextContent(
      'Bút toán nhập bùNhập bút toán các kỳ từ 07/2025 tới 12/2026 từ Excel. Bấm để mở danh sách lần nhập2 lần nhậpMở',
    );
    expect(within(entries).getByRole('link', { name: 'Mở Bút toán nhập bù' })).toHaveAttribute(
      'href',
      '/ledger/entry-imports',
    );
  });

  it('has no "Thêm bút toán" for someone with View only (QT-61 c)', async () => {
    signInWith(VIEW, mindraFixture);
    renderPage();

    await screen.findByRole('heading', { level: 1, name: 'Kế toán' });
    expect(screen.queryByRole('link', { name: 'Thêm bút toán' })).not.toBeInTheDocument();
  });

  it('has the two kinds of imports only for who may create, post or amend entries (UC 4.7 bước 12)', async () => {
    signInWith(VIEW, mindraFixture);
    renderPage();

    await tileOf('Đối soát');
    expect(screen.getAllByRole('heading', { level: 2 }).map((node) => node.textContent)).toEqual([
      'Bút toán nháp',
      'Đối soát',
    ]);
  });

  it('says a chosen period is locked, with its last day as the day of the figures', async () => {
    signInWith(VIEW, mindraFixture);
    renderPage();

    await userEvent.click(await screen.findByRole('combobox', { name: 'Kỳ' }));
    await userEvent.click(screen.getByRole('option', { name: 'Kỳ: 12/2026' }));

    expect(screen.getByText('Kỳ 12/2026 đã khóa')).toBeInTheDocument();
    expect(screen.getByText('Kế toán · Mindra · số liệu đến 31/12/2026')).toBeInTheDocument();
    expect(await tileOf('Bút toán nháp')).toHaveTextContent('2 bút toán');
  });

  it('names no day of the figures for a period that has not started', async () => {
    vi.setSystemTime(new Date('2026-12-18T03:00:00.000Z'));
    signInWith(VIEW, mindraFixture);
    renderPage();

    expect(await screen.findByText('Kỳ 01/2027 đang mở')).toBeInTheDocument();
    expect(screen.getByText('Kế toán · Mindra')).toBeInTheDocument();
  });

  it('shows a company with nothing yet: no period, no label, every figure at 0', async () => {
    signInWith(cells(EPermissionAction.View, EPermissionAction.Post), mindraFixture);
    answerWith({
      periods: [],
      currentPeriodId: null,
      draftCount: 0,
      reconciliation: { lastRun: null, openDiscrepancyCount: 0 },
      catchUp: null,
      payrollImportCount: 0,
      entryImportCount: 0,
    });
    renderPage();

    expect(await tileOf('Bút toán nháp')).toHaveTextContent(
      'Bút toán nhápBấm để mở thẻ "Bút toán nháp và đã hủy" của Sổ Nhật ký chung0 bút toánMở',
    );
    expect(await tileOf('Đối soát')).toHaveTextContent(
      'Đối soátChưa có lượt đối soát nào. Bấm để mở Đối soát số dư0 dòng chênh lệch chưa xử lýMở',
    );
    expect(await tileOf('Lương nhập bù')).toHaveTextContent(
      'Lương nhập bùBấm để mở danh sách lần nhập bảng lương0 lần nhậpMở',
    );
    expect(await tileOf('Bút toán nhập bù')).toHaveTextContent(
      'Bút toán nhập bùBấm để mở danh sách lần nhập bút toán0 lần nhậpMở',
    );
    expect(screen.getByText('Kế toán · Mindra')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Kỳ' })).not.toBeInTheDocument();
    expect(screen.queryByText(/đang mở|đã khóa/)).not.toBeInTheDocument();
  });

  it('tells someone without View why, and does not ask for the figures (mục 2.1)', async () => {
    let reads = 0;
    server.use(
      http.get(OVERVIEW_URL, () => {
        reads += 1;
        return HttpResponse.json(accountingOverviewFixture);
      }),
    );
    signInWith([], mindraFixture);
    await expectRefusedPage({
      routes,
      route: '/ledger',
      sentence: 'Bạn không có quyền xem sổ kế toán tại Mindra. Hãy liên hệ quản trị viên',
    });
    expect(reads).toBe(0);
  });

  it('gives whoever holds the administrator role the sentence of FIN-02 4b', async () => {
    server.use(
      http.get('*/api/backend/auth/me', () =>
        HttpResponse.json({
          ...sessionUserFixture,
          activeCompany: mindraFixture,
          permissions: VIEW,
          isAdministrator: true,
        }),
      ),
      http.get(OVERVIEW_URL, () =>
        HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
      ),
    );
    renderPage();

    expect(
      await screen.findByText(
        'Vai trò Quản trị không xem, không sửa số liệu kế toán. Hãy nhờ Kế toán trưởng nếu cần số liệu',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
  });

  it('offers to try again when the figures cannot be read', async () => {
    signInWith(VIEW, mindraFixture);
    server.use(
      http.get(OVERVIEW_URL, () =>
        HttpResponse.json({ code: 'INTERNAL_ERROR', message: 'boom' }, { status: 500 }),
      ),
    );
    renderPage();

    expect(await screen.findByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
  });
});

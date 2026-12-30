import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  expectRefusedPage,
  fin03Cells,
  hoanLongFixture,
  partnerImportPendingRowPageFixture,
  renderFin02App,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { routes } from '../router';
import { CatalogsPage } from './catalogs-page';

const view = (module: EAuditModule) => composePermissionCode(module, EPermissionAction.View);

const renderCatalogs = (modules: EAuditModule[]) => {
  signInWith(modules.map(view));
  return renderWithProviders(<CatalogsPage />, { locale: 'vi', route: '/catalogs' });
};

/** How many rows of the partner imports wait for a choice. */
const answerRowsWaiting = (total: number): void =>
  server.use(
    http.get('*/partner-import-rows/pending', () =>
      HttpResponse.json({
        ...partnerImportPendingRowPageFixture,
        meta: { page: 1, limit: 1, total, totalPages: total },
      }),
    ),
  );

const linksOf = (group: string): (string | null)[][] =>
  within(screen.getByRole('region', { name: group }))
    .getAllByRole('link')
    .map((link) => [link.textContent, link.getAttribute('href')]);

describe('Lối vào Danh mục (FIN-02, Figma 383:700, issue #12)', () => {
  it('H01 lists the built catalogues by group for whoever may view them', async () => {
    renderCatalogs([EAuditModule.Fin02, EAuditModule.Fin03]);

    expect(await screen.findByRole('heading', { level: 1, name: 'Danh mục' })).toBeInTheDocument();
    expect(linksOf('Tài khoản')).toEqual([
      ['Hệ thống tài khoản', '/catalogs/accounts'],
      ['Bảng tra tài khoản MISA cũ', '/catalogs/misa-accounts'],
    ]);
    // FIN-02 US-04 H60: "Chính sách kế toán" follows the years, as on Figma 383:700.
    expect(linksOf('Kỳ kế toán')).toEqual([
      ['Năm và kỳ', '/catalogs/fiscal-years'],
      ['Chính sách kế toán', '/catalogs/accounting-policies'],
    ]);
    expect(linksOf('Đối tác')).toEqual([
      ['Danh bạ đối tác', '/catalogs/partners'],
      ['Đề xuất gộp đối tác', '/catalogs/partners/merge-suggestions'],
    ]);
  });

  it('FIN-02 H18 leads to "Loại tiền" and "Nguồn tiền" under "Tiền tệ"', async () => {
    renderCatalogs([EAuditModule.Fin02]);

    await screen.findByRole('heading', { level: 1, name: 'Danh mục' });
    expect(linksOf('Tiền tệ')).toEqual([
      ['Loại tiền', '/catalogs/currencies'],
      ['Nguồn tiền', '/catalogs/cash-sources'],
    ]);
  });

  it('FIN-02 US-07 H16 leads to "Dự án" under "Chi phí"', async () => {
    renderCatalogs([EAuditModule.Fin02]);

    await screen.findByRole('heading', { level: 1, name: 'Danh mục' });
    expect(linksOf('Chi phí')).toEqual([
      ['Hạng mục chi phí', '/catalogs/expense-items'],
      ['Dự án', '/catalogs/projects'],
    ]);
  });

  it('E14 hides the groups of FIN-02 from whoever may only view FIN-03', async () => {
    renderCatalogs([EAuditModule.Fin03]);

    expect(await screen.findByRole('link', { name: 'Danh bạ đối tác' })).toBeInTheDocument();
    expect(screen.getAllByRole('link')).toHaveLength(2);
    expect(screen.queryByRole('region', { name: 'Tài khoản' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Kỳ kế toán' })).not.toBeInTheDocument();
    // FIN-02 R74: no "Nguồn tiền" without View on FIN-02.
    expect(screen.queryByRole('link', { name: 'Nguồn tiền' })).not.toBeInTheDocument();
  });

  it('FIN-03 4.1 leads whoever may add partners to the import too, at an active company', async () => {
    answerRowsWaiting(0);
    signInWith(fin03Cells(EPermissionAction.Create));
    const { unmount } = renderWithProviders(<CatalogsPage />, { locale: 'vi', route: '/catalogs' });

    await screen.findByRole('link', { name: 'Nhập danh bạ từ Excel' });
    expect(linksOf('Đối tác')).toEqual([
      ['Danh bạ đối tác', '/catalogs/partners'],
      ['Nhập danh bạ từ Excel', '/catalogs/partners/import'],
      ['Đề xuất gộp đối tác', '/catalogs/partners/merge-suggestions'],
    ]);
    unmount();

    // As the "Nhập từ Excel" button of the directory, which writes nothing there (QT-16.2).
    signInWith(fin03Cells(EPermissionAction.Create), { ...hoanLongFixture, isActive: false });
    renderWithProviders(<CatalogsPage />, { locale: 'vi', route: '/catalogs' });
    expect(await screen.findByRole('link', { name: 'Đề xuất gộp đối tác' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Nhập danh bạ từ Excel' })).not.toBeInTheDocument();
  });

  it('FIN-03 4.6 opens the rows that wait for a choice, as the button of the directory', async () => {
    answerRowsWaiting(2);
    signInWith(fin03Cells(EPermissionAction.Create));
    renderWithProviders(<CatalogsPage />, { locale: 'vi', route: '/catalogs' });

    const entry = await screen.findByRole('link', { name: 'Nhập danh bạ từ Excel' });
    await waitFor(() =>
      expect(entry).toHaveAttribute('href', '/catalogs/partners/import?tab=pending'),
    );
    // Its name is the one of the design: only the button of the directory says how many wait.
    expect(entry).toHaveTextContent(/^Nhập danh bạ từ Excel$/);
  });

  it.each([
    ['Danh bạ đối tác', 'Danh bạ đối tác'],
    ['Nhập danh bạ từ Excel', 'Nhập từ Excel'],
    ['Đề xuất gộp đối tác', 'Đề xuất gộp'],
  ])('FIN-03 4.1 case 6 opens the screen of "%s"', async (entry, title) => {
    renderFin02App({
      routes,
      route: '/catalogs',
      actions: [],
      permissions: fin03Cells(EPermissionAction.Create),
    });

    await userEvent.click(await screen.findByRole('link', { name: entry }));

    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
  });

  it('hides the partner group from whoever may only view FIN-02', async () => {
    renderCatalogs([EAuditModule.Fin02]);

    expect(await screen.findByRole('link', { name: 'Năm và kỳ' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Đối tác' })).not.toBeInTheDocument();
  });

  it('refuses whoever may view no catalogue', async () => {
    signInWith([view(EAuditModule.Fin01)]);

    await expectRefusedPage({
      routes,
      route: '/catalogs',
      sentence: 'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
    });
  });
});

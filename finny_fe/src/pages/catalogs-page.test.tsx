import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { screen, within } from '@testing-library/react';

import { expectRefusedPage, renderWithProviders, signInWith } from '@/test-utils';

import { routes } from '../router';
import { CatalogsPage } from './catalogs-page';

const view = (module: EAuditModule) => composePermissionCode(module, EPermissionAction.View);

const renderCatalogs = (modules: EAuditModule[]) => {
  signInWith(modules.map(view));
  return renderWithProviders(<CatalogsPage />, { locale: 'vi', route: '/catalogs' });
};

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
    expect(linksOf('Đối tác')).toEqual([['Danh bạ đối tác', '/catalogs/partners']]);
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
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.queryByRole('region', { name: 'Tài khoản' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Kỳ kế toán' })).not.toBeInTheDocument();
    // FIN-02 R74: no "Nguồn tiền" without View on FIN-02.
    expect(screen.queryByRole('link', { name: 'Nguồn tiền' })).not.toBeInTheDocument();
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

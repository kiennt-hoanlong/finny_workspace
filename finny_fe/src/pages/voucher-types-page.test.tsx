import { EApiErrorCode, EAuditModule, ECatalogStatus, EPermissionAction } from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  hoanLongFixture,
  makeVoucherType,
  renderFin02App,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type { IVoucherType } from '@finny/shared';

const { View, Create, Update, Delete } = EPermissionAction;

const ROUTE = '/catalogs/voucher-types';

const PC = makeVoucherType();
const PKT = makeVoucherType({
  id: 'vt-pkt',
  code: 'PKT',
  name: 'Phiếu kế toán',
  defaultPrefix: 'PKT',
  moduleCode: EAuditModule.Fin13,
  tt99FormNo: null,
  isCustomForm: true,
  isSystem: true,
});
const PT = makeVoucherType({
  id: 'vt-pt',
  code: 'PT',
  name: 'Phiếu thu',
  defaultPrefix: 'PT',
  tt99FormNo: '01-TT',
  isUsed: false,
  hasDocuments: false,
});

/** The backend of the list: answers `db.rows`, and keeps the search of each read. */
const renderTypes = (
  rows: IVoucherType[] = [PC, PKT, PT],
  options: { actions?: EPermissionAction[]; isCompanyActive?: boolean } = {},
) => {
  const db = { rows, searches: [] as string[] };
  server.use(
    http.get('*/api/backend/voucher-types', ({ request }) => {
      db.searches.push(new URL(request.url).search);
      return HttpResponse.json(db.rows);
    }),
  );
  const { router, queryClient } = renderFin02App({
    routes,
    route: ROUTE,
    actions: options.actions ?? [View, Create, Update, Delete],
    company: { ...hoanLongFixture, isActive: options.isCompanyActive ?? true },
  });
  return { db, router, queryClient };
};

const rowOf = async (code: string) => screen.findByRole('row', { name: new RegExp(`^${code} `) });

const refuse = (code: EApiErrorCode, mentions: string[] = []) =>
  HttpResponse.json({ code, message: 'refused', mentions }, { status: 409 });

describe('Danh mục › Loại chứng từ (FIN-02 UC 4.10, the list)', () => {
  beforeEach(() => {
    stubModalDialogs();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('H01 shows the columns of bước 1, Đang dùng by default, and "Thêm loại chứng từ"', async () => {
    const { db } = renderTypes();

    const row = await rowOf('PKT');
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Mã',
      'Tên',
      'Tiền tố số chứng từ mặc định',
      'Mẫu số gợi ý',
      'Phân hệ',
      'Số hiệu mẫu theo Thông tư 99',
      'Chu kỳ đánh lại số mặc định',
      'Thời hạn lưu trữ',
      'Cần đính kèm',
      'Trạng thái',
      'Thao tác',
    ]);
    expect(
      within(row)
        .getAllByRole('cell')
        .slice(0, 10)
        .map((cell) => cell.textContent),
    ).toEqual([
      'PKT',
      'Phiếu kế toán',
      'PKT',
      'Tiền tố, gạch ngang, năm 4 chữ số, gạch ngang, số thứ tự',
      'FIN-13 Bút toán và sổ cái',
      '',
      'Theo năm',
      '10 năm',
      'Có',
      'Đang dùng',
    ]);
    expect(db.searches[0]).toBe('?status=ACTIVE');
    expect(screen.getByRole('link', { name: 'Thêm loại chứng từ' })).toBeInTheDocument();
  });

  it('E03 offers only the modules of FIN-01 and sends the filters and the search', async () => {
    const { db } = renderTypes();
    await rowOf('PC');

    await userEvent.click(screen.getByRole('combobox', { name: 'Phân hệ' }));
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Tất cả',
      'FIN-01 Quản trị hệ thống',
      'FIN-01-HR Nhân viên, phòng ban',
      'FIN-02 Danh mục kế toán',
      'FIN-03 Danh bạ đối tác',
      'FIN-04 Kết nối hệ thống',
      'FIN-13 Bút toán và sổ cái',
      'FIN-21 Nhật ký và kiểm toán',
    ]);
    await userEvent.click(screen.getByRole('option', { name: 'FIN-13 Bút toán và sổ cái' }));
    await userEvent.click(screen.getByRole('combobox', { name: 'Trạng thái' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Tất cả' }));
    await userEvent.type(screen.getByRole('searchbox', { name: /Tìm mã/ }), 'phieu chi');

    await waitFor(() =>
      expect(db.searches.at(-1)).toBe('?search=phieu+chi&moduleCode=FIN-13&status=ALL'),
    );
  });

  it('R16 says no type matches the search', async () => {
    const { db } = renderTypes();
    await rowOf('PC');
    db.rows = [];

    await userEvent.type(screen.getByRole('searchbox', { name: /Tìm mã/ }), 'khong co loai nay');

    expect(await screen.findByText('Không tìm thấy loại chứng từ phù hợp')).toBeInTheDocument();
  });

  it('E15 shows no "Thêm loại chứng từ", "Ngừng dùng" or "Xóa" without Create and Delete', async () => {
    renderTypes([PC], { actions: [View, Update] });

    await rowOf('PC');
    expect(screen.queryByRole('link', { name: 'Thêm loại chứng từ' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ngừng dùng' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xóa' })).not.toBeInTheDocument();
  });

  it('R08 shows no write at an inactive company', async () => {
    renderTypes([PC], { isCompanyActive: false });

    await rowOf('PC');
    expect(screen.queryByRole('link', { name: 'Thêm loại chứng từ' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xóa' })).not.toBeInTheDocument();
  });

  it('H12 asks before "Ngừng dùng", says so in the corner and selects the row', async () => {
    const { db } = renderTypes([PC, PT]);
    server.use(
      http.post('*/api/backend/voucher-types/vt-pt/deactivate', () => {
        db.rows = [PC, { ...PT, status: ECatalogStatus.Inactive }];
        return HttpResponse.json({ ...PT, status: ECatalogStatus.Inactive });
      }),
    );
    await userEvent.click(within(await rowOf('PT')).getByRole('button', { name: 'Ngừng dùng' }));
    const dialog = screen.getByRole('dialog', { name: 'Ngừng dùng loại chứng từ PT?' });
    expect(
      within(dialog).getByText('Loại này sẽ không chọn được khi lập chứng từ mới'),
    ).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ngừng dùng' }));

    expect(await screen.findByText('Đã ngừng dùng loại chứng từ PT')).toBeInTheDocument();
    expect(await rowOf('PT')).toHaveAttribute('aria-selected', 'true');
    // QT-93 a: "Đang dùng" would hide the row, so the filter moves to its new status.
    await waitFor(() => expect(db.searches.at(-1)).toContain('status=INACTIVE'));
    expect(screen.getByRole('combobox', { name: 'Trạng thái' })).toHaveTextContent('Ngừng dùng');
  });

  it('H14 "Dùng lại" asks nothing; "Xóa" asks, then selects the row above', async () => {
    const inactive = { ...PT, status: ECatalogStatus.Inactive };
    const { db } = renderTypes([PC, inactive]);
    server.use(
      http.post('*/api/backend/voucher-types/vt-pt/reactivate', () => HttpResponse.json(PT)),
      http.delete('*/api/backend/voucher-types/vt-pt', () => {
        db.rows = [PC];
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await userEvent.click(within(await rowOf('PT')).getByRole('button', { name: 'Dùng lại' }));
    expect(await screen.findByText('Đã dùng lại loại chứng từ PT')).toBeInTheDocument();

    await userEvent.click(within(await rowOf('PT')).getByRole('button', { name: 'Xóa' }));
    const dialog = screen.getByRole('dialog', { name: 'Xóa loại chứng từ PT?' });
    expect(within(dialog).getByText('Việc này không hoàn tác được')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

    expect(await screen.findByText('Đã xóa loại chứng từ PT')).toBeInTheDocument();
    expect(await rowOf('PC')).toHaveAttribute('aria-selected', 'true');
  });

  it('QT-93 a keeps the filter "Tất cả" when a type changes status', async () => {
    const { db } = renderTypes([PC, PT]);
    server.use(
      http.post('*/api/backend/voucher-types/vt-pt/deactivate', () =>
        HttpResponse.json({ ...PT, status: ECatalogStatus.Inactive }),
      ),
    );
    await rowOf('PT');
    await userEvent.click(screen.getByRole('combobox', { name: 'Trạng thái' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Tất cả' }));
    await userEvent.click(within(await rowOf('PT')).getByRole('button', { name: 'Ngừng dùng' }));
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Ngừng dùng' }),
    );

    expect(await screen.findByText('Đã ngừng dùng loại chứng từ PT')).toBeInTheDocument();
    expect(db.searches.at(-1)).toContain('status=ALL');
  });

  it('R20 keeps a used type: Xóa 2a at once, without the question', async () => {
    renderTypes([PC]);
    await userEvent.click(within(await rowOf('PC')).getByRole('button', { name: 'Xóa' }));

    const dialog = screen.getByRole('dialog', { name: 'Chưa xóa được loại chứng từ PC' });
    expect(
      within(dialog).getByText(
        'Loại chứng từ đã được dùng nên không xóa được. Hãy ngừng dùng loại chứng từ này',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'Xóa loại chứng từ PC?' })).not.toBeInTheDocument();
  });

  it('R20 under a race: a type used since the list was read answers Xóa 2a in the question', async () => {
    renderTypes([{ ...PC, isUsed: false }]);
    server.use(
      http.delete('*/api/backend/voucher-types/vt-pc', () =>
        refuse(EApiErrorCode.VoucherTypeInUse),
      ),
    );
    await userEvent.click(within(await rowOf('PC')).getByRole('button', { name: 'Xóa' }));
    const dialog = screen.getByRole('dialog', { name: 'Xóa loại chứng từ PC?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

    expect(
      await within(dialog).findByText(
        'Loại chứng từ đã được dùng nên không xóa được. Hãy ngừng dùng loại chứng từ này',
      ),
    ).toBeInTheDocument();
  });

  it.each([
    ['Ngừng dùng', 'Chưa ngừng dùng được loại chứng từ PKT', 'R21'],
    ['Xóa', 'Chưa xóa được loại chứng từ PKT', 'R22'],
  ])('%s on Phiếu kế toán answers 3f (%s, %s)', async (button, title) => {
    renderTypes([PKT]);
    await userEvent.click(within(await rowOf('PKT')).getByRole('button', { name: button }));

    const dialog = screen.getByRole('dialog', { name: title });
    expect(
      within(dialog).getByText(
        'Phiếu kế toán là loại chứng từ Finny dùng để tự lập chứng từ, không ngừng dùng hay xóa được. Loại này luôn dùng được',
      ),
    ).toBeInTheDocument();
  });

  it.each([
    ['R63', 'Ngừng dùng', 'post', '/deactivate'],
    ['R64', 'Xóa', 'delete', ''],
  ] as const)(
    '%s "%s" sends the version its dialog was opened on, though the list was read again',
    async (_id, action, method, suffix) => {
      const { db, queryClient } = renderTypes([PC, PT]);
      const newer = '2027-01-05T03:05:00.000Z';
      const versions: unknown[] = [];
      server.use(
        http[method](`*/api/backend/voucher-types/vt-pt${suffix}`, async ({ request }) => {
          versions.push(
            method === 'delete'
              ? { expectedUpdatedAt: new URL(request.url).searchParams.get('expectedUpdatedAt') }
              : await request.json(),
          );
          return refuse(EApiErrorCode.RecordChangedByYou, ['VOUCHER_TYPE', 'PT', '', newer]);
        }),
      );
      await userEvent.click(within(await rowOf('PT')).getByRole('button', { name: action }));
      const dialog = await screen.findByRole('dialog');
      db.rows = [PC, { ...PT, name: 'Tên từ thẻ khác', updatedAt: newer }];
      await act(async () => queryClient.invalidateQueries());
      await screen.findByText('Tên từ thẻ khác');
      await userEvent.click(within(dialog).getByRole('button', { name: action }));

      expect(
        await within(dialog).findByText(
          'Bạn vừa đổi loại chứng từ PT ở thẻ trình duyệt khác lúc 10:05 05/01/2027. Hãy tải lại trang để xem bản mới nhất',
        ),
      ).toBeInTheDocument();
      expect(versions).toEqual([{ expectedUpdatedAt: PT.updatedAt }]);
    },
  );

  it('E12, R66 says someone else has just done it when the type was stopped first', async () => {
    renderTypes([PT]);
    server.use(
      http.post('*/api/backend/voucher-types/vt-pt/deactivate', () =>
        refuse(EApiErrorCode.VoucherTypeStatusChanged, ['PT', ECatalogStatus.Inactive]),
      ),
    );
    await userEvent.click(within(await rowOf('PT')).getByRole('button', { name: 'Ngừng dùng' }));
    const dialog = screen.getByRole('dialog', { name: 'Ngừng dùng loại chứng từ PT?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ngừng dùng' }));

    expect(
      await within(dialog).findByText('Việc này vừa được người khác làm. Hãy tải lại trang'),
    ).toBeInTheDocument();
  });
});

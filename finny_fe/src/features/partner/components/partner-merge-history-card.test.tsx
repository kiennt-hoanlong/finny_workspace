import { EPartnerKind, EPartnerSource, maskPartnerNumber } from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import {
  individualBankAccountFixture,
  individualPartnerFixture,
  partnerBankAccountFixture,
  partnerMergeFixtures,
  partnerMergeSnapshotFixture,
  partnerProvenanceFixture,
  renderWithProviders,
  server,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { PARTNER_MERGE_HISTORY_HASH } from '../config';
import { PartnerMergeHistoryCard } from './partner-merge-history-card';

import type { IPartnerMerge, IPartnerMergeSnapshot } from '@finny/shared';

const PARTNER = '/catalogs/partners/pt-125';
const TITLE = 'Lịch sử gộp';
const OPEN = 'Xem bản chụp lần gộp DT00131 vào DT00125';
const SNAPSHOT = 'Bản chụp lần gộp';

const serveMerges = (merges: IPartnerMerge[] = partnerMergeFixtures): void => {
  server.use(http.get('*/partners/:id/merges', () => HttpResponse.json(merges)));
};

const serveSnapshot = (snapshot: Partial<IPartnerMergeSnapshot>): void => {
  server.use(
    http.get('*/partners/:id/merges/:mergeId/snapshot', () =>
      HttpResponse.json({ ...partnerMergeSnapshotFixture, ...snapshot }),
    ),
  );
};

const renderCard = (hash = '') =>
  renderWithProviders(
    <Routes>
      <Route
        element={<PartnerMergeHistoryCard partnerId="pt-125" />}
        path="catalogs/partners/pt-125"
      />
      <Route element={<p>partner merged</p>} path="catalogs/partners/pt-131" />
    </Routes>,
    { route: `${PARTNER}${hash}`, locale: 'vi' },
  );

/** Opens "Xem bản chụp" of the merge drawn, and waits for what it reads. */
const openSnapshot = async (): Promise<HTMLElement> => {
  await userEvent.click(await screen.findByRole('button', { name: OPEN }));
  const dialog = screen.getByRole('dialog', { name: SNAPSHOT });
  await within(dialog).findByRole('region', { name: /^Dữ liệu/ });
  return dialog;
};

/** Each label of the data of the partner merged, with its value. */
const getData = (dialog: HTMLElement): (string | null | undefined)[][] =>
  within(within(dialog).getByRole('region', { name: /^Dữ liệu/ }))
    .getAllByRole('term')
    .map((term) => [term.textContent, term.nextElementSibling?.textContent]);

const getCells = (container: HTMLElement): (string | null)[][] =>
  within(container)
    .getAllByRole('row')
    .map((row) => [...row.children].map(({ textContent }) => textContent));

const scrollIntoView = vi.fn();

beforeAll(stubModalDialogs);

beforeEach(() => {
  stubViewportWidth(1440);
  scrollIntoView.mockClear();
  Element.prototype.scrollIntoView = scrollIntoView;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PartnerMergeHistoryCard (UC 4.3 step 6, Figma 3426:1085199)', () => {
  it('US-04 H18 lists the merges the partner took part in, newest first', async () => {
    serveMerges();
    renderCard();

    const card = await screen.findByRole('region', { name: TITLE });
    expect(getCells(card)).toEqual([
      [
        'Thời điểm',
        'Đối tác bị gộp',
        'Đối tác giữ lại',
        'Căn cứ',
        'Người xác nhận',
        'Nội dung xác minh',
        'Chứng từ đã chuyển',
        '',
      ],
      [
        '12/01/2027 10:00',
        'DT00131',
        'DT00125',
        'Trùng mã số thuế, Tên gần giống',
        'Kế toán trưởng',
        '—',
        '2',
        'Xem bản chụp',
      ],
      [
        '09/01/2027 14:30',
        'DT00119',
        'DT00125',
        'Người dùng đề xuất',
        'Kế toán viên',
        'Đã gọi điện xác minh hai mã là một công ty',
        '0',
        'Xem bản chụp',
      ],
    ]);
    expect(within(card).getByRole('link', { name: 'DT00119' })).toHaveAttribute(
      'href',
      '/catalogs/partners/pt-119',
    );
    await userEvent.click(within(card).getByRole('link', { name: 'DT00131' }));
    expect(await screen.findByText('partner merged')).toBeInTheDocument();
  });

  it.each([820, 375])('US-04 H18 puts the values under one another at %i px', async (width) => {
    stubViewportWidth(width);
    serveMerges(partnerMergeFixtures.slice(0, 1));
    renderCard();

    const item = within(await screen.findByRole('region', { name: TITLE })).getByRole('listitem');
    expect(within(item).getByText('12/01/2027 10:00')).toBeInTheDocument();
    expect(
      within(item)
        .getAllByRole('term')
        .map((term) => [term.textContent, term.nextElementSibling?.textContent]),
    ).toEqual([
      ['Đối tác bị gộp', 'DT00131'],
      ['Đối tác giữ lại', 'DT00125'],
      ['Căn cứ', 'Trùng mã số thuế, Tên gần giống'],
      ['Người xác nhận', 'Kế toán trưởng'],
      ['Nội dung xác minh', '—'],
      ['Chứng từ đã chuyển', '2'],
    ]);
    expect(within(item).getByRole('button', { name: OPEN })).toBeInTheDocument();
  });

  it('US-04 E25 is not there while the merges are read, nor for a partner that took part in none', async () => {
    serveMerges([]);
    const { queryClient } = renderCard(PARTNER_MERGE_HISTORY_HASH);

    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('US-04 E25 says why the merges could not be read, and reads them again', async () => {
    serveMerges();
    server.use(http.get('*/partners/:id/merges', () => HttpResponse.error(), { once: true }));
    renderCard();

    const card = await screen.findByRole('region', { name: TITLE });
    await userEvent.click(within(card).getByRole('button', { name: 'Tải lại' }));

    // The card goes while it is read again, as whether there is a merge is not known.
    expect(await screen.findByRole('link', { name: 'DT00131' })).toBeInTheDocument();
  });

  it('US-04 H18 takes the focus once when the address points at it (UC 4.9 step 7)', async () => {
    serveMerges();
    const { queryClient } = renderCard(PARTNER_MERGE_HISTORY_HASH);

    const title = await screen.findByRole('heading', { name: TITLE });
    expect(title).toHaveFocus();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);

    act(() => title.blur());
    await act(async () => queryClient.refetchQueries({ type: 'active' }));
    expect(title).not.toHaveFocus();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });
});

describe('"Xem bản chụp" (UC 4.3 step 6, QT-14 e; Figma 3426:1090778)', () => {
  it('US-04 H19 shows the partner merged as it was, and the vouchers that moved', async () => {
    serveMerges();
    server.use(
      http.get('*/partners/pt-131/provenance', () => HttpResponse.json(partnerProvenanceFixture)),
    );
    renderCard();

    const dialog = await openSnapshot();

    expect(dialog).toHaveAccessibleDescription(
      'DT00131 gộp vào DT00125 · 12/01/2027 10:00 · chỉ đọc',
    );
    await waitFor(() =>
      expect(getData(dialog)).toEqual([
        ['Mã đối tác', 'DT00131'],
        ['Tên đối tác', 'Cty Minh An'],
        ['Tên viết tắt', '—'],
        ['Loại đối tác', 'Tổ chức'],
        ['Nước ngoài', 'Không'],
        ['Mã số thuế', '0101234567'],
        ['Là khách hàng', 'Có'],
        ['Là nhà cung cấp', 'Không'],
        ['Công ty trong nhóm', 'Không'],
        ['Địa chỉ', '—'],
        ['Email', '—'],
        ['Điện thoại', '—'],
        ['Người liên hệ', '—'],
        ['Số ngày được nợ mặc định', 'Phải thu: trống · Phải trả: trống'],
        ['Nhóm đối tác', '—'],
        ['Ghi chú', '—'],
        ['Tên gọi khác', '—'],
        ['Tài khoản ngân hàng', 'Chưa có'],
        ['Nguồn tạo', 'Nhập Excel (DanhBaDoiTac-MISA.xlsx, 05/01/2027)'],
      ]),
    );
    const vouchers = within(dialog).getByRole('region', {
      name: 'Chứng từ chưa ghi sổ đã chuyển sang DT00125',
    });
    expect(within(vouchers).getByText('2 bút toán nháp')).toBeInTheDocument();
    expect(getCells(vouchers)).toEqual([
      ['Loại chứng từ', 'Số chứng từ', 'Ngày', 'Số tiền', 'Pháp nhân'],
      ['Phiếu kế toán', 'BT-2027-00021', '11/01/2027', '20.000.000', 'Hoàn Long'],
      ['Chưa chọn loại chứng từ', '—', '11/01/2027', '24.000.000', 'Hoàn Long'],
    ]);
    // Only read: "Đóng" is its one button.
    expect(within(dialog).getAllByRole('button')).toEqual([
      within(dialog).getByRole('button', { name: 'Đóng' }),
    ]);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }));
    expect(dialog).not.toBeInTheDocument();
  });

  it('US-04 R15 shows the numbers of a person as the server masks them, with no "Hiện" (QT-34 a)', async () => {
    serveMerges();
    serveSnapshot({
      partner: {
        ...individualPartnerFixture,
        kind: EPartnerKind.Individual,
        source: EPartnerSource.Manual,
        aliases: ['Anh An', 'An Hà Đông'],
      },
      bankAccounts: [individualBankAccountFixture],
    });
    renderCard();

    const dialog = await openSnapshot();

    const data = new Map(getData(dialog).map(([label, value]) => [label, value]));
    expect(data.get('Số giấy tờ')).toBe(individualPartnerFixture.identityNo);
    expect(data.get('Số giấy tờ')).toBe(maskPartnerNumber('001090012345'));
    expect(data.get('Tên gọi khác')).toBe('Anh An, An Hà Đông');
    expect(data.get('Tài khoản ngân hàng')).toBe(
      `Vietcombank · ${individualBankAccountFixture.accountNo}`,
    );
    expect(within(dialog).queryByRole('button', { name: /^Hiện/ })).not.toBeInTheDocument();
  });

  it('US-04 H19 gives each account a line, and says which was out of use', async () => {
    serveMerges();
    serveSnapshot({
      bankAccounts: [
        partnerBankAccountFixture,
        {
          ...partnerBankAccountFixture,
          id: 'pba-9',
          accountNo: '0099',
          isDefault: false,
          isActive: false,
        },
      ],
    });
    renderCard();

    const data = new Map(getData(await openSnapshot()).map(([label, value]) => [label, value]));

    expect(data.get('Tài khoản ngân hàng')).toBe(
      `Vietcombank · ${partnerBankAccountFixture.accountNo}\nVietcombank · 0099 (Ngừng dùng)`,
    );
  });

  it('US-04 E26 says how many vouchers are not listed, whether others are or none', async () => {
    serveMerges();
    serveSnapshot({
      vouchers: partnerMergeSnapshotFixture.vouchers.slice(0, 1),
      unlistedVoucherCount: 1,
    });
    renderCard();

    const dialog = await openSnapshot();

    const vouchers = within(dialog).getByRole('region', { name: /^Chứng từ chưa ghi sổ/ });
    expect(within(vouchers).getByText('2 bút toán nháp')).toBeInTheDocument();
    expect(within(vouchers).getAllByRole('row')).toHaveLength(2);
    expect(vouchers).toHaveTextContent(
      '1 chứng từ không hiện ở đây vì đã xóa hoặc thuộc pháp nhân bạn không có quyền Xem',
    );
  });

  it('US-04 E26 says that none moved', async () => {
    serveMerges();
    serveSnapshot({ vouchers: [], unlistedVoucherCount: 0 });
    renderCard();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Xem bản chụp lần gộp DT00119 vào DT00125' }),
    );

    const vouchers = await within(screen.getByRole('dialog', { name: SNAPSHOT })).findByRole(
      'region',
      { name: /^Chứng từ chưa ghi sổ/ },
    );
    expect(vouchers).toHaveTextContent('Không có chứng từ nào được chuyển');
    expect(within(vouchers).queryByRole('table')).not.toBeInTheDocument();
    expect(within(vouchers).queryByText(/bút toán nháp/)).not.toBeInTheDocument();
  });

  it('US-04 H19 gives each voucher two lines on a phone', async () => {
    stubViewportWidth(375);
    serveMerges();
    renderCard();

    const dialog = await openSnapshot();

    expect(
      within(within(dialog).getByRole('region', { name: /^Chứng từ chưa ghi sổ/ }))
        .getAllByRole('listitem')
        .map((item) => [...item.children].map(({ textContent }) => textContent)),
    ).toEqual([
      ['Phiếu kế toán BT-2027-00021', '11/01/2027 · 20.000.000 · Hoàn Long'],
      ['Chưa chọn loại chứng từ', '11/01/2027 · 24.000.000 · Hoàn Long'],
    ]);
  });

  it('US-04 E26 says why the snapshot could not be read, and reads it again', async () => {
    serveMerges();
    server.use(
      http.get('*/partners/:id/merges/:mergeId/snapshot', () => HttpResponse.error(), {
        once: true,
      }),
    );
    renderCard();
    await userEvent.click(await screen.findByRole('button', { name: OPEN }));
    const dialog = within(screen.getByRole('dialog', { name: SNAPSHOT }));

    await userEvent.click(await dialog.findByRole('button', { name: 'Tải lại' }));

    expect(await dialog.findByRole('region', { name: 'Dữ liệu DT00131 lúc gộp' })).toBeVisible();
  });
});

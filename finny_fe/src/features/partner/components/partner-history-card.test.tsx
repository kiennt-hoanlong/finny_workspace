import { EApiErrorCode, EPartnerHistoryField, EPartnerHistorySubject } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  composeHistoryPage,
  composePartnerHistoryChange,
  composePartnerHistoryEntry,
  partnerHistoryFixtures,
  renderWithProviders,
  server,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { PartnerHistoryCard } from './partner-history-card';

import type { IPartnerHistoryEntry } from '@finny/shared';

const HIDDEN_VALUES =
  'Bạn không có quyền xem số liệu của phân hệ này. Hãy nhờ người có quyền Xem ở phân hệ đó xem giúp';

/** Serves `entries` by pages of 20, newest first, and keeps the query string of each request. */
const serveHistory = (entries: IPartnerHistoryEntry[]): Record<string, string>[] => {
  const asked: Record<string, string>[] = [];
  server.use(
    http.get('*/partners/:id/history', ({ request }) => {
      const query = Object.fromEntries(new URL(request.url).searchParams);
      asked.push(query);
      return HttpResponse.json(composeHistoryPage(entries, Number(query.page)));
    }),
  );
  return asked;
};

const renderCard = () =>
  renderWithProviders(<PartnerHistoryCard partnerId="pt-1" />, { locale: 'vi' });

const readRows = async (): Promise<(string | null)[][]> => {
  const table = await screen.findByRole('table');
  const [, ...rows] = within(table).getAllByRole('row');
  return rows.map((row) =>
    within(row)
      .getAllByRole('cell')
      .map(({ textContent }) => textContent),
  );
};

beforeAll(stubModalDialogs);

beforeEach(() => {
  stubViewportWidth(1440);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PartnerHistoryCard (UC 4.3 step 3, design 4.3)', () => {
  it('shows when, who, how and what changed, newest first, the system by its name', async () => {
    serveHistory(partnerHistoryFixtures);
    renderCard();

    await expect(readRows()).resolves.toEqual([
      ['12/01/2027 10:00', 'Kế toán trưởng', 'Gộp', 'Gộp DT00131 Cty Minh An vào đối tác này'],
      ['08/01/2027 14:15', 'Kế toán viên', 'Thêm', 'Tên gọi khác: Cty Thiết bị An Phú'],
      [
        '07/01/2027 09:30',
        'Kế toán trưởng',
        'Sửa',
        `Thiết lập theo pháp nhân tại Hoàn Long · ${HIDDEN_VALUES}`,
      ],
      [
        '06/01/2027 08:05',
        'Kế toán trưởng',
        'Sửa',
        'Địa chỉ: Số 8 Láng Hạ, Hà Nội thành Số 12 Láng Hạ, Hà Nội; ' +
          'Số ngày được nợ mặc định phải trả: trống thành 45',
      ],
      [
        '05/01/2027 09:20',
        'Hệ thống',
        'Thêm',
        'Thêm đối tác, nguồn Nhập Excel (DanhBaDoiTac-MISA.xlsx)',
      ],
    ]);
    expect(
      within(screen.getByRole('table'))
        .getAllByRole('columnheader')
        .map(({ textContent }) => textContent),
    ).toEqual(['Thời điểm', 'Người thao tác', 'Thao tác', 'Trường đã đổi']);
    expect(screen.getByRole('region', { name: 'Lịch sử thay đổi' })).toHaveTextContent(
      'Mới nhất ở trên',
    );
  });

  it('opens a row to compare its fields before and after, and gives the focus back', async () => {
    serveHistory(partnerHistoryFixtures);
    renderCard();
    const open = await screen.findByRole('button', { name: 'Xem thay đổi, 06/01/2027 08:05' });

    await userEvent.click(open);

    const dialog = await screen.findByRole('dialog', { name: 'Thay đổi lúc 08:05 06/01/2027' });
    expect(within(dialog).getByText('Kế toán trưởng · Sửa')).toBeInTheDocument();
    const [head, ...lines] = within(dialog).getAllByRole('row');
    expect(head).toHaveTextContent('TrườngTrướcSau');
    expect(lines.map(({ textContent }) => textContent)).toEqual([
      'Địa chỉSố 8 Láng Hạ, Hà NộiSố 12 Láng Hạ, Hà Nội',
      'Số ngày được nợ mặc định phải trả—45',
    ]);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens a change wherever its row is pressed, and closes with Escape', async () => {
    serveHistory(partnerHistoryFixtures);
    renderCard();

    await userEvent.click(await screen.findByText('Tên gọi khác: Cty Thiết bị An Phú'));

    const dialog = await screen.findByRole('dialog', { name: 'Thay đổi lúc 14:15 08/01/2027' });
    // The record is named: "Thêm" alone would not say what was added.
    expect(
      within(dialog).getByText('Kế toán viên · Thêm · Tên gọi khác: Cty Thiết bị An Phú'),
    ).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('names the company of a setting in the field, not under the title (Figma 3427:693444)', async () => {
    serveHistory([
      composePartnerHistoryEntry({
        subject: EPartnerHistorySubject.CompanySetting,
        companyName: 'Mindra',
        changes: [composePartnerHistoryChange(EPartnerHistoryField.PayableCreditDays, '30', '45')],
      }),
    ]);
    renderCard();

    await userEvent.click(await screen.findByRole('button', { name: /^Xem thay đổi/ }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Kế toán trưởng · Sửa')).toBeInTheDocument();
    expect(within(dialog).getAllByRole('row')[1]).toHaveTextContent(
      'Số ngày được nợ phải trả tại Mindra3045',
    );
  });

  it('says in the place of the values why they are not shown (MSG-CHUNG-56, check 6)', async () => {
    serveHistory(partnerHistoryFixtures);
    renderCard();

    await userEvent.click(
      await screen.findByRole('button', { name: 'Xem thay đổi, 07/01/2027 09:30' }),
    );

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('Kế toán trưởng · Sửa · Thiết lập theo pháp nhân tại Hoàn Long'),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(HIDDEN_VALUES)).toBeInTheDocument();
    expect(within(dialog).queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows an item per change on a phone, and compares it the same way', async () => {
    stubViewportWidth(375);
    serveHistory(partnerHistoryFixtures);
    renderCard();

    const item = await screen.findByRole('button', {
      name: /^Gộp DT00131 Cty Minh An vào đối tác này ?12\/01\/2027 10:00 · Kế toán trưởng · Gộp$/,
    });
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    await userEvent.click(item);

    const dialog = await screen.findByRole('dialog', { name: 'Thay đổi lúc 10:00 12/01/2027' });
    expect(within(dialog).getByText('Nội dung xác minh')).toBeInTheDocument();
  });

  it('shows 20 changes, then the older ones under them (FIN-21 UC-03, A1)', async () => {
    const entries = Array.from({ length: 21 }, (_, index) =>
      composePartnerHistoryEntry({
        changes: [
          composePartnerHistoryChange(EPartnerHistoryField.Phone, `09${index}`, `09${index + 1}`),
        ],
      }),
    );
    const asked = serveHistory(entries);
    renderCard();
    await expect(readRows()).resolves.toHaveLength(20);

    await userEvent.click(screen.getByRole('button', { name: 'Xem thêm' }));

    await waitFor(async () => expect(await readRows()).toHaveLength(21));
    expect(asked.at(-1)).toEqual({ page: '2', limit: '20', upTo: '21-0' });
    expect(screen.queryByRole('button', { name: 'Xem thêm' })).not.toBeInTheDocument();
  });

  it('asks for the days chosen, and says when they leave nothing (FIN-21 UC-03, E1)', async () => {
    const asked = serveHistory(partnerHistoryFixtures);
    renderCard();
    await readRows();
    const nothing = serveHistory([]);

    await userEvent.type(screen.getByRole('textbox', { name: 'Từ ngày' }), '01/02/2027{Enter}');

    expect(await screen.findByText('Không tìm thấy kết quả phù hợp')).toBeInTheDocument();
    expect(asked).toHaveLength(1);
    expect(nothing.at(-1)).toEqual({ page: '1', limit: '20', from: '2027-02-01' });
  });

  it('offers to read the changes again when they cannot be read', async () => {
    server.use(
      http.get('*/partners/:id/history', () => HttpResponse.error(), { once: true }),
      http.get('*/partners/:id/history', () =>
        HttpResponse.json({ code: EApiErrorCode.Internal, message: '' }, { status: 500 }),
      ),
    );
    renderCard();
    expect(
      await screen.findByText('Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại'),
    ).toBeInTheDocument();
    serveHistory(partnerHistoryFixtures);

    await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));

    await expect(readRows()).resolves.toHaveLength(partnerHistoryFixtures.length);
  });
});

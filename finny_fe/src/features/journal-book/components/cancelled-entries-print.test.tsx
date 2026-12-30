import { EApiErrorCode } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  cancelledEntriesPrintFixture,
  findToast,
  mindraFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { CancelledEntriesPrintButton } from './cancelled-entries-print';

const PRINTS_URL = '*/api/backend/journal-entries/cancelled-prints';

const renderButton = (searchParams = '') =>
  renderWithProviders(
    <main>
      <CancelledEntriesPrintButton />
    </main>,
    { locale: 'vi', searchParams, hasUrlMemory: true },
  );

const stubPrint = () => vi.spyOn(window, 'print').mockImplementation(() => undefined);

const pressPrint = async (): Promise<void> =>
  userEvent.click(await screen.findByRole('button', { name: 'In' }));

/** Answers each print with the entries of the design, and keeps what it was asked for. */
const recordPrints = (): unknown[] => {
  const asked: unknown[] = [];
  server.use(
    http.post(PRINTS_URL, async ({ request }) => {
      asked.push(await request.json());
      return HttpResponse.json(cancelledEntriesPrintFixture);
    }),
  );
  return asked;
};

describe('CancelledEntriesPrintButton', () => {
  beforeEach(() => {
    signInWith([], mindraFixture);
  });

  it('prints the cancelled entries of the year on screen, whatever the other filters (UC 4.7 bước 10, Figma 1827:349973)', async () => {
    const print = stubPrint();
    const asked = recordPrints();
    renderButton('?year=2027&period=ap-2027-01&status=DRAFT&q=thuê&page=2');
    await pressPrint();

    const table = await screen.findByRole('table');
    expect(asked).toEqual([{ fiscalYear: 2027 }]);
    expect(
      within(table)
        .getAllByRole('row')
        .map((row) => [...row.children].map((cell) => cell.textContent)),
    ).toEqual([
      [
        'Số bút toán',
        'Ngày hạch toán',
        'Loại chứng từ',
        'Số chứng từ',
        'Diễn giải',
        'Tổng phát sinh',
        'Người hủy',
        'Thời điểm hủy',
        'Lý do hủy',
      ],
      [
        'BT-2027-00003',
        '15/01/2027',
        'Phiếu kế toán',
        'PKT-2027-00003',
        'Chi cá nhân ghi nhầm vào chi phí',
        '4.000.000',
        'Nguyễn Minh Khoa',
        '20/01/2027 09:30',
        'Chi cá nhân ghi nhầm',
      ],
      [
        'BT-2027-00007',
        '26/01/2027',
        'Phiếu kế toán',
        'PKT-2027-00007',
        'Chi tiếp khách tháng 1',
        '2.500.000',
        'Nguyễn Minh Khoa',
        '27/01/2027 15:20',
        'Ghi trùng hóa đơn',
      ],
    ]);
    expect(print).toHaveBeenCalledTimes(1);
  });

  it('writes the fiscal year at the top and the places to sign of the journal at the bottom', async () => {
    stubPrint();
    renderButton();
    await pressPrint();

    expect(
      await screen.findByRole('heading', { name: 'Bảng kê bút toán đã hủy' }),
    ).toBeInTheDocument();
    expect(
      [
        'Pháp nhân: Mindra',
        'Người in: Trần Thị Bình',
        'In lúc 17:00 31/01/2027',
        'Năm tài chính 2027 · 2 bút toán đã hủy · không thể hiện trên sổ',
        'Người lập sổ',
        'Kế toán trưởng',
        'Người đại diện theo pháp luật',
      ].filter((text) => !screen.queryByText(text)),
    ).toEqual([]);
    expect(screen.queryByText('Kỳ chưa khóa, số liệu còn thay đổi')).not.toBeInTheDocument();
  });

  it('prints the current fiscal year while the address names none', async () => {
    const print = stubPrint();
    const asked = recordPrints();
    const { queryClient } = renderButton();
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    await pressPrint();

    await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
    expect(asked).toEqual([{ fiscalYear: 2027 }]);
  });

  it('S2 prints nothing for a year without a cancelled entry, and says so (10b)', async () => {
    const print = stubPrint();
    server.use(
      http.post(PRINTS_URL, () =>
        HttpResponse.json(
          { code: EApiErrorCode.BookPrintEmpty, message: 'nothing' },
          { status: 422 },
        ),
      ),
    );
    renderButton('?year=2027');
    await pressPrint();

    expect(
      await findToast('Không có bút toán đã hủy nào để in. Hãy chọn năm khác'),
    ).toBeInTheDocument();
    expect(print).not.toHaveBeenCalled();
  });
});

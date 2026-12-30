import { StrictMode } from 'react';

import {
  BOOK_PRINT_ROWS_MAX,
  EApiErrorCode,
  EBooksVersion,
  EMisaEntryLabel,
  EMisaEntryState,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  findToast,
  generalJournalPrintFixture,
  mindraFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { GeneralJournalPrintButton } from './general-journal-print';

import type { IGeneralJournalPrint } from '@finny/shared';

const PRINTS_URL = '*/api/backend/general-journal/prints';

const renderButton = (searchParams = '') =>
  renderWithProviders(
    <StrictMode>
      <main>
        <GeneralJournalPrintButton />
      </main>
    </StrictMode>,
    { locale: 'vi', searchParams, hasUrlMemory: true },
  );

const stubPrint = () => vi.spyOn(window, 'print').mockImplementation(() => undefined);

const pressPrint = async (): Promise<void> =>
  userEvent.click(await screen.findByRole('button', { name: 'In' }));

/** Answers each print with `print`, and keeps what it was asked for. */
const answerWith = (print: Partial<IGeneralJournalPrint> = {}): unknown[] => {
  const asked: unknown[] = [];
  server.use(
    http.post(PRINTS_URL, async ({ request }) => {
      asked.push(await request.json());
      return HttpResponse.json({ ...generalJournalPrintFixture, ...print });
    }),
  );
  return asked;
};

const refuseWith = (code: string, status = 422): void => {
  server.use(http.post(PRINTS_URL, () => HttpResponse.json({ code, message: 'no' }, { status })));
};

const cellsOf = (row: HTMLElement | undefined): (string | null)[] =>
  within(row as HTMLElement)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

describe('GeneralJournalPrintButton', () => {
  beforeEach(() => {
    signInWith([], mindraFixture);
  });

  it('says above its lines that the hidden pay of every employee is among them (QT-59 d)', async () => {
    stubPrint();
    answerWith({ includesHiddenPay: true });
    renderButton('?employee=emp-12');
    await pressPrint();

    const notice = await screen.findByText('Gồm dòng lương đã ẩn của mọi nhân viên');
    expect(notice.nextElementSibling).toHaveTextContent('Kỳ chưa khóa, số liệu còn thay đổi');
  });

  it('S5 prints mẫu S03a-DN with every line, in the order of the book (Figma 1827:349092)', async () => {
    const print = stubPrint();
    const asked = answerWith();
    renderButton('?period=ap-2027-01&page=3');
    await pressPrint();

    const table = await screen.findByRole('table');
    expect(asked).toEqual([{ periodId: 'ap-2027-01' }]);
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['Ngày ghi sổ', 'Số bút toán', 'Số chứng từ', 'Diễn giải', 'TK', 'Nợ', 'Có']);
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(generalJournalPrintFixture.lines.length + 1);
    expect([cellsOf(rows[0]), cellsOf(rows[2]), cellsOf(rows.at(-1))]).toEqual([
      [
        '12/01/2027',
        'BT-2027-00002',
        'PKT-2027-00002',
        'Thuê văn phòng tháng 1',
        '6427',
        '30.000.000',
        '',
      ],
      [
        '12/01/2027',
        'BT-2027-00002',
        'PKT-2027-00002',
        'Thuê văn phòng tháng 1',
        '331',
        '',
        '33.000.000',
      ],
      ['', '', '', 'Tổng cộng', '', '68.200.000', '68.200.000'],
    ]);
    expect(rows.slice(0, -1).map((row) => `${cellsOf(row)[0]} ${cellsOf(row)[1]}`)).toEqual(
      generalJournalPrintFixture.lines.map(
        ({ postingDate, entryNumber }) =>
          `${postingDate.split('-').toReversed().join('/')} ${entryNumber}`,
      ),
    );
    expect(print).toHaveBeenCalledTimes(1);
  });

  it('writes who prints what and when at the top, and the three places to sign at the bottom (bước 7)', async () => {
    stubPrint();
    answerWith();
    renderButton();
    await pressPrint();

    expect(await screen.findByText('Pháp nhân: Mindra')).toBeInTheDocument();
    expect(
      [
        'Mẫu S03a-DN',
        'Người in: Trần Thị Bình',
        'In lúc 31/01/2027 17:00',
        'Từ 01/01/2027 đến 31/01/2027 · Bộ lọc: Version gốc, tất cả tài khoản',
        'Kỳ chưa khóa, số liệu còn thay đổi',
        'Người lập sổ',
        'Kế toán trưởng',
        'Người đại diện theo pháp luật',
      ].filter((text) => !screen.queryByText(text)),
    ).toEqual([]);
    expect(screen.getByRole('heading', { name: 'Sổ Nhật ký chung' })).toBeInTheDocument();
    expect(screen.getAllByText('(Ký, ghi rõ họ tên)')).toHaveLength(3);
    expect(screen.getByRole('main')).not.toContainElement(screen.getByRole('table'));
  });

  it('says nothing of an open period once every period of the print is locked', async () => {
    stubPrint();
    answerWith({ hasOpenPeriod: false });
    renderButton();
    await pressPrint();

    await screen.findByRole('table');
    expect(screen.queryByText('Kỳ chưa khóa, số liệu còn thay đổi')).not.toBeInTheDocument();
  });

  it('names the version and every filter that is on (quy-tac 764)', async () => {
    stubPrint();
    const asked = answerWith();
    renderButton(
      `?version=${EBooksVersion.Misa}&q=thuê&missingAttachment=true&misaState=${EMisaEntryState.Closed}&misaLabel=${EMisaEntryLabel.NeedsReexport}`,
    );
    await pressPrint();

    expect(
      await screen.findByText(
        'Từ 01/01/2027 đến 31/01/2027 · Bộ lọc: Version MISA, tất cả tài khoản, tìm "thuê", thiếu tệp, trạng thái Đã chốt, nhãn Cần xuất lại',
      ),
    ).toBeInTheDocument();
    expect(asked).toEqual([
      {
        version: EBooksVersion.Misa,
        q: 'thuê',
        missingAttachment: true,
        misaState: EMisaEntryState.Closed,
        misaLabel: EMisaEntryLabel.NeedsReexport,
      },
    ]);
  });

  it('names what the boxes of "Bộ lọc khác" were on, as the server has it (bước 7 and 8)', async () => {
    stubPrint();
    const asked = answerWith({
      filters: {
        account: { id: 'acc-331', code: '331', name: 'Phải trả cho người bán' },
        documentType: { id: 'dt-pkt', code: 'PKT', name: 'Phiếu kế toán' },
        partner: { id: 'pt-150', code: 'DT00150', name: 'Công ty Sông Hồng' },
        employee: null,
        createdBy: { id: 'u-kt', name: 'Nguyễn Minh Khoa' },
      },
    });
    renderButton(
      '?from=2027-01-10&to=2027-01-20&status=REVERSED&kind=NORMAL&documentType=dt-pkt&account=acc-331&partner=pt-150&createdBy=u-kt',
    );
    await pressPrint();

    expect(
      await screen.findByText(
        /Bộ lọc: Version gốc, tài khoản 331 Phải trả cho người bán, đối tượng DT00150 Công ty Sông Hồng, trạng thái Đã bị đảo, loại bút toán Thông thường, loại chứng từ Phiếu kế toán, người lập Nguyễn Minh Khoa$/,
      ),
    ).toBeInTheDocument();
    expect(asked).toEqual([
      {
        from: '2027-01-10',
        to: '2027-01-20',
        status: 'REVERSED',
        kind: 'NORMAL',
        documentTypeId: 'dt-pkt',
        accountId: 'acc-331',
        partnerId: 'pt-150',
        createdById: 'u-kt',
      },
    ]);
  });

  it('keeps hidden the text of pay the reader may not see (quy-tac 817)', async () => {
    stubPrint();
    answerWith({
      lines: generalJournalPrintFixture.lines
        .slice(0, 1)
        .map((line) => ({ ...line, description: null })),
    });
    renderButton();
    await pressPrint();

    const table = await screen.findByRole('table');
    expect(cellsOf(within(table).getAllByRole('row')[1])[3]).toBe('Dòng lương (đã ẩn chi tiết)');
  });

  it('asks once while a print is on its way, and says so on the button', async () => {
    const print = stubPrint();
    const answer = Promise.withResolvers<undefined>();
    const asked = vi.fn();
    server.use(
      http.post(PRINTS_URL, async () => {
        asked();
        await answer.promise;
        return HttpResponse.json(generalJournalPrintFixture);
      }),
    );
    renderButton();
    const button = await screen.findByRole('button', { name: 'In' });
    act(() => {
      button.click();
      button.click();
    });

    expect(await screen.findByRole('button', { name: 'Đang in…' })).toBeDisabled();
    expect(print).not.toHaveBeenCalled();
    answer.resolve(undefined);

    await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
    expect(asked).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'In' })).toBeEnabled();
  });

  it('takes the print off the page once the browser is done with it, and prints again when asked', async () => {
    const print = stubPrint();
    renderButton();
    await pressPrint();
    await screen.findByRole('table');

    act(() => {
      window.dispatchEvent(new Event('afterprint'));
    });
    await waitFor(() => expect(screen.queryByRole('table')).not.toBeInTheDocument());

    await pressPrint();
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(print).toHaveBeenCalledTimes(2);
  });

  it.each([
    {
      reason: 'no line is left',
      code: EApiErrorCode.BookPrintEmpty,
      status: 422,
      text: 'Không có dòng nào để in. Hãy đổi điều kiện lọc',
    },
    {
      reason: 'there are too many lines',
      code: EApiErrorCode.BookPrintTooLong,
      status: 422,
      text: `Bản in có hơn ${BOOK_PRINT_ROWS_MAX.toLocaleString('vi-VN')} dòng. Hãy thu hẹp điều kiện lọc rồi in lại`,
    },
    {
      reason: 'the reader lost the right',
      code: EApiErrorCode.PermissionDenied,
      status: 403,
      text: 'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
    },
  ])('prints nothing when $reason, says why, and can be asked again', async (refusal) => {
    const print = stubPrint();
    refuseWith(refusal.code, refusal.status);
    renderButton();
    await pressPrint();

    expect(await findToast(refusal.text)).toBeInTheDocument();
    expect(print).not.toHaveBeenCalled();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    answerWith();
    await pressPrint();
    await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
  });
});

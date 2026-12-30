import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { TRACE_STATE } from '@/features/journal';
import {
  generalJournalLineFixtures,
  generalJournalNoEntriesPageFixture,
  generalJournalNoMatchPageFixture,
  generalJournalPageFixture,
  mindraFixture,
  misaGeneralJournalPageFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { GeneralJournal } from './general-journal';

import type { IGeneralJournalPage } from '../types';

const JOURNAL_URL = '*/general-journal';

const cells = (...actions: EPermissionAction[]) =>
  actions.map((action) => composePermissionCode(EAuditModule.Fin13, action));

const answerWith = (page: IGeneralJournalPage): void => {
  server.use(http.get(JOURNAL_URL, () => HttpResponse.json(page)));
};

const renderJournal = (searchParams = '') => {
  const onUrlUpdate = vi.fn<(update: { queryString: string }) => void>();
  const app = renderWithProviders(
    <GeneralJournal
      forbidden={<p>no access</p>}
      loading={<p>loading rows</p>}
      renderError={({ onRetry, requestId }) => (
        <button onClick={onRetry} type="button">{`retry ${requestId ?? 'none'}`}</button>
      )}
    />,
    { locale: 'vi', searchParams, hasUrlMemory: true, onUrlUpdate },
  );
  const lastUrl = (): string | undefined => onUrlUpdate.mock.lastCall?.[0].queryString;
  return { ...app, lastUrl };
};

const cellsOf = (row: HTMLElement): (string | null)[] =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

describe('GeneralJournal', () => {
  beforeEach(() => {
    signInWith(cells(EPermissionAction.View, EPermissionAction.Create), mindraFixture);
  });

  it('lists the lines of the posted entries with the ten columns of the design (Figma 738:45410)', async () => {
    renderJournal();

    expect(screen.getByText('loading rows')).toBeInTheDocument();
    const table = await screen.findByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual([
      'Ngày hạch toán',
      'Số bút toán',
      'Số chứng từ',
      'Ngày chứng từ',
      'Diễn giải',
      'TK',
      'TK đối ứng',
      'Nợ',
      'Có',
      'Ngày ghi sổ',
    ]);

    const rows = within(table).getAllByRole('row');
    // The header, the twelve lines and "Tổng cộng".
    expect(rows).toHaveLength(14);
    expect(cellsOf(rows[1] as HTMLElement)).toEqual([
      '12/01/2027',
      'BT-2027-00002',
      'PKT-2027-00002',
      '12/01/2027',
      'Thuê văn phòng tháng 1',
      '6427',
      '331',
      '30.000.000',
      '',
      '14/01/2027',
    ]);
    expect(cellsOf(rows[3] as HTMLElement).slice(5, 9)).toEqual([
      '331',
      '6427, 133',
      '',
      '33.000.000',
    ]);
  });

  it('heads the card with the company, the days and the number of lines', async () => {
    renderJournal();

    expect(
      await screen.findByRole('heading', { level: 2, name: 'Nhật ký chung · Mindra' }),
    ).toBeInTheDocument();
    expect(screen.getByText('01/01/2027 – 31/01/2027 · 12 dòng phát sinh')).toBeInTheDocument();
  });

  it('sums both sides in the row "Tổng cộng", from what the server counted', async () => {
    renderJournal();

    const rows = within(await screen.findByRole('table')).getAllByRole('row');
    expect(cellsOf(rows.at(-1) as HTMLElement)).toEqual([
      '',
      '',
      '',
      '',
      'Tổng cộng',
      '',
      '',
      '68.200.000',
      '68.200.000',
      '',
    ]);
  });

  it('opens an entry from its number, on the line of the row (QT-40 c; UC 4.9 bước 3)', async () => {
    const { router } = renderJournal();

    const links = await screen.findAllByRole('link', { name: 'BT-2027-00002' });
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/ledger/entries/je-2?line=je-2-line-1',
      '/ledger/entries/je-2?line=je-2-line-2',
      '/ledger/entries/je-2?line=je-2-line-3',
    ]);
    await userEvent.click(links[1] as HTMLElement);

    await waitFor(() => expect(router.state.location.pathname).toBe('/ledger/entries/je-2'));
    // The page of the entry offers "Quay lại" (bước 5).
    expect(router.state.location.state).toEqual(TRACE_STATE);
  });

  it('writes a payroll line whose details are hidden without its description', async () => {
    const [line] = generalJournalLineFixtures;
    if (!line) throw new Error('the fixture holds lines');
    answerWith({
      ...generalJournalPageFixture,
      items: [{ ...line, description: null, payrollMasked: true }],
    });
    renderJournal();

    expect(await screen.findByRole('cell', { name: 'Dòng lương (đã ẩn chi tiết)' })).toBeVisible();
  });

  it('says that the hidden pay of every employee is in it, though one is asked for (QT-59 d)', async () => {
    const everyone = 'Gồm dòng lương đã ẩn của mọi nhân viên';
    const { unmount } = renderJournal();
    await screen.findByRole('table');
    expect(screen.queryByText(everyone)).not.toBeInTheDocument();
    unmount();

    const { items, meta } = generalJournalPageFixture;
    server.use(
      http.get('*/general-journal', () =>
        HttpResponse.json({ items, meta: { ...meta, includesHiddenPay: true } }),
      ),
    );
    renderJournal('?employee=emp-12');

    expect(await screen.findByText(everyone)).toBeInTheDocument();
  });

  it('says how many entries wait to be exported to MISA again (UC 4.7, 11b)', async () => {
    answerWith({
      ...generalJournalPageFixture,
      meta: { ...generalJournalPageFixture.meta, needsMisaReexportCount: 1 },
    });
    renderJournal();

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Có 1 bút toán cần xuất lại sang MISA',
    );
  });

  it('says nothing about MISA while no entry waits', async () => {
    renderJournal();

    await screen.findByRole('table');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('asks for what the address describes', async () => {
    const asked = vi.fn<(search: string) => void>();
    server.use(
      http.get(JOURNAL_URL, ({ request }) => {
        asked(new URL(request.url).search);
        return HttpResponse.json(generalJournalPageFixture);
      }),
    );
    renderJournal('?period=ap-2026-12&q=thuê&missingAttachment=true&page=2');

    await screen.findByRole('table');
    const search = new URLSearchParams(asked.mock.lastCall?.[0]);
    expect(Object.fromEntries(search)).toEqual({
      page: '2',
      periodId: 'ap-2026-12',
      q: 'thuê',
      missingAttachment: 'true',
    });
  });

  it('opens on the current period when the address names one of another company', async () => {
    server.use(
      http.get(JOURNAL_URL, ({ request }) => {
        const isRefused = new URL(request.url).searchParams.has('periodId');
        return isRefused
          ? HttpResponse.json({ code: EApiErrorCode.ValidationFailed }, { status: 400 })
          : HttpResponse.json(generalJournalPageFixture);
      }),
    );
    renderJournal('?period=ap-of-hoan-long');

    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /retry/ })).not.toBeInTheDocument();
  });

  it('writes the page chosen to the address', async () => {
    const user = userEvent.setup();
    answerWith({
      ...generalJournalPageFixture,
      meta: { ...generalJournalPageFixture.meta, total: 120, totalPages: 3 },
    });
    const { lastUrl } = renderJournal();

    await screen.findByRole('table');
    await user.click(screen.getByRole('button', { name: 'Trang sau' }));

    expect(lastUrl()).toBe('?page=2');
  });

  describe('without a line to show (UC 4.7, 8)', () => {
    it('invites to add an entry when the days hold none (8b; Figma 1475:261440)', async () => {
      answerWith(generalJournalNoMatchPageFixture);
      renderJournal();

      expect(await screen.findByText('Không tìm thấy kết quả phù hợp')).toBeInTheDocument();
      expect(
        screen.getByText('Khoảng ngày 01/01/2027 – 31/01/2027 chưa có bút toán đã ghi sổ.'),
      ).toBeInTheDocument();
      expect(screen.getByText('01/01/2027 – 31/01/2027 · 0 dòng phát sinh')).toBeInTheDocument();
      expect(await screen.findByRole('link', { name: 'Thêm bút toán' })).toHaveAttribute(
        'href',
        '/ledger/entries/new',
      );
      expect(screen.queryByRole('button', { name: 'Bỏ lọc' })).not.toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    it('says so when the company has no entry at all (8a)', async () => {
      answerWith(generalJournalNoEntriesPageFixture);
      renderJournal('?q=thuê');

      expect(
        await screen.findByText('Mindra chưa có bút toán nào. Hãy bấm Thêm bút toán'),
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Thêm bút toán' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Bỏ lọc' })).not.toBeInTheDocument();
    });

    it.each([
      ['the company has no entry (8a)', '', generalJournalNoEntriesPageFixture],
      ['the filters keep nothing (8b)', '?q=thuê', generalJournalNoMatchPageFixture],
    ])('does not point at "Thêm bút toán" to a reader when %s', async (_, address, page) => {
      signInWith(cells(EPermissionAction.View), mindraFixture);
      answerWith(page);
      renderJournal(address);

      const sentence = page.meta.companyHasEntries
        ? 'Không tìm thấy kết quả phù hợp'
        : 'Mindra chưa có bút toán nào';
      expect(await screen.findByText(sentence)).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Thêm bút toán' })).not.toBeInTheDocument();
    });

    it('8b offers "Bỏ lọc" and "Thêm bút toán" when the filters keep nothing (Figma 1475:262038)', async () => {
      const user = userEvent.setup();
      answerWith(generalJournalNoMatchPageFixture);
      const { lastUrl } = renderJournal(
        '?period=ap-2026-12&q=thuê&missingAttachment=true&status=POSTED&kind=NORMAL&documentType=dt-pkt&account=acc-331&employee=emp-12&createdBy=u-kt',
      );

      expect(await screen.findByText('Không tìm thấy kết quả phù hợp')).toBeInTheDocument();
      expect(screen.queryByText(/^Khoảng ngày/)).not.toBeInTheDocument();
      expect(await screen.findByRole('link', { name: 'Thêm bút toán' })).toHaveAttribute(
        'href',
        '/ledger/entries/new',
      );

      await user.click(screen.getByRole('button', { name: 'Bỏ lọc' }));
      // The period is not a filter: it stays.
      expect(lastUrl()).toBe('?period=ap-2026-12');
    });

    it('8b keeps the days chosen in place of a period as well', async () => {
      answerWith(generalJournalNoMatchPageFixture);
      const { lastUrl } = renderJournal('?from=2027-01-10&to=2027-01-20&partner=pt-150');

      await userEvent.click(await screen.findByRole('button', { name: 'Bỏ lọc' }));

      expect(lastUrl()).toBe('?from=2027-01-10&to=2027-01-20');
    });

    it('offers the way back from a page past the last one', async () => {
      const user = userEvent.setup();
      answerWith({ ...generalJournalPageFixture, items: [] });
      const { lastUrl } = renderJournal('?page=9');

      await user.click(await screen.findByRole('button', { name: 'Bỏ lọc' }));

      expect(lastUrl()).toBe('');
    });
  });

  describe('in the MISA version (UC 4.18 bước 1; Figma 1680:304636)', () => {
    const MISA = '?version=MISA&period=ap-2027-01';
    const rowOf = async (entryNumber: string): Promise<HTMLElement> => {
      const [link] = await screen.findAllByRole('link', { name: entryNumber });
      const row = link?.closest('tr');
      if (!row) throw new Error(`No row of ${entryNumber}`);
      return row;
    };

    it('has the columns of the original, then the state and the labels of the entry', async () => {
      renderJournal(MISA);

      const table = await screen.findByRole('table');
      const headers = within(table).getAllByRole('columnheader');
      expect(headers.map((header) => header.textContent).slice(9)).toEqual([
        'Ngày ghi sổ',
        'Trạng thái',
        'Nhãn',
      ]);
      expect(cellsOf(await rowOf('BT-2027-00002')).slice(9)).toEqual([
        '14/01/2027',
        'Chưa chốt',
        'Đã sửa khác version gốcVersion gốc đã đổi, kiểm lại',
      ]);
      expect(cellsOf(await rowOf('BT-2027-00004')).slice(10)).toEqual([
        'Chưa chốt',
        'Để lại, chưa chốt',
      ]);
      expect(cellsOf(await rowOf('BT-2027-00005')).slice(10)).toEqual(['Đã chốt', 'Cần xuất lại']);
      expect(cellsOf(await rowOf('BT-2027-00003')).slice(10)).toEqual(['Đã chốt', '—']);
      const total = within(table).getAllByRole('row').at(-1) as HTMLElement;
      expect(cellsOf(total)).toHaveLength(headers.length);
    });

    it('opens the entry of that version, which knows the list it was opened from', async () => {
      const { router } = renderJournal(`${MISA}&misaState=OPEN&page=2`);

      const [link] = await screen.findAllByRole('link', { name: 'BT-2027-00002' });
      expect(link).toHaveAttribute('href', '/ledger/entries/je-2/misa?line=je-2-line-1');
      await userEvent.click(link as HTMLElement);

      await waitFor(() => expect(router.state.location.pathname).toBe('/ledger/entries/je-2/misa'));
      expect(router.state.location.state).toEqual({
        ...TRACE_STATE,
        misaList: '/ledger/journal?version=MISA&period=ap-2027-01&page=2&misaState=OPEN',
      });
    });

    it('asks for the version with its filters, and for neither of them in the original', async () => {
      const asked: Record<string, string>[] = [];
      server.use(
        http.get(JOURNAL_URL, ({ request }) => {
          asked.push(Object.fromEntries(new URL(request.url).searchParams));
          return HttpResponse.json(misaGeneralJournalPageFixture);
        }),
      );
      const { unmount } = renderJournal('?version=MISA&misaState=CLOSED&misaLabel=EDITED');
      await screen.findByRole('table');
      unmount();
      renderJournal('?misaState=CLOSED&misaLabel=EDITED');
      await screen.findByRole('table');

      expect(asked).toEqual([
        expect.objectContaining({ version: 'MISA', misaState: 'CLOSED', misaLabel: 'EDITED' }),
        expect.not.objectContaining({ misaState: 'CLOSED' }),
      ]);
      expect(asked[1]).not.toHaveProperty('misaLabel');
    });

    it('takes off the state and the label with "Bỏ lọc", and stays in the version', async () => {
      answerWith(generalJournalNoMatchPageFixture);
      const { lastUrl } = renderJournal(`${MISA}&misaState=OPEN&misaLabel=EDITED`);

      await userEvent.click(await screen.findByRole('button', { name: 'Bỏ lọc' }));

      expect(lastUrl()).toBe('?version=MISA&period=ap-2027-01');
    });
  });

  it('gives way to the refusal when the backend refuses the journal', async () => {
    server.use(http.get(JOURNAL_URL, () => HttpResponse.json({}, { status: 403 })));
    renderJournal();

    expect(await screen.findByText('no access')).toBeInTheDocument();
  });

  it('offers to read again when the journal cannot be read, with the id of the request', async () => {
    const user = userEvent.setup();
    server.use(
      http.get(JOURNAL_URL, () =>
        HttpResponse.json({}, { status: 500, headers: { 'x-request-id': 'req-7' } }),
      ),
    );
    renderJournal();

    const retry = await screen.findByRole('button', { name: 'retry req-7' });
    answerWith(generalJournalPageFixture);
    await user.click(retry);

    expect(await screen.findByRole('table')).toBeInTheDocument();
  });
});

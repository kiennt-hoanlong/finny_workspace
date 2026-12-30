import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { accountingOverviewFixture, makeAccount, renderWithProviders, server } from '@/test-utils';

import { GeneralJournalToolbar } from './general-journal-toolbar';

const renderToolbar = (searchParams = '') => {
  const onUrlUpdate = vi.fn<(update: { queryString: string }) => void>();
  renderWithProviders(<GeneralJournalToolbar />, {
    locale: 'vi',
    searchParams,
    hasUrlMemory: true,
    onUrlUpdate,
  });
  const lastUrl = (): string | undefined => onUrlUpdate.mock.lastCall?.[0].queryString;
  return { lastUrl };
};

const findPeriod = () => screen.findByRole('combobox', { name: 'Khoảng thời gian' });

/** The panel of "Bộ lọc khác", which the button opens: its name counts the boxes in use. */
const openMoreFilters = async (name = 'Bộ lọc khác') => {
  await userEvent.click(screen.getByRole('button', { name }));
  return within(await screen.findByRole('dialog', { name: 'Bộ lọc khác' }));
};

beforeAll(() => {
  // jsdom has no layout: the lists scroll their active row into view.
  Element.prototype.scrollIntoView = vi.fn();
});

describe('GeneralJournalToolbar', () => {
  it('opens on the current period, named by its days (Figma 738:45410)', async () => {
    renderToolbar();

    expect(await findPeriod()).toHaveTextContent('01/01/2027 – 31/01/2027');
    expect(screen.getByRole('searchbox', { name: 'Tìm theo số chứng từ, diễn giải' })).toHaveValue(
      '',
    );
    expect(screen.getByRole('checkbox', { name: 'Thiếu tệp' })).not.toBeChecked();
  });

  it('shows what the address holds', async () => {
    renderToolbar('?period=ap-2026-12&q=thuê&missingAttachment=true');

    expect(await findPeriod()).toHaveTextContent('01/12/2026 – 31/12/2026');
    expect(screen.getByRole('searchbox')).toHaveValue('thuê');
    expect(screen.getByRole('checkbox', { name: 'Thiếu tệp' })).toBeChecked();
  });

  it('names the current period when the address holds one the company does not have', async () => {
    server.use(
      http.get('*/accounting/overview', () =>
        HttpResponse.json({ ...accountingOverviewFixture, currentPeriodId: 'ap-2026-12' }),
      ),
    );
    renderToolbar('?period=ap-of-hoan-long');

    expect(await findPeriod()).toHaveTextContent('01/12/2026 – 31/12/2026');
  });

  it('writes the period chosen to the address, and goes back to page 1', async () => {
    const user = userEvent.setup();
    const { lastUrl } = renderToolbar('?page=3');

    await user.click(await findPeriod());
    await user.click(screen.getByRole('option', { name: '01/12/2026 – 31/12/2026' }));

    expect(lastUrl()).toBe('?period=ap-2026-12');
  });

  describe('"Khoảng ngày khác" (UC 4.7 bước 1 and 8)', () => {
    const getDays = () =>
      ['Từ ngày', 'Đến ngày'].map((name) => screen.getByRole('textbox', { name }));

    it('opens two days on those of the period on screen, in place of it', async () => {
      const { lastUrl } = renderToolbar('?period=ap-2026-12&page=3');

      await userEvent.click(await findPeriod());
      await userEvent.click(screen.getByRole('option', { name: 'Khoảng ngày khác' }));

      expect(lastUrl()).toBe('?from=2026-12-01&to=2026-12-31');
      expect(await findPeriod()).toHaveTextContent('Khoảng ngày khác');
      const [from, to] = getDays();
      expect(from).toHaveValue('01/12/2026');
      expect(to).toHaveValue('31/12/2026');
    });

    it('writes the days chosen, and gives way to a period', async () => {
      const { lastUrl } = renderToolbar('?from=2027-01-01&to=2027-01-31&page=2');
      await findPeriod();
      const [from] = getDays();

      await userEvent.clear(from as HTMLElement);
      await userEvent.type(from as HTMLElement, '10/01/2027');
      await waitFor(() => expect(lastUrl()).toBe('?from=2027-01-10&to=2027-01-31'));

      await userEvent.click(await findPeriod());
      await userEvent.click(screen.getByRole('option', { name: '01/12/2026 – 31/12/2026' }));
      expect(lastUrl()).toBe('?period=ap-2026-12');
      expect(screen.queryByRole('textbox', { name: 'Từ ngày' })).not.toBeInTheDocument();
    });

    it('1c refuses days that run backwards, and keeps the journal of the days before', async () => {
      const { lastUrl } = renderToolbar('?from=2027-01-10&to=2027-01-20');
      await findPeriod();
      const [, to] = getDays();

      await userEvent.clear(to as HTMLElement);
      await userEvent.type(to as HTMLElement, '05/01/2027');

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc. Hãy chọn lại',
      );
      expect(lastUrl()).toBeUndefined();
    });
  });

  it('writes the mark "Thiếu tệp", and takes it off the address when unticked', async () => {
    const user = userEvent.setup();
    const { lastUrl } = renderToolbar('?page=2');

    await user.click(screen.getByRole('checkbox', { name: 'Thiếu tệp' }));
    expect(lastUrl()).toBe('?missingAttachment=true');

    await user.click(screen.getByRole('checkbox', { name: 'Thiếu tệp' }));
    expect(lastUrl()).toBe('');
  });

  it('writes the search once the box is left', async () => {
    const user = userEvent.setup();
    const { lastUrl } = renderToolbar('?page=2');

    await user.type(screen.getByRole('searchbox'), 'thuê');
    await user.tab();

    await waitFor(() => expect(lastUrl()).toBe('?q=thuê'));
  });

  it('leaves the period out when the periods cannot be read: the journal still opens', async () => {
    server.use(http.get('*/accounting/overview', () => HttpResponse.json({}, { status: 500 })));
    renderToolbar();

    expect(await screen.findByRole('searchbox')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('combobox', { name: 'Khoảng thời gian' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('combobox', { name: 'Version' })).toBeInTheDocument();
  });
});

describe('"Bộ lọc khác" (UC 4.7 bước 8; Figma 3424:604285)', () => {
  const PAYABLES = makeAccount({ id: 'acc-331', code: '331', name: 'Phải trả cho người bán' });

  beforeEach(() => {
    server.use(http.get('*/accounts', () => HttpResponse.json([PAYABLES])));
  });

  it('has the six boxes of the design, each on "Tất cả" at first', async () => {
    renderToolbar();
    const panel = await openMoreFilters();

    const shown = [
      'Trạng thái',
      'Loại bút toán',
      'Loại chứng từ',
      'Tài khoản',
      'Đối tượng',
      'Người lập',
    ].map((name) => {
      const box = panel.getByRole('combobox', { name });
      return box.getAttribute('placeholder') ?? box.textContent;
    });
    expect(shown).toEqual(Array.from({ length: 6 }, () => 'Tất cả'));
    expect(panel.getAllByRole('combobox')).toHaveLength(6);
  });

  it('writes each box to the address, counts them, and goes back to page 1', async () => {
    const { lastUrl } = renderToolbar('?page=3');
    const panel = await openMoreFilters();
    const choose = async (box: string, option: string): Promise<void> => {
      await userEvent.click(panel.getByRole('combobox', { name: box }));
      await userEvent.click(await panel.findByRole('option', { name: new RegExp(option) }));
    };

    await choose('Trạng thái', 'Đã bị đảo');
    expect(lastUrl()).toBe('?status=REVERSED');
    await choose('Loại bút toán', 'Thông thường');
    await choose('Loại chứng từ', 'Phiếu thu cũ · Ngừng dùng');
    await choose('Tài khoản', 'Phải trả cho người bán');
    await choose('Người lập', 'Trần Thị Bình');

    await waitFor(() =>
      expect(Object.fromEntries(new URLSearchParams(lastUrl()))).toEqual({
        status: 'REVERSED',
        kind: 'NORMAL',
        documentType: 'dt-old',
        account: 'acc-331',
        createdBy: 'u-ketoan',
      }),
    );
    expect(screen.getByRole('button', { name: 'Bộ lọc khác (5)' })).toBeInTheDocument();
  });

  it('finds a partner or an employee in "Đối tượng", one of the two at a time', async () => {
    const { lastUrl } = renderToolbar('?partner=pt-150');
    const panel = await openMoreFilters('Bộ lọc khác (1)');
    const party = panel.getByRole('combobox', { name: 'Đối tượng' });

    await userEvent.click(party);
    await userEvent.click(
      await panel.findByRole('option', { name: /Lê Thị An Nhiên · Đã nghỉ việc/ }),
    );

    expect(lastUrl()).toBe('?employee=emp-31');
    await waitFor(() => expect(party).toHaveValue('NV0031 · Lê Thị An Nhiên · Đã nghỉ việc'));
    expect(screen.getByRole('button', { name: 'Bộ lọc khác (1)' })).toBeInTheDocument();

    await userEvent.click(party);
    await userEvent.click(await panel.findByRole('option', { name: 'Tất cả' }));
    expect(lastUrl()).toBe('');
  });

  it('says so when the address names somebody who made no entry of the company', async () => {
    renderToolbar('?createdBy=u-elsewhere');
    const panel = await openMoreFilters('Bộ lọc khác (1)');

    await waitFor(() =>
      expect(panel.getByRole('combobox', { name: 'Người lập' })).toHaveTextContent(
        'Người lập không có trong danh sách',
      ),
    );
  });
});

describe('"Version" above the journal (UC 4.7 bước 14, UC 4.18 bước 1)', () => {
  const findVersion = () => screen.findByRole('combobox', { name: 'Version' });

  it('opens on the original, without the filters of the MISA version (S4)', async () => {
    renderToolbar();

    expect(await findVersion()).toHaveTextContent('Version gốc');
    const panel = await openMoreFilters();
    expect(panel.getByRole('combobox', { name: 'Trạng thái' })).toBeInTheDocument();
    expect(panel.queryByRole('combobox', { name: 'Nhãn' })).not.toBeInTheDocument();
  });

  it('has the filters of the original in the MISA version, after its own two', async () => {
    renderToolbar('?version=MISA&status=REVERSED');
    const panel = await openMoreFilters('Bộ lọc khác (1)');

    expect(panel.getAllByRole('combobox')).toHaveLength(8);
    expect(panel.getByRole('combobox', { name: 'Trạng thái' })).toHaveTextContent('Tất cả');
    expect(panel.getByRole('combobox', { name: 'Trạng thái ở version gốc' })).toHaveTextContent(
      'Đã bị đảo',
    );
  });

  it('writes the version chosen, keeps the other filters, and goes back to page 1', async () => {
    const { lastUrl } = renderToolbar('?period=ap-2026-12&q=thuê&missingAttachment=true&page=3');

    await userEvent.click(await findVersion());
    await userEvent.click(screen.getByRole('option', { name: 'Version MISA' }));

    expect(lastUrl()).toBe('?period=ap-2026-12&q=thuê&missingAttachment=true&version=MISA');
    expect(screen.getByRole('button', { name: 'Bộ lọc khác' })).toBeInTheDocument();
  });

  it('drops the filters only the MISA version has once back to the original', async () => {
    const { lastUrl } = renderToolbar('?version=MISA&misaState=OPEN&misaLabel=EDITED&page=2');

    await userEvent.click(await findVersion());
    await userEvent.click(screen.getByRole('option', { name: 'Version gốc' }));

    expect(lastUrl()).toBe('');
    expect(screen.getByRole('button', { name: 'Bộ lọc khác' })).toBeInTheDocument();
  });

  it('filters by the state and by a label, counts them on the button, and goes back to page 1', async () => {
    const { lastUrl } = renderToolbar('?version=MISA&page=2');

    await userEvent.click(screen.getByRole('button', { name: 'Bộ lọc khác' }));
    await userEvent.click(screen.getByRole('combobox', { name: 'Trạng thái' }));
    await userEvent.click(screen.getByRole('option', { name: 'Chưa chốt' }));
    expect(lastUrl()).toBe('?version=MISA&misaState=OPEN');
    expect(screen.getByRole('button', { name: 'Bộ lọc khác (1)' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('combobox', { name: 'Nhãn' }));
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Tất cả',
      'Đã sửa khác version gốc',
      'Để lại, chưa chốt',
      'Version gốc đã đổi, kiểm lại',
      'Cần xuất lại',
    ]);
    await userEvent.click(screen.getByRole('option', { name: 'Version gốc đã đổi, kiểm lại' }));
    expect(lastUrl()).toBe('?version=MISA&misaState=OPEN&misaLabel=ORIGINAL_CHANGED');
    expect(screen.getByRole('button', { name: 'Bộ lọc khác (2)' })).toBeInTheDocument();
  });

  it('takes a filter off with "Tất cả"', async () => {
    const { lastUrl } = renderToolbar('?version=MISA&misaState=CLOSED');

    await userEvent.click(screen.getByRole('button', { name: 'Bộ lọc khác (1)' }));
    await userEvent.click(screen.getByRole('combobox', { name: 'Trạng thái' }));
    await userEvent.click(screen.getByRole('option', { name: 'Tất cả' }));

    expect(lastUrl()).toBe('?version=MISA');
    expect(screen.getByRole('button', { name: 'Bộ lọc khác' })).toBeInTheDocument();
  });
});

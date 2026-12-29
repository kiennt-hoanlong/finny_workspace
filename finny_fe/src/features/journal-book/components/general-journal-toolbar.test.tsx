import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { accountingOverviewFixture, renderWithProviders, server } from '@/test-utils';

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

describe('"Version" above the journal (UC 4.7 bước 14, UC 4.18 bước 1)', () => {
  const findVersion = () => screen.findByRole('combobox', { name: 'Version' });

  it('opens on the original, without the filters of the MISA version (S4)', async () => {
    renderToolbar();

    expect(await findVersion()).toHaveTextContent('Version gốc');
    expect(screen.queryByRole('button', { name: /Bộ lọc khác/ })).not.toBeInTheDocument();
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
    expect(screen.queryByRole('button', { name: /Bộ lọc khác/ })).not.toBeInTheDocument();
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

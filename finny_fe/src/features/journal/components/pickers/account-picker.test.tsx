import { useState } from 'react';

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { makeAccount, renderWithProviders, server } from '@/test-utils';

import { AccountPicker } from './account-picker';
import { POSTING_ACCOUNT_FILTER } from './use-account-options';

import type { IAccountListFilter, IAccountView } from '@finny/shared';

const PAYABLE = makeAccount({
  id: 'a-331',
  code: '331',
  name: 'Phải trả cho người bán',
  tracksPartner: true,
});
const RENT = makeAccount({ id: 'a-6427', code: '6427', name: 'Chi phí dịch vụ mua ngoài' });
const INPUT_VAT = makeAccount({ id: 'a-133', code: '133', name: 'Thuế GTGT được khấu trừ' });

/** The chart as the backend lists it; `searches` keeps the query string of each read. */
const serveAccounts = (accounts: IAccountView[] = [INPUT_VAT, PAYABLE, RENT]) => {
  const searches: string[] = [];
  server.use(
    http.get('*/accounts', ({ request }) => {
      searches.push(new URL(request.url).search);
      return HttpResponse.json(accounts);
    }),
  );
  return searches;
};

interface IHarnessProps {
  initial?: string | null;
  filter?: IAccountListFilter;
  isClearable?: boolean;
  onPick?: (id: string | null, account?: IAccountView) => void;
}

/** A picker that keeps its choice, as a form or a filter would. */
const Harness = ({ initial = null, filter, isClearable, onPick }: IHarnessProps) => {
  const [value, setValue] = useState(initial);
  return (
    <AccountPicker
      aria-label="Tài khoản"
      filter={filter}
      isClearable={isClearable}
      value={value}
      onValueChange={(id, account) => {
        setValue(id);
        onPick?.(id, account);
      }}
    />
  );
};

const getField = () => screen.getByRole<HTMLInputElement>('combobox', { name: 'Tài khoản' });
const getRows = () =>
  within(screen.getByRole('listbox'))
    .getAllByRole('option')
    .map((option) => option.textContent);

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('AccountPicker', () => {
  it.each([
    ['cannot be read', () => new HttpResponse(null, { status: 500 })],
    ['has it no more', () => HttpResponse.json([PAYABLE])],
  ])('shows the account its holder has when the list %s', async (_case, answer) => {
    server.use(http.get('*/accounts', answer));
    renderWithProviders(
      <AccountPicker
        aria-label="Tài khoản"
        onValueChange={vi.fn()}
        selected={{ id: RENT.id, code: RENT.code, name: RENT.name }}
        value={RENT.id}
      />,
      { locale: 'vi' },
    );

    await waitFor(() => expect(getField()).toHaveValue('6427 · Chi phí dịch vụ mua ngoài'));
  });

  it('shows the account chosen by its number and name', async () => {
    serveAccounts();
    renderWithProviders(<Harness initial="a-331" />, { locale: 'vi' });

    await waitFor(() => expect(getField()).toHaveValue('331 · Phải trả cho người bán'));
  });

  it('narrows the chart by the start of a number or part of a name, and gives the row taken', async () => {
    serveAccounts();
    const onPick = vi.fn();
    renderWithProviders(<Harness onPick={onPick} />, { locale: 'vi' });

    await userEvent.type(getField(), '13');
    await screen.findByRole('option', { name: /133/ });
    const byNumber = getRows();
    await userEvent.clear(getField());
    await userEvent.type(getField(), 'phai tra');
    const byName = getRows();
    await userEvent.click(screen.getByRole('option', { name: /331/ }));

    expect([byNumber, byName]).toEqual([
      ['133Thuế GTGT được khấu trừ'],
      ['331Phải trả cho người bán'],
    ]);
    expect(onPick).toHaveBeenLastCalledWith('a-331', PAYABLE);
    expect(getField()).toHaveValue('331 · Phải trả cho người bán');
  });

  it('asks the chart for the accounts the caller wants', async () => {
    const searches = serveAccounts();
    renderWithProviders(<Harness filter={POSTING_ACCOUNT_FILTER} />, { locale: 'vi' });

    await waitFor(() => expect(searches).toHaveLength(1));
    const asked = new URLSearchParams(searches[0]);
    expect([asked.get('isPostable'), asked.get('postingLocked')]).toEqual(['true', 'false']);
  });

  it('leaves out the parents the chart sends to place what it found', async () => {
    const parent = makeAccount({ id: 'a-642', code: '642', name: 'Cấp trên', isPostable: false });
    const locked = makeAccount({ id: 'a-64', code: '64', name: 'Khóa', postingLocked: true });
    serveAccounts([locked, parent, RENT]);
    renderWithProviders(<Harness filter={POSTING_ACCOUNT_FILTER} />, { locale: 'vi' });

    await userEvent.type(getField(), '64');

    await screen.findByRole('option', { name: /6427/ });
    expect(getRows()).toEqual(['6427Chi phí dịch vụ mua ngoài']);
  });

  it('takes the choice away when a clearable field is emptied, and keeps it otherwise', async () => {
    serveAccounts();
    const onPick = vi.fn();
    const { unmount } = renderWithProviders(<Harness initial="a-331" onPick={onPick} />, {
      locale: 'vi',
    });
    await waitFor(() => expect(getField()).toHaveValue('331 · Phải trả cho người bán'));
    await userEvent.clear(getField());
    await userEvent.tab();
    const kept = getField().value;
    unmount();

    renderWithProviders(<Harness isClearable initial="a-331" onPick={onPick} />, { locale: 'vi' });
    await waitFor(() => expect(getField()).toHaveValue('331 · Phải trả cho người bán'));
    await userEvent.clear(getField());
    await userEvent.tab();

    expect(kept).toBe('331 · Phải trả cho người bán');
    expect(onPick.mock.calls).toEqual([[null, undefined]]);
    expect(getField()).toHaveValue('');
  });

  it('says so when no account matches, and why when the chart could not be read', async () => {
    serveAccounts();
    const { unmount } = renderWithProviders(<Harness />, { locale: 'vi' });
    await userEvent.type(getField(), '1129');
    // UC 4.2, câu 4a: a number is quoted, words are not.
    expect(
      await screen.findByText('Không tìm thấy tài khoản 1129. Hãy thử số hiệu khác'),
    ).toBeInTheDocument();
    await userEvent.clear(getField());
    await userEvent.type(getField(), 'hang hoa');
    expect(
      await screen.findByText('Không tìm thấy tài khoản phù hợp. Hãy thử từ khóa khác'),
    ).toBeInTheDocument();
    unmount();

    server.use(http.get('*/accounts', () => HttpResponse.error()));
    renderWithProviders(<Harness />, { locale: 'vi' });
    await userEvent.click(getField());

    expect(
      await screen.findByText('Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.'),
    ).toBeInTheDocument();
  });
});

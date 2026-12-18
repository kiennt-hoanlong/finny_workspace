import { useState } from 'react';

import { EPartnerStatus } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { partnerFixture, partnerPageFixture, renderWithProviders, server } from '@/test-utils';

import { PartnerPicker } from './partner-picker';

import type { ICodedRef, IPartnerListItem } from '@finny/shared';

const [PAPER, TRADING] = partnerPageFixture.items;
const SONG_HONG: ICodedRef = { id: 'pt-150', code: 'DT00150', name: 'Công ty Sông Hồng' };

/** The directory answering a search on a name; `searches` keeps the query of each read. */
const servePartners = () => {
  const searches: URLSearchParams[] = [];
  server.use(
    http.get('*/partners', ({ request }) => {
      const query = new URL(request.url).searchParams;
      searches.push(query);
      const q = query.get('q')?.toLowerCase() ?? '';
      const items = partnerPageFixture.items.filter((item) => item.name.toLowerCase().includes(q));
      return HttpResponse.json({ ...partnerPageFixture, items });
    }),
  );
  return searches;
};

interface IHarnessProps {
  initial?: string | null;
  selected?: ICodedRef | null;
  isActiveOnly?: boolean;
  isClearable?: boolean;
  onPick?: (id: string | null, partner?: IPartnerListItem) => void;
}

/** A picker that keeps its choice, as a form or a filter would. */
const Harness = ({ initial = null, onPick, ...props }: IHarnessProps) => {
  const [value, setValue] = useState(initial);
  return (
    <PartnerPicker
      aria-label="Đối tác"
      value={value}
      onValueChange={(id, partner) => {
        setValue(id);
        onPick?.(id, partner);
      }}
      {...props}
    />
  );
};

const getField = () => screen.getByRole<HTMLInputElement>('combobox', { name: 'Đối tác' });

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('PartnerPicker', () => {
  it('searches the directory once typing pauses, merged partners left out, and gives the row taken', async () => {
    const searches = servePartners();
    const onPick = vi.fn();
    renderWithProviders(<Harness onPick={onPick} />, { locale: 'vi' });

    await userEvent.type(getField(), 'binh');
    await userEvent.click(await screen.findByRole('option', { name: /KH0001/ }));

    const search = searches.find((query) => query.get('q') === 'binh');
    expect([search?.get('isMerged'), search?.get('limit'), search?.get('status')]).toEqual([
      'false',
      '20',
      null,
    ]);
    expect(onPick).toHaveBeenLastCalledWith(TRADING?.id, TRADING);
    expect(getField()).toHaveValue('KH0001 · Binh Minh Trading');
  });

  it('opens again on every partner after a search that was left', async () => {
    servePartners();
    renderWithProviders(<Harness />, { locale: 'vi' });

    await userEvent.type(getField(), 'binh');
    await screen.findByRole('option', { name: /KH0001/ });
    await userEvent.keyboard('{Escape}');
    await userEvent.click(getField());

    expect(await screen.findByRole('option', { name: /NCC0001/ })).toBeInTheDocument();
  });

  it('offers only partners in use to a new line', async () => {
    const searches = servePartners();
    renderWithProviders(<Harness isActiveOnly />, { locale: 'vi' });

    await waitFor(() => expect(searches.length).toBeGreaterThan(0));
    expect(searches[0]?.get('status')).toBe(EPartnerStatus.Active);
  });

  it('shows the partner the caller passed without reading it', async () => {
    servePartners();
    const read = vi.fn();
    server.use(
      http.get('*/partners/:id', () => {
        read();
        return HttpResponse.json(partnerFixture);
      }),
    );
    renderWithProviders(<Harness initial={SONG_HONG.id} selected={SONG_HONG} />, { locale: 'vi' });

    await waitFor(() => expect(getField()).toHaveValue('DT00150 · Công ty Sông Hồng'));
    expect(read).not.toHaveBeenCalled();
  });

  it('reads the partner chosen by its id when the caller only has the id', async () => {
    servePartners();
    server.use(
      http.get('*/partners/:id', ({ params }) =>
        HttpResponse.json({
          ...partnerFixture,
          id: params.id,
          code: 'DT00200',
          name: 'In Hoa Sen',
        }),
      ),
    );
    renderWithProviders(<Harness initial="pt-200" />, { locale: 'vi' });

    await waitFor(() => expect(getField()).toHaveValue('DT00200 · In Hoa Sen'));
  });

  it('takes the choice away when a clearable field is emptied', async () => {
    servePartners();
    const onPick = vi.fn();
    renderWithProviders(<Harness isClearable initial={PAPER?.id} onPick={onPick} />, {
      locale: 'vi',
    });
    await waitFor(() => expect(getField()).toHaveValue('NCC0001 · An Phat Paper Co., Ltd'));

    await userEvent.clear(getField());
    await userEvent.tab();

    expect(onPick.mock.calls).toEqual([[null, undefined]]);
    expect(getField()).toHaveValue('');
  });

  it('says so when no partner matches', async () => {
    servePartners();
    renderWithProviders(<Harness />, { locale: 'vi' });

    await userEvent.type(getField(), 'zzz');

    expect(
      await screen.findByText('Không tìm thấy đối tác phù hợp. Hãy thử từ khóa khác'),
    ).toBeInTheDocument();
  });
});

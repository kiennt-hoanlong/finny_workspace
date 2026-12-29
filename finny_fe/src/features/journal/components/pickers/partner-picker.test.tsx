import { useState } from 'react';

import { EPartnerSearchMatchField, EPartnerStatus, PARTNER_SEARCH_MAX_LENGTH } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { partnerFixture, partnerPageFixture, renderWithProviders, server } from '@/test-utils';

import { PartnerPicker } from './partner-picker';

import type { ICodedRef, IPartnerListItem } from '@finny/shared';

const [PAPER, TRADING] = partnerPageFixture.items;
const ORIGINAL_CODE = 'Theo mã gốc (không quy về đối tác giữ lại)';
const SONG_HONG: ICodedRef = { id: 'pt-150', code: 'DT00150', name: 'Công ty Sông Hồng' };

/**
 * The directory answering a search on a name, held back until `wait` is over; `searches` keeps the
 * query of each read.
 */
const servePartners = (wait: Promise<void> = Promise.resolve()) => {
  const searches: URLSearchParams[] = [];
  server.use(
    http.get('*/partners', async ({ request }) => {
      const query = new URL(request.url).searchParams;
      searches.push(query);
      await wait;
      const q = query.get('q')?.toLowerCase() ?? '';
      const items = partnerPageFixture.items.filter((item) => item.name.toLowerCase().includes(q));
      return HttpResponse.json({ ...partnerPageFixture, items });
    }),
  );
  return searches;
};

const HOA_SEN: IPartnerListItem = {
  ...partnerFixture,
  id: 'pt-200',
  code: 'DT00200',
  name: 'In Hoa Sen',
  searchMatches: [],
};
const MERGED_HOA_SEN: IPartnerListItem = {
  ...HOA_SEN,
  id: 'pt-kh-03',
  code: 'KH-03',
  name: 'Hoa Sen In',
  status: EPartnerStatus.Merged,
  mergedInto: { id: HOA_SEN.id, code: HOA_SEN.code, name: HOA_SEN.name },
};

/**
 * The directory of In Hoa Sen, once DT00126, and of KH-03 merged into it, answering a search on one
 * of those codes as the server does.
 */
const serveOldCodes = (): void => {
  const matches = {
    dt00126: { field: EPartnerSearchMatchField.OldCode, value: 'DT00126', bankName: null },
    'kh-03': { field: EPartnerSearchMatchField.MergedCode, value: 'KH-03', bankName: null },
  };
  server.use(
    http.get('*/partners', ({ request }) => {
      const query = new URL(request.url).searchParams;
      const q = query.get('q')?.toLowerCase() ?? '';
      const match = Object.entries(matches).find(([code]) => code === q)?.[1];
      const found = query.get('isMerged') === 'true' ? MERGED_HOA_SEN : HOA_SEN;
      const isFound = q === '' || match !== undefined;
      const searchMatches = found === HOA_SEN && match ? [match] : [];
      return HttpResponse.json({
        ...partnerPageFixture,
        items: isFound ? [{ ...found, searchMatches }] : [],
      });
    }),
    http.get('*/partners/:id', () => HttpResponse.json(HOA_SEN)),
  );
};

interface IHarnessProps {
  initial?: string | null;
  selected?: ICodedRef | null;
  isActiveOnly?: boolean;
  isClearable?: boolean;
  hasOriginalCode?: boolean;
  onAdd?: (typedName: string) => void;
  onPick?: (id: string | null, partner?: IPartnerListItem) => void;
}

/** A picker that keeps its choice, as a form or a filter would. */
const Harness = ({ initial = null, hasOriginalCode = false, onPick, ...props }: IHarnessProps) => {
  const [value, setValue] = useState(initial);
  const [isOriginalCode, setIsOriginalCode] = useState(false);
  return (
    <PartnerPicker
      aria-label="Đối tác"
      value={value}
      onValueChange={(id, partner) => {
        setValue(id);
        onPick?.(id, partner);
      }}
      originalCode={
        hasOriginalCode ? { isOn: isOriginalCode, onChange: setIsOriginalCode } : undefined
      }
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

  it.each([
    ['DT00126', 'DT00126 là mã cũ của đối tác này'],
    ['KH-03', 'KH-03 đã gộp vào đối tác này'],
  ])('says why %s found the partner, and names the partner alone once taken', async (code, why) => {
    serveOldCodes();
    renderWithProviders(<Harness />, { locale: 'vi' });

    await userEvent.type(getField(), code);
    await userEvent.click(
      await screen.findByRole('option', { name: new RegExp(`DT00200.*In Hoa Sen\\s${why}`) }),
    );

    expect(getField()).toHaveValue('DT00200 · In Hoa Sen');
  });

  describe('with "+ Thêm đối tác" (FIN-03 UC 4.4, bước 1)', () => {
    const ADD_ROW =
      /^\+ Thêm đối tác "Cty Minh An"\s+Không có đối tác khớp; ô này tìm cả theo tên gọi khác$/;
    const EMPTY_TEXT = 'Không tìm thấy đối tác phù hợp. Hãy thử từ khóa khác';

    it('offers to add what is typed once the search found nothing, and gives it over', async () => {
      const { promise: answered, resolve: answer } = Promise.withResolvers<undefined>();
      const searches = servePartners(answered);
      const onAdd = vi.fn();
      const onPick = vi.fn();
      renderWithProviders(
        <Harness initial={SONG_HONG.id} onAdd={onAdd} onPick={onPick} selected={SONG_HONG} />,
        { locale: 'vi' },
      );
      await userEvent.clear(getField());

      await userEvent.type(getField(), '  Cty Minh An ');
      await waitFor(() => expect(searches.at(-1)?.get('q')).toBe('Cty Minh An'));
      // Nothing to add before the server has answered.
      expect(screen.queryByRole('option')).not.toBeInTheDocument();
      answer(undefined);
      expect(await screen.findByRole('option')).toHaveAccessibleName(ADD_ROW);
      expect(screen.queryByText(EMPTY_TEXT)).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('option'));

      expect(onAdd.mock.calls).toEqual([['Cty Minh An']]);
      // The partner chosen before stays: the caller puts another one in its place, or none.
      expect(onPick).not.toHaveBeenCalled();
      expect(getField()).toHaveValue('DT00150 · Công ty Sông Hồng');
    });

    it('takes the row with Enter', async () => {
      servePartners();
      const onAdd = vi.fn();
      renderWithProviders(<Harness onAdd={onAdd} />, { locale: 'vi' });

      await userEvent.type(getField(), 'Cty Minh An');
      await screen.findByRole('option');
      await userEvent.keyboard('{Enter}');

      expect(onAdd.mock.calls).toEqual([['Cty Minh An']]);
      expect(getField()).toHaveValue('');
    });

    it('gives over a name longer than a search whole', async () => {
      const searches = servePartners();
      const onAdd = vi.fn();
      renderWithProviders(<Harness onAdd={onAdd} />, { locale: 'vi' });
      const name = `Công ty ${'x'.repeat(PARTNER_SEARCH_MAX_LENGTH)}`;

      await userEvent.click(getField());
      await userEvent.paste(name);
      await userEvent.click(await screen.findByRole('option', { name: /^\+ Thêm đối tác/ }));

      expect(searches.at(-1)?.get('q')).toBe(name.slice(0, PARTNER_SEARCH_MAX_LENGTH));
      expect(onAdd.mock.calls).toEqual([[name]]);
    });

    it('offers the partners a search found alone', async () => {
      servePartners();
      renderWithProviders(<Harness onAdd={vi.fn()} />, { locale: 'vi' });

      await userEvent.click(getField());
      expect(await screen.findAllByRole('option')).toHaveLength(partnerPageFixture.items.length);
      await userEvent.type(getField(), 'binh');

      await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1));
      expect(screen.getByRole('option')).toHaveAccessibleName(/KH0001/);
    });

    it('offers nothing to add when the search failed: the partner may be there', async () => {
      server.use(http.get('*/partners', () => HttpResponse.error()));
      renderWithProviders(<Harness onAdd={vi.fn()} />, { locale: 'vi' });

      await userEvent.type(getField(), 'Cty Minh An');

      expect(await screen.findByText(/Không kết nối được/)).toBeInTheDocument();
      expect(screen.queryByRole('option')).not.toBeInTheDocument();
    });
  });

  it('has no "Theo mã gốc" unless asked for', async () => {
    serveOldCodes();
    renderWithProviders(<Harness />, { locale: 'vi' });

    await userEvent.click(getField());
    await screen.findByRole('option', { name: /DT00200/ });

    expect(screen.getAllByRole('option')).toHaveLength(1);
  });

  describe('with "Theo mã gốc" (FIN-13 UC 4.7, 4d)', () => {
    it('offers the merged partners themselves while it is on, the choice left as it was', async () => {
      serveOldCodes();
      const onPick = vi.fn();
      renderWithProviders(<Harness hasOriginalCode initial={HOA_SEN.id} onPick={onPick} />, {
        locale: 'vi',
      });
      await userEvent.click(getField());
      await userEvent.click(await screen.findByRole('option', { name: ORIGINAL_CODE }));

      expect(onPick).not.toHaveBeenCalled();
      await waitFor(() => expect(getField()).toHaveValue('DT00200 · In Hoa Sen'));

      await userEvent.click(getField());
      expect(await screen.findByRole('option', { name: `✓${ORIGINAL_CODE}` })).toBeInTheDocument();
      await userEvent.click(screen.getByRole('option', { name: /KH-03/ }));

      expect(onPick).toHaveBeenLastCalledWith(MERGED_HOA_SEN.id, MERGED_HOA_SEN);
      expect(getField()).toHaveValue('KH-03 · Hoa Sen In');
    });

    it('stands after the partners a search found, and not alone after one that found none', async () => {
      serveOldCodes();
      renderWithProviders(<Harness hasOriginalCode />, { locale: 'vi' });

      await userEvent.type(getField(), 'DT00126');
      await screen.findByRole('option', { name: /DT00200/ });
      expect(screen.getAllByRole('option').at(-1)).toHaveAccessibleName(ORIGINAL_CODE);

      await userEvent.type(getField(), '9');
      expect(await screen.findByText(/Không tìm thấy đối tác phù hợp/)).toBeInTheDocument();
      expect(screen.queryByRole('option')).not.toBeInTheDocument();
    });
  });
});

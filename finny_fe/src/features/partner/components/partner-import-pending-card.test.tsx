import { EPartnerImportColumn, EPartnerImportRowAction, EPermissionAction } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  fin03Cells,
  inactiveDuplicateSuggestionFixture,
  internalDuplicateSuggestionFixture,
  partnerImportPendingRowPageFixture,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
} from '@/test-utils';

import { PartnerImportPendingCard } from './partner-import-pending-card';

import type { IPartnerImportPendingRow } from '@finny/shared';

/** Row 5 of the example, code DT00131, that may be a company of the group too (QT-22 d). */
const rowOfGroupCompany = (): IPartnerImportPendingRow => {
  const [pending] = partnerImportPendingRowPageFixture.items;
  if (!pending) throw new Error('The fixtures hold a pending row');
  return {
    ...pending,
    suggestions: [...pending.suggestions, internalDuplicateSuggestionFixture],
  };
};

const CREATE_NEW = 'Không phải, tạo mới';
const CODE_TAKEN = 'Mã đối tác DT00131 đã có. Hãy chọn "Dùng đối tác này" hoặc "Bỏ qua dòng này"';

/** Shows the card to a user who may choose, and gives the choices it sends. */
const renderCard = async (row: IPartnerImportPendingRow) => {
  const resolve = vi.fn();
  signInWith(fin03Cells(EPermissionAction.Create));
  renderWithProviders(
    <PartnerImportPendingCard isResolving={false} resolve={resolve} row={row} />,
    { locale: 'vi' },
  );
  await screen.findByRole('button', { name: CREATE_NEW });
  return resolve;
};

const press = async (name: string) => userEvent.click(screen.getByRole('button', { name }));

/** Answers that the code of the row is taken, or free; keeps every code asked about. */
const answerCodeChecks = (isTaken: boolean) => {
  const asked: (string | null)[] = [];
  server.use(
    http.get('*/partners/code-check', ({ request }) => {
      const code = new URL(request.url).searchParams.get('code');
      asked.push(code);
      return HttpResponse.json({ code, isTaken });
    }),
  );
  return asked;
};

beforeAll(() => {
  stubModalDialogs();
});

describe('PartnerImportPendingCard', () => {
  it('holds the partners still while a choice for the row is on its way', async () => {
    const [pending] = partnerImportPendingRowPageFixture.items;
    if (!pending) throw new Error('The fixtures hold a pending row');
    const row = {
      ...pending,
      suggestions: [...pending.suggestions, inactiveDuplicateSuggestionFixture],
    };
    signInWith(fin03Cells(EPermissionAction.Create));
    renderWithProviders(<PartnerImportPendingCard isResolving resolve={vi.fn()} row={row} />);

    const radios = await screen.findAllByRole('radio');
    expect(radios.length).toBeGreaterThan(1);
    radios.forEach((radio) => {
      expect(radio).toBeDisabled();
    });
    // Another partner picked now would be the one a QT-22 g or d question names, not the one sent.
    const other = radios.find((radio) => !(radio as HTMLInputElement).checked);
    if (!other) throw new Error('The row has a partner that is not picked');
    await userEvent.click(other);
    expect(other).not.toBeChecked();
    // Nor does a click on the line of that partner in the list.
    const otherLine = within(screen.getByRole('table'))
      .getAllByRole('row')
      .find((line) => line.getAttribute('aria-selected') === 'false');
    if (!otherLine) throw new Error('The list has a partner that is not picked');
    await userEvent.click(
      within(otherLine).getByText(inactiveDuplicateSuggestionFixture.partner.code),
    );
    expect(otherLine).toHaveAttribute('aria-selected', 'false');
  });

  describe('"Không phải, tạo mới" beside a company of the group (UC 4.6 6c, then QT-22 d)', () => {
    it('says the code of the row is taken and asks nothing, until another choice is made', async () => {
      const asked = answerCodeChecks(true);
      const resolve = await renderCard(rowOfGroupCompany());

      await press(CREATE_NEW);

      expect(await screen.findByRole('alert')).toHaveTextContent(CODE_TAKEN);
      expect(asked).toEqual(['DT00131']);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(resolve).not.toHaveBeenCalled();

      await press('Dùng đối tác này');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(resolve).toHaveBeenCalledTimes(1);
    });

    it('asks QT-22 d once the code is found free', async () => {
      const asked = answerCodeChecks(false);
      const resolve = await renderCard(rowOfGroupCompany());

      await press(CREATE_NEW);

      expect(await screen.findByRole('dialog')).toBeInTheDocument();
      expect(asked).toEqual(['DT00131']);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(resolve).not.toHaveBeenCalled();
    });

    it('asks QT-22 d when it cannot ask about the code: the backend checks it again', async () => {
      server.use(http.get('*/partners/code-check', () => HttpResponse.json({}, { status: 503 })));
      await renderCard(rowOfGroupCompany());

      await press(CREATE_NEW);

      expect(await screen.findByRole('dialog')).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('asks QT-22 d at once for a row without a code, which is given one', async () => {
      const asked = answerCodeChecks(true);
      const row = rowOfGroupCompany();
      await renderCard({ ...row, cells: { ...row.cells, [EPartnerImportColumn.Code]: undefined } });

      await press(CREATE_NEW);

      expect(await screen.findByRole('dialog')).toBeInTheDocument();
      expect(asked).toEqual([]);
    });
  });

  it('sends the choice at once beside no company of the group: the backend checks the code', async () => {
    const asked = answerCodeChecks(true);
    const [pending] = partnerImportPendingRowPageFixture.items;
    if (!pending) throw new Error('The fixtures hold a pending row');
    const resolve = await renderCard(pending);

    await press(CREATE_NEW);

    await waitFor(() =>
      expect(resolve).toHaveBeenCalledExactlyOnceWith(pending, {
        action: EPartnerImportRowAction.CreateNew,
      }),
    );
    expect(asked).toEqual([]);
  });
});

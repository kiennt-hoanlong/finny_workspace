import {
  EPartnerImportRowAction,
  EPermissionAction,
  PARTNER_IMPORT_SKIP_REASON_MAX_LENGTH,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  fin03Cells,
  inactiveDuplicateSuggestionFixture,
  internalDuplicateSuggestionFixture,
  partnerImportPendingRowPageFixture,
  renderWithProviders,
  signInWith,
  stubModalDialogs,
} from '@/test-utils';

import { PartnerImportPendingCard } from './partner-import-pending-card';

import type { IPartnerImportPendingRow } from '@finny/shared';

/** Row 5 of the example, that may be a company of the group too (QT-22 d). */
const rowOfGroupCompany = (takenCode: string | null): IPartnerImportPendingRow => {
  const [pending] = partnerImportPendingRowPageFixture.items;
  if (!pending) throw new Error('The fixtures hold a pending row');
  return {
    ...pending,
    suggestions: [...pending.suggestions, internalDuplicateSuggestionFixture],
    takenCode,
  };
};

const CREATE_NEW = 'Không phải, thêm đối tác mới';
const GROUP_COMPANY_QUESTION =
  'Mã số thuế này là của DT00141, công ty trong nhóm. Đối tác mới sẽ không được đánh dấu Công ty ' +
  'trong nhóm. Vẫn thêm?';
const CODE_TAKEN = 'Mã đối tác DT00131 đã có. Hãy chọn "Dùng đối tác này" hoặc "Bỏ qua dòng này"';

/** Shows the card to a user who may choose, and gives the choices it sends. */
const renderCard = async (row: IPartnerImportPendingRow, errorText?: string) => {
  const resolve = vi.fn();
  signInWith(fin03Cells(EPermissionAction.Create));
  renderWithProviders(
    <PartnerImportPendingCard
      errorText={errorText}
      isResolving={false}
      resolve={resolve}
      row={row}
    />,
    { locale: 'vi' },
  );
  await screen.findByRole('button', { name: CREATE_NEW });
  return resolve;
};

const press = async (name: string) => userEvent.click(screen.getByRole('button', { name }));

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

  describe('"Không phải, thêm đối tác mới" beside a company of the group (UC 4.6 6c, then QT-22 d)', () => {
    it('says the code of the row is taken and asks nothing, in place of an earlier failure', async () => {
      const resolve = await renderCard(rowOfGroupCompany('DT00131'), 'Có lỗi khi lưu lần trước');
      expect(screen.getByRole('alert')).toHaveTextContent('Có lỗi khi lưu lần trước');

      await press(CREATE_NEW);

      expect(screen.getByRole('alert')).toHaveTextContent(CODE_TAKEN);
      expect(screen.queryByText('Có lỗi khi lưu lần trước')).not.toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(resolve).not.toHaveBeenCalled();
    });

    it('takes the message back once another choice is made', async () => {
      const resolve = await renderCard(rowOfGroupCompany('DT00131'));

      await press(CREATE_NEW);
      expect(screen.getByRole('alert')).toHaveTextContent(CODE_TAKEN);
      await press('Bỏ qua dòng này');
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.queryByText(CODE_TAKEN)).not.toBeInTheDocument();
      await press('Không');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();

      await press(CREATE_NEW);
      const other = screen
        .getAllByRole('radio')
        .find((radio) => !(radio as HTMLInputElement).checked);
      if (!other) throw new Error('The row has a partner that is not picked');
      await userEvent.click(other);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();

      await press(CREATE_NEW);
      expect(screen.getByRole('alert')).toHaveTextContent(CODE_TAKEN);
      await press('Dùng đối tác này');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(resolve).toHaveBeenCalledTimes(1);
    });

    it('asks QT-22 d at once while the code is free', async () => {
      const resolve = await renderCard(rowOfGroupCompany(null));

      await press(CREATE_NEW);

      expect(screen.getByRole('dialog', { name: GROUP_COMPANY_QUESTION })).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      // A browser gives the focus back to the button that opened the dialog, unless it is disabled.
      expect(screen.getByRole('button', { name: CREATE_NEW })).toBeEnabled();
      await press('Xem lại đối tác trùng');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(resolve).not.toHaveBeenCalled();

      await press(CREATE_NEW);
      await press('Vẫn thêm');
      expect(resolve).toHaveBeenCalledTimes(1);
    });
  });

  it('asks why a row is skipped, in the words of MSG-CHUNG-14 and 20', async () => {
    const row = rowOfGroupCompany(null);
    const resolve = await renderCard(row);
    await press('Bỏ qua dòng này');
    // The button of the card, which opened the dialog, reads the same.
    const dialog = within(screen.getByRole('dialog'));
    const pressSkip = async () =>
      userEvent.click(dialog.getByRole('button', { name: 'Bỏ qua dòng này' }));

    await pressSkip();
    expect(await screen.findByText('Chưa nhập Lý do. Hãy nhập Lý do')).toBeInTheDocument();
    expect(resolve).not.toHaveBeenCalled();

    const longest = 'x'.repeat(PARTNER_IMPORT_SKIP_REASON_MAX_LENGTH);
    await userEvent.click(screen.getByLabelText('Lý do'));
    await userEvent.paste(`${longest}x`);
    expect(
      await screen.findByText('Lý do tối đa 1.000 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
    ).toBeInTheDocument();
    await pressSkip();
    await waitFor(() => {
      expect(resolve).toHaveBeenCalledTimes(1);
    });
    expect(resolve.mock.lastCall?.slice(0, 2)).toEqual([
      row,
      { action: EPartnerImportRowAction.Skip, reason: longest },
    ]);
  });

  it('sends the choice at once beside no company of the group: the backend answers for the code', async () => {
    const [pending] = partnerImportPendingRowPageFixture.items;
    if (!pending) throw new Error('The fixtures hold a pending row');
    const row = { ...pending, takenCode: 'DT00131' };
    const resolve = await renderCard(row);

    await press(CREATE_NEW);

    expect(resolve).toHaveBeenCalledExactlyOnceWith(row, {
      action: EPartnerImportRowAction.CreateNew,
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

import {
  ECashFlowClassification,
  ECashFlowIndicatorSource,
  EJournalEntryInputMode,
} from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  accountingLookupsFixture,
  journalEntryFixture,
  journalEntryPreviewFixture,
  makeAccount,
  renderWithProviders,
  server,
} from '@/test-utils';

import { toSavedEntryFormValues } from './entry-source';
import { JournalEntryForm } from './journal-entry-form';

import type { ICashFlowLinePreview, IJournalEntry, IJournalEntryInput } from '@finny/shared';

const OTHER = { id: 'cfi-07', code: '07', name: 'Tiền chi khác cho hoạt động kinh doanh' };
const OTHER_NAME = `${OTHER.code} ${OTHER.name}`;

const filledIn = (place: string) =>
  `${place}: chỉ tiêu lưu chuyển tiền 02 Tiền chi trả cho người cung cấp, hệ thống điền theo bảng nối.`;
const chosenByHand = (place: string) =>
  `${place}: chỉ tiêu lưu chuyển tiền ${OTHER_NAME}, do người lập chọn.`;
const dropped = (line: string) =>
  `${line}: đã bỏ chỉ tiêu ${OTHER_NAME} mà người lập chọn cho tài khoản đối ứng 6427, vì các dòng Nợ Có đã đổi. Hãy chọn lại chỉ tiêu nếu cần.`;

/** The 30.000.000 paid out of 1121 for 6427, under "07" by the choice of the author. */
const chosenDraft: IJournalEntry = {
  ...journalEntryFixture,
  cashFlowLines: journalEntryFixture.cashFlowLines.map((line) => ({
    ...line,
    indicator: OTHER,
    source: ECashFlowIndicatorSource.Accountant,
  })),
};
const CHOICE = { lineNo: 2, groupNo: 1, contraAccountText: '6427', indicatorId: OTHER.id };

/** The form of a draft, the cash lines the server cuts its lines into, and what its save sends. */
const renderDraft = (
  entry: IJournalEntry,
  cashFlowLines: ICashFlowLinePreview[] = journalEntryPreviewFixture.cashFlowLines,
) => {
  const onSave = vi.fn<(input: IJournalEntryInput) => void>();
  const asked: IJournalEntryInput[] = [];
  const cashBox = makeAccount({ id: 'acc-1111', code: '1111', name: 'Tiền Việt Nam' });
  server.use(
    http.get('*/accounts', () => HttpResponse.json([cashBox])),
    http.post('*/journal-entries/validate', async ({ request }) => {
      asked.push((await request.json()) as IJournalEntryInput);
      return HttpResponse.json({ ...journalEntryPreviewFixture, cashFlowLines });
    }),
  );
  renderWithProviders(
    <JournalEntryForm<'save'>
      defaultValues={toSavedEntryFormValues(entry)}
      isSaving={false}
      lookups={accountingLookupsFixture}
      onSave={onSave}
      renderActions={() => <button type="submit">Lưu nháp</button>}
      saveError={null}
      submitIntent="save"
    />,
    { locale: 'vi', route: '/ledger/entries/je-1/edit' },
  );
  const saveAndReadChoices = async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    return onSave.mock.calls[0]?.[0].cashFlowOverrides;
  };
  return { asked, saveAndReadChoices };
};

const openMenu = async (place: string) =>
  userEvent.click(await screen.findByRole('button', { name: `Đổi chỉ tiêu: ${place}` }));

const change = async (place: string, indicator: string) => {
  await openMenu(place);
  await userEvent.click(screen.getByRole('menuitemradio', { name: indicator }));
};

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('the cash-flow indicator of a draft (Bảng 4.2b row 18)', () => {
  const PLACE = 'Dòng 2 (1121)';

  it('is changed on the form, which says who chose it and sends it with the draft', async () => {
    const { asked, saveAndReadChoices } = renderDraft(journalEntryFixture);
    expect(await screen.findByText(filledIn(PLACE))).toBeInTheDocument();

    await openMenu(PLACE);
    expect(screen.getByRole('menuitemradio', { name: 'Theo bảng nối' })).toBeChecked();
    // "20" adds others up (UC 4.14, 4b).
    expect(screen.queryByRole('menuitemradio', { name: /^20 / })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('menuitemradio', { name: OTHER_NAME }));

    expect(screen.getByText(chosenByHand(PLACE))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `Đổi chỉ tiêu: ${PLACE}` })).toHaveFocus();
    expect(await saveAndReadChoices()).toEqual([CHOICE]);
    // The mapping is all the server is asked for: what is chosen shows without waiting for it.
    expect(asked.flatMap(({ cashFlowOverrides }) => cashFlowOverrides)).toEqual([]);
  });

  it('is there again on the draft opened later, and sent as it was', async () => {
    const { saveAndReadChoices } = renderDraft(chosenDraft);

    expect(await screen.findByText(chosenByHand(PLACE))).toBeInTheDocument();
    expect(await saveAndReadChoices()).toEqual([CHOICE]);
  });

  it('goes back to the one of the mapping', async () => {
    const { saveAndReadChoices } = renderDraft(chosenDraft);

    await change(PLACE, 'Theo bảng nối');

    expect(screen.getByText(filledIn(PLACE))).toBeInTheDocument();
    expect(await saveAndReadChoices()).toEqual([]);
  });

  it('is filled in again once the account of the line changes (bước 5)', async () => {
    const { saveAndReadChoices } = renderDraft(chosenDraft);
    expect(await screen.findByText(chosenByHand(PLACE))).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Tài khoản dòng 2: 1121' }));
    await userEvent.keyboard('1111');
    await userEvent.click(await screen.findByRole('option', { name: /1111/ }));

    expect(screen.getByText(filledIn('Dòng 2 (1111)'))).toBeInTheDocument();
    expect(await saveAndReadChoices()).toEqual([]);
  });

  /** The money of the draft by now against `contraAccountText`, as the mapping reports it. */
  const against = (contraAccountText: string) =>
    journalEntryPreviewFixture.cashFlowLines.map((line) => ({ ...line, contraAccountText }));

  it('is dropped with the accounts it was chosen for, and says so until one is chosen again', async () => {
    const { saveAndReadChoices } = renderDraft(chosenDraft, against('331'));
    expect(await screen.findByText(filledIn(PLACE))).toBeInTheDocument();
    expect(screen.getByText(dropped(PLACE))).toBeInTheDocument();

    await change(PLACE, OTHER_NAME);

    expect(screen.getByText(chosenByHand(PLACE))).toBeInTheDocument();
    expect(screen.queryByText(dropped(PLACE))).not.toBeInTheDocument();
    expect(await saveAndReadChoices()).toEqual([{ ...CHOICE, contraAccountText: '331' }]);
  });

  it('stays when another account joins its own under the same indicator (QT-78 g)', async () => {
    const { saveAndReadChoices } = renderDraft(chosenDraft, against('1331, 6427'));

    expect(await screen.findByText(chosenByHand(PLACE))).toBeInTheDocument();
    expect(screen.queryByText(dropped(PLACE))).not.toBeInTheDocument();
    expect(await saveAndReadChoices()).toEqual([CHOICE]);
  });

  it('is one for each cash line of a line, told with its amount', async () => {
    const cashLines = journalEntryPreviewFixture.cashFlowLines;
    const { saveAndReadChoices } = renderDraft(journalEntryFixture, [
      ...cashLines.map((line) => ({ ...line, amount: 10_000_000 })),
      ...cashLines.map((line) => ({
        ...line,
        groupNo: 2,
        amount: 20_000_000,
        contraAccountText: '331',
        classification: ECashFlowClassification.Unclassified,
        indicator: null,
      })),
    ]);
    expect(
      await screen.findByText(filledIn(`${PLACE}, 10.000.000 đ đối ứng 6427`)),
    ).toBeInTheDocument();
    const owed = `${PLACE}, 20.000.000 đ đối ứng 331`;
    expect(screen.getByText(`${owed}: chưa phân loại chỉ tiêu lưu chuyển tiền.`)).toBeVisible();

    await change(owed, OTHER_NAME);

    expect(screen.getByText(chosenByHand(owed))).toBeInTheDocument();
    expect(await saveAndReadChoices()).toEqual([
      { lineNo: 2, groupNo: 2, contraAccountText: '331', indicatorId: OTHER.id },
    ]);
  });

  it('is changed for the side of a pair that moves the money', async () => {
    const { saveAndReadChoices } = renderDraft({
      ...journalEntryFixture,
      inputMode: EJournalEntryInputMode.Pair,
      lines: journalEntryFixture.lines.map((line) => ({ ...line, pairNo: 1 })),
    });

    await change('Dòng 1 (1121)', OTHER_NAME);

    expect(screen.getByText(chosenByHand('Dòng 1 (1121)'))).toBeInTheDocument();
    expect(await saveAndReadChoices()).toEqual([CHOICE]);
  });
});

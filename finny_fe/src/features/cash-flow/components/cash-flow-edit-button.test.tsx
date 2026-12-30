import { useState } from 'react';

import {
  composePermissionCode,
  EAuditModule,
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  EJournalEntryAction,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  cashFlowIndicatorFixtures,
  cashFlowLineDetailFixture,
  cashFlowRefusalFixtures,
  postedJournalEntryDetailFixture,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
} from '@/test-utils';

import { CashFlowEditButton } from './cash-flow-edit-button';

import type { ICashFlowLine, IJournalEntryDetail } from '@finny/shared';

stubModalDialogs();

const POST = [EPermissionAction.View, EPermissionAction.Post].map((action) =>
  composePermissionCode(EAuditModule.Fin13, action),
);

const BUTTON = 'Sửa chỉ tiêu';
const EDIT_TITLE = 'Sửa chỉ tiêu lưu chuyển tiền';

/** A part of a cash line of line 2 (1121, Có) of the posted entry. */
const part = (overrides: Partial<ICashFlowLine>): ICashFlowLine => ({
  id: 'cf-1',
  version: 1,
  lineNo: 2,
  groupNo: 1,
  partNo: 1,
  direction: ECashFlowDirection.Out,
  amount: 30_000_000,
  contraAccountText: '6427',
  classification: ECashFlowClassification.Classified,
  indicator: cashFlowIndicatorFixtures.otherPaid,
  source: ECashFlowIndicatorSource.Auto,
  ...overrides,
});

const entryWith = (
  cashFlowLines: ICashFlowLine[],
  allowedActions = [EJournalEntryAction.Print, EJournalEntryAction.EditCashFlow],
): IJournalEntryDetail => ({ ...postedJournalEntryDetailFixture, cashFlowLines, allowedActions });

/** The ids of the lines route 6.5 was asked for, in order. */
const listenToLineReads = (): string[] => {
  const asked: string[] = [];
  server.use(
    http.get('*/cash-flow-lines/:id', ({ params }) => {
      asked.push(String(params.id));
      return HttpResponse.json(cashFlowLineDetailFixture);
    }),
  );
  return asked;
};

/** The form of the box, once the line is read. */
const findForm = async (): Promise<HTMLElement> => {
  await screen.findByRole('textbox', { name: 'Lý do' });
  return screen.getByRole('dialog', { name: EDIT_TITLE });
};

const openBox = async (): Promise<HTMLElement> => {
  await userEvent.click(screen.getByRole('button', { name: BUTTON }));
  return findForm();
};

/** Three parts of two cash lines: 30.000.000 split in two, 5.000.000 not classified. */
const twoLines = [
  part({ id: 'cf-1a', amount: 20_000_000 }),
  part({ id: 'cf-1b', partNo: 2, amount: 10_000_000 }),
  part({
    id: 'cf-2',
    groupNo: 2,
    amount: 5_000_000,
    contraAccountText: '331',
    classification: ECashFlowClassification.Unclassified,
    indicator: null,
  }),
];
const FIRST_LINE = 'Dòng 2 · Tiền ra 30.000.000 đ · Có 1121, đối ứng 6427';
const SECOND_LINE = 'Dòng 2 · Tiền ra 5.000.000 đ · Có 1121, đối ứng 331';

const pickLine = async (from: HTMLElement, option: string): Promise<void> => {
  await userEvent.click(within(from).getByRole('combobox', { name: 'Dòng tiền' }));
  await userEvent.click(screen.getByRole('option', { name: option }));
};

describe('CashFlowEditButton', () => {
  beforeEach(() => signInWith(POST));

  it('is not offered when the server does not offer EDIT_CASH_FLOW (a reversal, a locked period)', () => {
    renderWithProviders(<CashFlowEditButton entry={postedJournalEntryDetailFixture} />, {
      locale: 'vi',
    });

    expect(screen.queryByRole('button', { name: BUTTON })).not.toBeInTheDocument();
  });

  it('opens the box on the only cash line of the entry (K8)', async () => {
    const asked = listenToLineReads();
    renderWithProviders(<CashFlowEditButton entry={entryWith([part({})])} />, { locale: 'vi' });

    const dialog = await openBox();

    expect(within(dialog).getByRole('status', { name: 'Dòng tiền' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('combobox', { name: 'Dòng tiền' })).not.toBeInTheDocument();
    expect(asked).toEqual(['cf-1']);
  });

  it('picks among the cash lines, the unclassified one first (chốt 6b V3)', async () => {
    const asked = listenToLineReads();
    renderWithProviders(<CashFlowEditButton entry={entryWith(twoLines)} />, { locale: 'vi' });

    const dialog = await openBox();
    const line = within(dialog).getByRole('combobox', { name: 'Dòng tiền' });

    expect(line).toHaveTextContent(SECOND_LINE);
    expect(asked).toEqual(['cf-2']);

    await userEvent.click(line);
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      FIRST_LINE,
      SECOND_LINE,
    ]);
    await userEvent.click(screen.getByRole('option', { name: FIRST_LINE }));

    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: 'Dòng tiền' })).toHaveTextContent(FIRST_LINE),
    );
    expect(asked).toEqual(['cf-2', 'cf-1a']);
  });

  it('asks before it drops what was typed for another "Dòng tiền" (MSG-CHUNG-37)', async () => {
    const asked = listenToLineReads();
    renderWithProviders(<CashFlowEditButton entry={entryWith(twoLines)} />, { locale: 'vi' });
    const dialog = await openBox();
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Lý do' }), 'Chi khác');

    await pickLine(dialog, FIRST_LINE);
    await userEvent.click(await screen.findByRole('button', { name: 'Ở lại' }));
    expect(within(dialog).getByRole('combobox', { name: 'Dòng tiền' })).toHaveTextContent(
      SECOND_LINE,
    );
    expect(within(dialog).getByRole('textbox', { name: 'Lý do' })).toHaveValue('Chi khác');

    await pickLine(dialog, FIRST_LINE);
    await userEvent.click(await screen.findByRole('button', { name: 'Vẫn rời đi' }));
    await waitFor(() => expect(asked).toEqual(['cf-2', 'cf-1a']));
    const next = await findForm();
    expect(within(next).getByRole('combobox', { name: 'Dòng tiền' })).toHaveTextContent(FIRST_LINE);
    expect(within(next).getByRole('textbox', { name: 'Lý do' })).toHaveValue('');
  });

  it('keeps the box, and its refusal, once the entry no longer offers the button (3a)', async () => {
    const { body, status } = cashFlowRefusalFixtures.periodLocked;
    const Page = () => {
      const [entry, setEntry] = useState(entryWith([part({})]));
      return (
        <>
          <button onClick={() => setEntry(postedJournalEntryDetailFixture)} type="button">
            read again
          </button>
          <CashFlowEditButton entry={entry} />
        </>
      );
    };
    listenToLineReads();
    server.use(http.patch('*/cash-flow-lines/:id', () => HttpResponse.json(body, { status })));
    renderWithProviders(<Page />, { locale: 'vi' });
    const dialog = await openBox();
    await userEvent.click(within(dialog).getByRole('combobox', { name: 'Chỉ tiêu mới' }));
    await userEvent.click(screen.getByRole('option', { name: 'Không tính' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    const sentence =
      'Kỳ 01/2027 đã khóa nên không sửa được chỉ tiêu. Hãy nhờ Kế toán trưởng mở lại kỳ rồi sửa';
    expect(await within(dialog).findByText(sentence)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'read again' }));

    expect(screen.queryByRole('button', { name: BUTTON })).not.toBeInTheDocument();
    expect(within(dialog).getByText(sentence)).toBeInTheDocument();
  });
});

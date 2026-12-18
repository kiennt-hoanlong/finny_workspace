import {
  composePermissionCode,
  EAuditModule,
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  EJournalEntryAction,
  EPermissionAction,
} from '@finny/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  cashFlowIndicatorFixtures,
  cashFlowLineDetailFixture,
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

const openBox = async (): Promise<HTMLElement> => {
  await userEvent.click(screen.getByRole('button', { name: BUTTON }));
  return screen.findByRole('dialog', { name: EDIT_TITLE });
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

    expect(await within(dialog).findByRole('status', { name: 'Dòng tiền' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('combobox', { name: 'Dòng tiền' })).not.toBeInTheDocument();
    expect(asked).toEqual(['cf-1']);
  });

  it('picks among the cash lines, the unclassified one first (chốt 6b V3)', async () => {
    const asked = listenToLineReads();
    const entry = entryWith([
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
    ]);
    renderWithProviders(<CashFlowEditButton entry={entry} />, { locale: 'vi' });

    const dialog = await openBox();
    const line = await within(dialog).findByRole('combobox', { name: 'Dòng tiền' });

    expect(line).toHaveTextContent('Dòng 2 · Tiền ra 5.000.000 đ · Có 1121, đối ứng 331');
    expect(asked).toEqual(['cf-2']);

    await userEvent.click(line);
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Dòng 2 · Tiền ra 30.000.000 đ · Có 1121, đối ứng 6427',
      'Dòng 2 · Tiền ra 5.000.000 đ · Có 1121, đối ứng 331',
    ]);
    await userEvent.click(
      screen.getByRole('option', { name: 'Dòng 2 · Tiền ra 30.000.000 đ · Có 1121, đối ứng 6427' }),
    );

    expect(await within(dialog).findByRole('combobox', { name: 'Dòng tiền' })).toHaveTextContent(
      'Dòng 2 · Tiền ra 30.000.000 đ · Có 1121, đối ứng 6427',
    );
    expect(asked).toEqual(['cf-2', 'cf-1a']);
  });
});

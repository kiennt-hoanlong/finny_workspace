import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  accountingLookupsFixture,
  makeAccount,
  postedJournalEntryFixture,
  renderWithProviders,
  savedJournalEntryFixture,
  server,
  signInWith,
} from '@/test-utils';

import { toSavedEntryFormValues } from './entry-source';
import { JournalEntryForm } from './journal-entry-form';
import { NewEntryForm } from './new-entry-form';

import type { ICreateJournalEntryInput } from '@finny/shared';

const RENT = makeAccount({
  id: 'a-6427',
  code: '6427',
  name: 'Chi phí dịch vụ mua ngoài',
  requiresDepartment: false,
});
/** The cost of projects: FIN-02 does not make it ask for an expense item. */
const PROJECT_COST = makeAccount({
  id: 'a-154',
  code: '154',
  name: 'Chi phí sản xuất, kinh doanh dở dang',
  requiresDepartment: false,
  requiresExpenseItem: false,
});
const makeCashAccount = (code: string) =>
  makeAccount({
    id: `a-${code}`,
    code,
    name: `Tiền ${code}`,
    requiresDepartment: false,
    requiresExpenseItem: false,
    requiresCashSource: true,
  });
const CASH = makeCashAccount('1111');
const BANK = makeCashAccount('1121');
const BANK_BRANCH = makeCashAccount('11211');

const [bankSource] = accountingLookupsFixture.cashSources;
if (!bankSource) throw new Error('the fixture has a fund source of 1121');
const cashSource = {
  ...bankSource,
  id: 'fs-tm',
  code: 'TM01',
  name: 'Quỹ tiền mặt',
  account: { id: 'a-1111', code: '1111', name: 'Tiền Việt Nam' },
};

/** Neither a fine nor what "Thi công" of Ocean Park costs is deductible. */
const FINE = {
  id: 'ei-fine',
  code: 'CP099',
  name: 'Tiền phạt',
  parentId: null,
  level: 1,
  isDeductible: false,
};
const PROJECTS = accountingLookupsFixture.projects.map((project) => ({
  ...project,
  subItems: project.subItems.map((item) => ({ ...item, isDeductible: item.code !== 'HM02' })),
}));

/** The chart and the lists, and what each save sent. */
const serve = () => {
  const sent: ICreateJournalEntryInput[] = [];
  server.use(
    http.get('*/accounts', () => HttpResponse.json([CASH, BANK, BANK_BRANCH, PROJECT_COST, RENT])),
    http.get('*/accounting/lookups', () =>
      HttpResponse.json({
        ...accountingLookupsFixture,
        cashSources: [...accountingLookupsFixture.cashSources, cashSource],
        expenseItems: [...accountingLookupsFixture.expenseItems, FINE],
        projects: PROJECTS,
      }),
    ),
    http.post('*/journal-entries', async ({ request }) => {
      sent.push((await request.json()) as ICreateJournalEntryInput);
      return HttpResponse.json(savedJournalEntryFixture, { status: 201 });
    }),
  );
  return sent;
};

const renderForm = async () => {
  signInWith(
    [EPermissionAction.View, EPermissionAction.Create].map((action) =>
      composePermissionCode(EAuditModule.Fin13, action),
    ),
  );
  const sent = serve();
  renderWithProviders(
    <NewEntryForm loading={<p>loading form</p>} renderError={() => <p>failed</p>} />,
    { locale: 'vi', route: '/ledger/entries/new' },
  );
  await screen.findByRole('textbox', { name: 'Số chứng từ' });
  return sent;
};

const openCell = (name: string) =>
  userEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}:`) }));

/** Types a code into the field a cell opened, or a label names, and takes the row of that code. */
const choose = async (name: string, code: string) => {
  const box = screen.getByRole('combobox', { name });
  await userEvent.clear(box);
  await userEvent.type(box, code);
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(`^${code}(?!\\d)`) }));
};

const pickCell = async (name: string, code: string) => {
  await openCell(name);
  await choose(name, code);
};

const getOffered = async (name: string): Promise<string[]> => {
  await openCell(name);
  await userEvent.click(screen.getByRole('combobox', { name }));
  return screen.getAllByRole('option').map((option) => option.textContent ?? '');
};

const pressSave = () => userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

const scrollIntoView = vi.fn<Element['scrollIntoView']>();

beforeAll(() => {
  Element.prototype.scrollIntoView = scrollIntoView;
});

describe('"Dự án", "Hạng mục con" of a line (UC 4.2, field 7)', () => {
  it('opens under the line once its item is "Chi phí cho dự án", the sub-items of the project after', async () => {
    const sent = await renderForm();
    await pickCell('Tài khoản dòng 1', '6427');
    expect(screen.queryByRole('combobox', { name: 'Dự án' })).not.toBeInTheDocument();

    await pickCell('Hạng mục chi phí dòng 1', 'CP-DUAN');

    expect(screen.getByRole('combobox', { name: 'Dự án' })).toHaveValue('');
    expect(screen.queryByRole('combobox', { name: 'Hạng mục con' })).not.toBeInTheDocument();
    await choose('Dự án', 'DA001');
    await choose('Hạng mục con', 'HM02');
    await pressSave();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[0]).toMatchObject({
      expenseItemId: 'ei-project',
      projectId: 'pj-ocean',
      projectItemId: 'pji-2',
    });
  });

  it('empties the sub-item with another project, and lets go of both with another item', async () => {
    const sent = await renderForm();
    await pickCell('Tài khoản dòng 1', '6427');
    await pickCell('Hạng mục chi phí dòng 1', 'CP-DUAN');
    await choose('Dự án', 'DA001');
    await choose('Hạng mục con', 'HM02');

    await choose('Dự án', 'DA002');
    expect(screen.getByRole('combobox', { name: 'Hạng mục con' })).toHaveValue('');

    await pickCell('Hạng mục chi phí dòng 1', 'CP012');
    expect(screen.queryByRole('combobox', { name: 'Dự án' })).not.toBeInTheDocument();
    await pressSave();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[0]).toMatchObject({
      expenseItemId: 'ei-rent',
      projectId: null,
      projectItemId: null,
    });
  });

  it('brings the table back to its first column, where the boxes are', async () => {
    await renderForm();
    await pickCell('Tài khoản dòng 1', '6427');
    scrollIntoView.mockClear();

    await pickCell('Hạng mục chi phí dòng 1', 'CP-DUAN');

    const call = scrollIntoView.mock.calls.findIndex(
      ([options]) => typeof options === 'object' && options.inline === 'start',
    );
    expect(scrollIntoView.mock.contexts[call]).toContainElement(
      screen.getByRole('combobox', { name: 'Dự án' }),
    );
  });

  it('is there for a line on 154, which takes an expense item without asking for one', async () => {
    await renderForm();
    await pickCell('Tài khoản dòng 1', '154');

    await pickCell('Hạng mục chi phí dòng 1', 'CP-DUAN');

    expect(screen.getByRole('combobox', { name: 'Dự án' })).toBeInTheDocument();
  });

  it('is in the details of the side of a pair, and goes with its line', async () => {
    const sent = await renderForm();
    await userEvent.click(screen.getByRole('radio', { name: 'Cặp Nợ Có' }));
    await pickCell('Tài khoản Nợ dòng 1', '154');
    await pickCell('Tài khoản Có dòng 1', '1121');
    await userEvent.click(screen.getByRole('button', { name: 'Chi tiết dòng 1' }));

    await choose('Hạng mục chi phí', 'CP-DUAN');
    const debit = screen.getByRole('region', { name: 'Chi tiết bên Nợ' });
    expect(within(debit).getByRole('combobox', { name: 'Dự án' })).toBeInTheDocument();
    await choose('Dự án', 'DA001');
    await pressSave();

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines).toMatchObject([
      { accountId: 'a-154', projectId: 'pj-ocean', projectItemId: null },
      { accountId: 'a-1121', projectId: null },
    ]);
  });

  it('is said in "Chi tiết dòng" of an entry in a foreign currency', async () => {
    await renderForm();
    await userEvent.click(screen.getByRole('combobox', { name: 'Loại tiền' }));
    await userEvent.click(screen.getByRole('option', { name: /USD/ }));
    await pickCell('Tài khoản dòng 1', '154');
    await userEvent.click(screen.getByRole('button', { name: 'Chi tiết dòng 1' }));

    await choose('Hạng mục chi phí', 'CP-DUAN');
    await choose('Dự án', 'DA001');
    await choose('Hạng mục con', 'HM01');

    expect(
      screen.getByText(
        'Hạng mục chi phí: Chi phí cho dự án · Dự án: Ocean Park · Hạng mục con: Thiết kế',
      ),
    ).toBeInTheDocument();
  });
});

describe('"Không được trừ khi tính thuế" on a line (UC 4.2, field 8)', () => {
  const TAG = 'Không được trừ khi tính thuế';
  const getCell = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}:`) });

  it('is under an expense item that is not deductible, as long as the line has it', async () => {
    await renderForm();
    await pickCell('Tài khoản dòng 1', '6427');

    await pickCell('Hạng mục chi phí dòng 1', 'CP099');
    expect(getCell('Hạng mục chi phí dòng 1')).toHaveAccessibleDescription(TAG);

    await pickCell('Hạng mục chi phí dòng 1', 'CP012');
    expect(screen.queryByText(TAG)).not.toBeInTheDocument();
  });

  it('is what the entry was posted with, until the line has another item', async () => {
    // FIN-02 has made it deductible since.
    const entry = {
      ...postedJournalEntryFixture,
      lines: postedJournalEntryFixture.lines.map((line) =>
        line.expenseItem ? { ...line, isDeductible: false } : line,
      ),
    };
    server.use(http.get('*/accounts', () => HttpResponse.json([{ ...RENT, id: 'acc-6427' }])));
    renderWithProviders(
      <JournalEntryForm<'amend'>
        amendedEntryId={entry.id}
        defaultValues={toSavedEntryFormValues(entry)}
        isSaving={false}
        lookups={accountingLookupsFixture}
        onSave={vi.fn()}
        renderActions={() => null}
        saveError={null}
        submitIntent="amend"
      />,
      { locale: 'vi', route: `/ledger/entries/${entry.id}/amend` },
    );
    const itemCell = await screen.findByRole('button', { name: /^Hạng mục chi phí dòng 1:/ });
    expect(itemCell).toHaveAccessibleDescription(TAG);

    await pickCell('Hạng mục chi phí dòng 1', 'CP010');
    expect(screen.queryByText(TAG)).not.toBeInTheDocument();

    await pickCell('Hạng mục chi phí dòng 1', 'CP012');
    expect(getCell('Hạng mục chi phí dòng 1')).toHaveAccessibleDescription(TAG);
  });

  it('goes by the sub-item for a cost of a project, and says nothing before one is chosen', async () => {
    await renderForm();
    await pickCell('Tài khoản dòng 1', '154');
    await pickCell('Hạng mục chi phí dòng 1', 'CP-DUAN');
    await choose('Dự án', 'DA001');
    expect(screen.queryByText(TAG)).not.toBeInTheDocument();

    await choose('Hạng mục con', 'HM02');
    expect(getCell('Hạng mục chi phí dòng 1')).toHaveAccessibleDescription(TAG);

    await choose('Hạng mục con', 'HM01');
    expect(screen.queryByText(TAG)).not.toBeInTheDocument();
  });

  it('stands at the account of the side of a pair, and at the item in its details', async () => {
    await renderForm();
    await userEvent.click(screen.getByRole('radio', { name: 'Cặp Nợ Có' }));
    await pickCell('Tài khoản Nợ dòng 1', '6427');
    await pickCell('Tài khoản Có dòng 1', '1121');
    await userEvent.click(screen.getByRole('button', { name: 'Chi tiết dòng 1' }));

    await choose('Hạng mục chi phí', 'CP099');

    expect(getCell('Tài khoản Nợ dòng 1')).toHaveAccessibleDescription(TAG);
    expect(getCell('Tài khoản Có dòng 1')).not.toHaveAccessibleDescription();
    const debit = screen.getByRole('region', { name: 'Chi tiết bên Nợ' });
    expect(within(debit).getByText(TAG)).toBeInTheDocument();
  });

  it('stands at the account of a line of an entry in a foreign currency', async () => {
    await renderForm();
    await userEvent.click(screen.getByRole('combobox', { name: 'Loại tiền' }));
    await userEvent.click(screen.getByRole('option', { name: /USD/ }));
    await pickCell('Tài khoản dòng 1', '6427');
    await userEvent.click(screen.getByRole('button', { name: 'Chi tiết dòng 1' }));

    await choose('Hạng mục chi phí', 'CP099');

    expect(getCell('Tài khoản dòng 1')).toHaveAccessibleDescription(TAG);
  });
});

describe('"Nguồn tiền" of a line (UC 4.2, field 9)', () => {
  it('lists the sources of the account of the line, and of the one above it', async () => {
    await renderForm();
    await pickCell('Tài khoản dòng 1', '1111');
    await pickCell('Tài khoản dòng 2', '11211');

    expect(await getOffered('Nguồn tiền dòng 1')).toEqual([expect.stringContaining('TM01')]);
    expect(await getOffered('Nguồn tiền dòng 2')).toEqual([expect.stringContaining('VCB01')]);
  });

  it('keeps the source chosen when the account changes: the save says it does not fit (4f)', async () => {
    const sent = await renderForm();
    await pickCell('Tài khoản dòng 1', '1121');
    await pickCell('Nguồn tiền dòng 1', 'VCB01');

    await pickCell('Tài khoản dòng 1', '1111');

    expect(
      screen.getByRole('button', { name: 'Nguồn tiền dòng 1: Vietcombank 0071 000 123' }),
    ).toBeInTheDocument();
    await pressSave();
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.lines[0]).toMatchObject({ accountId: 'a-1111', fundSourceId: 'fs-vcb' });
  });
});

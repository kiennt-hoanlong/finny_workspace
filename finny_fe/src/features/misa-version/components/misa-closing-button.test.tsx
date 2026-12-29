import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  accountingOverviewFixture,
  findToast,
  holdWrites,
  mindraFixture,
  misaClosingResultFixture,
  misaGeneralJournalPageFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { MisaClosingButton } from './misa-closing-button';

import type { IAccountingOverview, IWorkingCompany } from '@finny/shared';

const CLOSE = 'Chốt version MISA';
const EXPORT = [EPermissionAction.View, EPermissionAction.Export].map((action) =>
  composePermissionCode(EAuditModule.Fin02, action),
);

interface IScreen {
  searchParams?: string;
  permissions?: typeof EXPORT;
  company?: IWorkingCompany;
}

const renderButton = ({
  searchParams = '?version=MISA',
  permissions = EXPORT,
  company = mindraFixture,
}: IScreen = {}) => {
  signInWith(permissions, company);
  return renderWithProviders(
    <main>
      <MisaClosingButton />
    </main>,
    { locale: 'vi', route: '/ledger/journal', searchParams },
  );
};

/** Counts the reads of the journal, answered as `canExportMisa` says. */
const answerJournal = (canExportMisa = true) => {
  const read = vi.fn();
  server.use(
    http.get('*/general-journal', () => {
      read();
      const meta = { ...misaGeneralJournalPageFixture.meta, canExportMisa };
      return HttpResponse.json({ ...misaGeneralJournalPageFixture, meta });
    }),
  );
  return read;
};

const answerOverview = (over: Partial<IAccountingOverview>) => {
  const read = vi.fn();
  server.use(
    http.get('*/accounting/overview', () => {
      read();
      return HttpResponse.json({ ...accountingOverviewFixture, ...over });
    }),
  );
  return read;
};

/** Everything the button stands on was read, and it is not there. */
const expectNoButton = async (
  { queryClient }: ReturnType<typeof renderButton>,
  read: ReturnType<typeof answerJournal>,
): Promise<void> => {
  await waitFor(() => expect(read).toHaveBeenCalled());
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  expect(screen.queryByRole('button', { name: CLOSE })).not.toBeInTheDocument();
};

const openDialog = async (): Promise<HTMLElement> => {
  await userEvent.click(await screen.findByRole('button', { name: CLOSE }));
  return screen.getByRole('dialog', { name: CLOSE });
};

const pressIn = async (dialog: HTMLElement, name: string): Promise<void> =>
  userEvent.click(within(dialog).getByRole('button', { name }));

describe('MisaClosingButton (UC 4.19 bước 1)', () => {
  it.each<[name: string, isAllowed: boolean, over: IScreen]>([
    ['the journal shows the original version', true, { searchParams: '' }],
    ['the user may not export to MISA (1a)', false, {}],
    ['the role has no "Xuất dữ liệu" of FIN-02 (1a)', true, { permissions: [] }],
    ['the company stopped', true, { company: { ...mindraFixture, isActive: false } }],
  ])('is not there while %s', async (_, canExport, over) => {
    const read = answerJournal(canExport);

    await expectNoButton(renderButton(over), read);
  });

  it('is not there at a company without a period: there is none to close', async () => {
    const read = answerOverview({ periods: [], currentPeriodId: null });

    await expectNoButton(renderButton(), read);
  });

  it('opens on the period of today, whatever period the journal shows', async () => {
    renderButton({ searchParams: '?version=MISA&period=ap-2026-12' });

    const dialog = await openDialog();

    expect(within(dialog).getByRole('combobox', { name: 'Kỳ' })).toHaveTextContent('01/2027');
    await within(dialog).findByRole('table');
  });

  it('closes the dialog once it is done, and reads the journal again', async () => {
    const read = answerJournal();
    renderButton();

    const dialog = await openDialog();
    await within(dialog).findByRole('table');
    expect(read).toHaveBeenCalledTimes(1);
    await pressIn(dialog, CLOSE);

    await findToast('Đã chốt version MISA kỳ 01/2027: 3 bút toán, để lại 3 bút toán');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(read).toHaveBeenCalledTimes(2);
  });

  it.each([
    [
      'the list was behind (4a)',
      409,
      { code: EApiErrorCode.MisaEntryHandled },
      'Việc này vừa được người khác làm. Hãy tải lại trang',
    ],
    [
      'no answer tells whether it was done',
      504,
      {},
      'Máy chủ phản hồi quá lâu. Thao tác có thể đã được thực hiện: hãy kiểm tra lại trước khi thử lần nữa.',
    ],
  ])('stays open and reads the journal again: %s', async (_, status, body, sentence) => {
    const read = answerJournal();
    server.use(http.post('*/misa-closings', () => HttpResponse.json(body, { status })));
    renderButton();

    const dialog = await openDialog();
    await within(dialog).findByRole('table');
    await pressIn(dialog, CLOSE);

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(sentence);
    await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
    expect(dialog).toBeInTheDocument();
  });

  it('lists anew each time it opens, without the marks of before (4a)', async () => {
    const asked = vi.fn();
    server.use(
      // Falls through to the default handler, which answers.
      http.get('*/misa-closings/open-entries', () => {
        asked();
      }),
    );
    renderButton();

    const first = await openDialog();
    await userEvent.click(
      await within(first).findByRole('checkbox', { name: 'Để lại BT-2027-00001' }),
    );
    await pressIn(first, 'Hủy');
    await userEvent.click(screen.getByRole('button', { name: 'Vẫn rời đi' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    const second = await openDialog();

    expect(
      await within(second).findByRole('checkbox', { name: 'Để lại BT-2027-00001' }),
    ).not.toBeChecked();
    expect(asked).toHaveBeenCalledTimes(2);
  });

  it.each<[name: string, body: object, status: number, title: string, sentence: string | null]>([
    [
      'it went through',
      misaClosingResultFixture,
      200,
      'Đã chốt version MISA kỳ 01/2027: 3 bút toán, để lại 3 bút toán',
      null,
    ],
    [
      'it failed',
      { message: 'English' },
      500,
      'Chưa chốt được version MISA kỳ 01/2027',
      'Chốt version MISA không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    ],
  ])(
    'tells how it ended to whoever left the dialog meanwhile, and leaves the one opened since: %s',
    async (_, body, status, title, sentence) => {
      const answer = holdWrites();
      renderButton();

      const first = await openDialog();
      await within(first).findByRole('table');
      await pressIn(first, CLOSE);
      await within(first).findByRole('button', { name: 'Đang chốt…' });
      await pressIn(first, 'Hủy');
      const second = await openDialog();
      answer(body, status);

      await findToast(title);
      if (sentence) await findToast(sentence);
      expect(second).toBeInTheDocument();
      expect(within(second).queryByRole('alert')).not.toBeInTheDocument();
    },
  );
});

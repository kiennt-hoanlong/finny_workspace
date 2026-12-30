import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  ECompanyRole,
  EJournalEntryAction,
  EJournalEntryKind,
  EJournalIssueCode,
  EJournalIssueSeverity,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  journalEntryDetailFixture,
  makeAccount,
  postedJournalEntryDetailFixture,
  postedJournalEntryFixture,
  renderWithProviders,
  savedJournalEntryFixture,
  server,
  signInWith,
} from '@/test-utils';

import { journalEntryKeys } from '../../queries';
import { EditEntryForm } from './edit-entry-form';

import type { IJournalEntryDetail, IUpdateJournalEntryInput } from '@finny/shared';

const ACCOUNTS = [
  makeAccount({ id: 'acc-6427', code: '6427', name: 'Chi phí', requiresDepartment: false }),
  makeAccount({ id: 'acc-1121', code: '1121', name: 'Tiền gửi', requiresExpenseItem: false }),
];

/** Someone else saved the draft at 10:05, or posted it as `number`. */
const refuseChanged = (number: string) =>
  HttpResponse.json(
    {
      code: EApiErrorCode.JournalEntryChanged,
      mentions: [number, 'Lê Minh Châu', ECompanyRole.ChiefAccountant, '2027-01-12T03:05:00.000Z'],
    },
    { status: 409 },
  );

const renderDraft = (entry: IJournalEntryDetail = journalEntryDetailFixture) => {
  signInWith(
    [EPermissionAction.View, EPermissionAction.Update, EPermissionAction.Post].map((action) =>
      composePermissionCode(EAuditModule.Fin13, action),
    ),
  );
  const sent: IUpdateJournalEntryInput[] = [];
  server.use(
    http.get('*/accounts', () => HttpResponse.json(ACCOUNTS)),
    http.get('*/journal-entries/:id', () => HttpResponse.json(entry)),
    http.put('*/journal-entries/:id', async ({ request }) => {
      sent.push((await request.json()) as IUpdateJournalEntryInput);
      return HttpResponse.json(savedJournalEntryFixture);
    }),
  );
  const result = renderWithProviders(
    <EditEntryForm
      entryId={journalEntryDetailFixture.id}
      loading={<p>loading form</p>}
      renderError={() => <p>failed</p>}
    />,
    { locale: 'vi', route: `/ledger/entries/${journalEntryDetailFixture.id}/edit` },
  );
  return { sent, ...result };
};

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('EditEntryForm', () => {
  it('opens the draft as saved, and saves it in place with the version it read', async () => {
    const { sent, router } = renderDraft();

    const table = await screen.findByRole('table', { name: 'Các dòng Nợ Có' });
    expect(within(table).getByText('6427')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Diễn giải' })).toHaveValue(
      journalEntryDetailFixture.description,
    );
    expect(screen.getByRole('link', { name: 'Hủy' })).toHaveAttribute(
      'href',
      `/ledger/entries/${journalEntryDetailFixture.id}`,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      version: journalEntryDetailFixture.version,
      lines: [
        { id: 'jl-1', accountId: 'acc-6427' },
        { id: 'jl-2', accountId: 'acc-1121' },
      ],
    });
    expect(sent[0]).not.toHaveProperty('post');
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        `/ledger/entries/${savedJournalEntryFixture.entry.id}`,
      ),
    );
    expect(await screen.findByText('Đã lưu bút toán nháp')).toBeInTheDocument();
  });

  it('keeps the date and the type of a draft made by a payroll import (UC 4.16 bước 5)', async () => {
    const { sent } = renderDraft({
      ...journalEntryDetailFixture,
      payrollImport: { id: 'pi-2025-07', salaryMonth: '2025-07' },
    });

    expect(await screen.findByRole('textbox', { name: 'Ngày hạch toán' })).toBeDisabled();
    expect(screen.getByRole('combobox', { name: 'Loại chứng từ' })).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'Ngày chứng từ' })).toBeEnabled();
    expect(screen.getByRole('textbox', { name: 'Số chứng từ' })).toBeEnabled();
    expect(screen.getByRole('textbox', { name: 'Diễn giải' })).toBeEnabled();

    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    // Both are sent as the draft has them: the server compares.
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      postingDate: journalEntryDetailFixture.postingDate,
      documentTypeId: journalEntryDetailFixture.documentType?.id,
    });
  });

  it('leaves both open on a draft made by hand', async () => {
    renderDraft();

    expect(await screen.findByRole('textbox', { name: 'Ngày hạch toán' })).toBeEnabled();
    expect(screen.getByRole('combobox', { name: 'Loại chứng từ' })).toBeEnabled();
  });

  it('leads to the entry it saved and posted, though it reads it posted before the save is done', async () => {
    const { router } = renderDraft();
    let read = journalEntryDetailFixture;
    server.use(
      http.get('*/journal-entries/:id', () => HttpResponse.json(read)),
      http.put('*/journal-entries/:id', () => {
        read = postedJournalEntryDetailFixture;
        return HttpResponse.json({
          ...savedJournalEntryFixture,
          entry: postedJournalEntryFixture,
          postResult: { posted: true, code: null, issues: [] },
        });
      }),
    );

    await userEvent.click(await screen.findByRole('button', { name: 'Lưu và ghi sổ' }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        `/ledger/entries/${postedJournalEntryFixture.id}`,
      ),
    );
    expect(screen.queryByText('Không sửa được bút toán này')).not.toBeInTheDocument();
  });

  it('refuses to write over a change made since the form was filled, and keeps what is typed', async () => {
    const { sent, queryClient } = renderDraft();
    const description = await screen.findByRole('textbox', { name: 'Diễn giải' });
    await userEvent.clear(description);
    await userEvent.type(description, 'Thuê văn phòng quý 1');

    // Someone else saves the draft, and the page reads it again on its own.
    const changed = {
      ...journalEntryDetailFixture,
      version: journalEntryDetailFixture.version + 1,
      description: 'Người khác sửa',
    };
    const reads = vi.fn();
    server.use(
      http.get('*/journal-entries/:id', () => {
        reads();
        return HttpResponse.json(changed);
      }),
      http.put('*/journal-entries/:id', async ({ request }) => {
        sent.push((await request.json()) as IUpdateJournalEntryInput);
        return refuseChanged('');
      }),
    );
    await queryClient.invalidateQueries({ queryKey: journalEntryKeys.all });
    expect(reads).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    expect(
      await screen.findByText(
        'Bút toán đã được Lê Minh Châu, Kế toán trưởng, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
      ),
    ).toBeInTheDocument();
    expect(sent).toEqual([
      expect.objectContaining({
        version: journalEntryDetailFixture.version,
        description: 'Thuê văn phòng quý 1',
      }),
    ]);
    expect(description).toHaveValue('Thuê văn phòng quý 1');
  });

  it('keeps the form when someone posted the draft first, to say who did', async () => {
    renderDraft();
    const description = await screen.findByRole('textbox', { name: 'Diễn giải' });
    await userEvent.type(description, ' và 2');
    const reads = vi.fn();
    server.use(
      http.get('*/journal-entries/:id', () => {
        reads();
        return HttpResponse.json(postedJournalEntryDetailFixture);
      }),
      http.put('*/journal-entries/:id', () => refuseChanged('BT-2027-00001')),
    );

    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    expect(
      await screen.findByText(
        /^Bút toán BT-2027-00001 đã được Lê Minh Châu, Kế toán trưởng, đổi lúc /,
      ),
    ).toBeInTheDocument();
    await waitFor(() => expect(reads).toHaveBeenCalled());
    expect(screen.queryByText('Không sửa được bút toán này')).not.toBeInTheDocument();
    expect(description).toHaveValue(`${journalEntryDetailFixture.description} và 2`);
  });

  it.each([
    ['closes the form while nothing is typed', '', 0],
    ['keeps what is typed: the save is what says it', ' và 2', 1],
  ])('once someone posts the draft, %s', async (_case, text, forms) => {
    const { queryClient } = renderDraft();
    const description = await screen.findByRole('textbox', { name: 'Diễn giải' });
    if (text) await userEvent.type(description, text);

    server.use(
      http.get('*/journal-entries/:id', () => HttpResponse.json(postedJournalEntryDetailFixture)),
    );
    await queryClient.invalidateQueries({ queryKey: journalEntryKeys.all });

    await waitFor(() =>
      expect(screen.queryAllByText('Không sửa được bút toán này')).toHaveLength(1 - forms),
    );
    const kept = screen.queryAllByDisplayValue(`${journalEntryDetailFixture.description}${text}`);
    expect(kept).toHaveLength(forms);
  });

  it('says on the button pressed that it is saving, and holds the boxes meanwhile', async () => {
    const { sent } = renderDraft();
    let finish = (): void => undefined;
    const finished = new Promise<void>((resolve) => {
      finish = resolve;
    });
    server.use(
      http.put('*/journal-entries/:id', async () => {
        await finished;
        return refuseChanged('');
      }),
    );
    const isHeld = (element: HTMLElement): boolean => element.closest('[inert]') !== null;

    await userEvent.click(await screen.findByRole('button', { name: 'Lưu và ghi sổ' }));

    expect(await screen.findByRole('button', { name: 'Đang lưu…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Lưu nháp' })).toBeDisabled();
    expect(isHeld(screen.getByRole('textbox', { name: 'Diễn giải' }))).toBe(true);
    expect(isHeld(screen.getByRole('link', { name: 'Hủy' }))).toBe(false);
    finish();
    expect(await screen.findByRole('button', { name: 'Lưu và ghi sổ' })).toBeEnabled();
    expect(isHeld(screen.getByRole('textbox', { name: 'Diễn giải' }))).toBe(false);
    expect(sent).toHaveLength(0);
  });

  it('names a document type stopped since, and asks for another one under the box (4e)', async () => {
    const stopped = { id: 'dt-old', code: 'PCU', name: 'Phiếu chi cũ' };
    renderDraft({ ...journalEntryDetailFixture, documentType: stopped });
    server.use(
      http.put('*/journal-entries/:id', () =>
        HttpResponse.json(
          {
            code: EApiErrorCode.JournalEntryInvalid,
            details: [
              {
                code: EJournalIssueCode.EntryReferenceInactive,
                severity: EJournalIssueSeverity.Error,
                field: 'documentTypeId',
                params: { reference: stopped.code },
              },
            ],
          },
          { status: 422 },
        ),
      ),
    );

    const box = await screen.findByRole('combobox', { name: 'Loại chứng từ' });
    expect(box).toHaveTextContent('Phiếu chi cũ');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    expect(
      await screen.findByText(
        'Loại chứng từ PCU không dùng được. Hãy chọn loại chứng từ đang dùng',
      ),
    ).toBeInTheDocument();
    expect(box).toBeInvalid();
    expect(screen.getByText('Sửa các ô và dòng được đánh dấu đỏ rồi lưu lại.')).toBeInTheDocument();

    await userEvent.click(box);
    await userEvent.click(screen.getByRole('option', { name: 'Phiếu kế toán' }));
    await userEvent.click(box);
    expect(screen.queryByRole('option', { name: 'Phiếu chi cũ' })).not.toBeInTheDocument();
  });

  it('says that nothing was saved when Finny is out of reach (MSG-CHUNG-34)', async () => {
    renderDraft();
    server.use(http.put('*/journal-entries/:id', () => HttpResponse.error()));

    await userEvent.click(await screen.findByRole('button', { name: 'Lưu nháp' }));

    expect(
      await screen.findByText(
        'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại',
      ),
    ).toBeInTheDocument();
  });

  it('saves what was typed after a save whose answer never came (FIN-01 mục 6 dòng 7)', async () => {
    const { sent, router } = renderDraft();
    const { version, description } = journalEntryDetailFixture;
    server.use(
      http.put('*/journal-entries/:id', async ({ request }) => {
        const input = (await request.json()) as IUpdateJournalEntryInput;
        sent.push(input);
        // The first one is carried out, and the draft leaves the version the form was filled from.
        if (sent.length === 1) return HttpResponse.error();
        if (input.version === version && input.description !== description)
          return refuseChanged('');
        const entry = { ...savedJournalEntryFixture.entry, version: version + 1 };
        return HttpResponse.json({ ...savedJournalEntryFixture, entry });
      }),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Lưu nháp' }));
    expect(await screen.findByText(/^Không kết nối được tới Finny/)).toBeInTheDocument();

    await userEvent.type(screen.getByRole('textbox', { name: 'Diễn giải' }), ' và 2');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    expect(await screen.findByText('Đã lưu bút toán nháp')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(
      `/ledger/entries/${savedJournalEntryFixture.entry.id}`,
    );
    expect(sent.at(-1)).toMatchObject({
      version: version + 1,
      description: `${description} và 2`,
    });
  });

  it('keeps the form when reading the draft again fails', async () => {
    const { queryClient } = renderDraft();
    const description = await screen.findByRole('textbox', { name: 'Diễn giải' });
    await userEvent.type(description, ' và 2');

    server.use(http.get('*/journal-entries/:id', () => new HttpResponse(null, { status: 503 })));
    await queryClient.invalidateQueries({ queryKey: journalEntryKeys.all });

    expect(screen.queryByText('failed')).not.toBeInTheDocument();
    expect(description).toHaveValue(`${journalEntryDetailFixture.description} và 2`);
  });

  it('does not open an entry that is no longer a draft', async () => {
    renderDraft(postedJournalEntryDetailFixture);

    expect(await screen.findByText('Không sửa được bút toán này')).toBeInTheDocument();
    expect(
      screen.getByText(
        `Bút toán đã được ghi sổ với số ${postedJournalEntryDetailFixture.entryNumber ?? ''}. Mở bút toán để xem.`,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Mở bút toán' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lưu nháp' })).not.toBeInTheDocument();
  });

  it('leaves a draft with pay hidden from the reader to who may see it (QT-59 d)', async () => {
    renderDraft({
      ...journalEntryDetailFixture,
      lines: journalEntryDetailFixture.lines.map((line) => ({ ...line, payrollMasked: true })),
      allowedActions: [EJournalEntryAction.DeleteDraft],
    });

    expect(
      await screen.findByText(
        'Bút toán có dòng lương bạn không được xem nên bạn không sửa được. Hãy nhờ người được xem lương sửa bút toán này.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lưu nháp' })).not.toBeInTheDocument();
  });

  it('says what is left to do with a reversal kept as a draft from before v0.4.0', async () => {
    renderDraft({
      ...journalEntryDetailFixture,
      kind: EJournalEntryKind.Reversal,
      allowedActions: [EJournalEntryAction.DeleteDraft],
    });

    expect(
      await screen.findByText(
        'Đây là bút toán đảo Nháp lập từ trước, chỉ xem và xóa được. Mở bút toán để xóa rồi ghi đảo lại bút toán gốc.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lưu nháp' })).not.toBeInTheDocument();
  });
});

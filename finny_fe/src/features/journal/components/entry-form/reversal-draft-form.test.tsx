import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EJournalAttachmentPurpose,
  EJournalEntryAction,
  EJournalEntryKind,
  EJournalEntryRelation,
  EJournalEntryStatus,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  expectDayRefused,
  orbisJournalEntryDetailFixture,
  renderWithProviders,
  retypeDay,
  reversedJournalEntryFixture,
  savedJournalEntryFixture,
  server,
  signInWith,
} from '@/test-utils';

import { EditEntryForm } from './edit-entry-form';

import type { IJournalEntryDetail, IUpdateJournalEntryInput } from '@finny/shared';

/** The reversal of BT-2027-00005, made but not posted (G3). */
const draftReversal: IJournalEntryDetail = {
  ...orbisJournalEntryDetailFixture,
  ...reversedJournalEntryFixture.entry,
  status: EJournalEntryStatus.Draft,
  entryNumber: null,
  documentNumber: null,
  postedBy: null,
  postedAt: null,
  related: [
    {
      relation: EJournalEntryRelation.Original,
      id: orbisJournalEntryDetailFixture.id,
      entryNumber: 'BT-2027-00005',
      status: EJournalEntryStatus.Posted,
      kind: EJournalEntryKind.Normal,
      postingDate: '2027-01-15',
      reason: null,
    },
  ],
  allowedActions: [
    EJournalEntryAction.EditDraft,
    EJournalEntryAction.DeleteDraft,
    EJournalEntryAction.Post,
  ],
};

const renderReversal = () => {
  signInWith(
    [EPermissionAction.View, EPermissionAction.Update, EPermissionAction.Post].map((action) =>
      composePermissionCode(EAuditModule.Fin13, action),
    ),
  );
  const sent: IUpdateJournalEntryInput[] = [];
  server.use(
    http.get('*/journal-entries/next-document-number', () =>
      HttpResponse.json({ number: 'PKT-2027-00006' }),
    ),
    http.get('*/journal-entries/:id', () => HttpResponse.json(draftReversal)),
    http.put('*/journal-entries/:id', async ({ request }) => {
      sent.push((await request.json()) as IUpdateJournalEntryInput);
      return HttpResponse.json(savedJournalEntryFixture);
    }),
  );
  renderWithProviders(
    <EditEntryForm
      entryId={draftReversal.id}
      loading={<p>loading form</p>}
      renderError={() => <p>failed</p>}
      renderLines={(lines) => <p>{`${lines.length} lines`}</p>}
    />,
    { locale: 'vi', route: `/ledger/entries/${draftReversal.id}/edit` },
  );
  return sent;
};

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('ReversalDraftForm', () => {
  it('lets only the posting date, the basis and its files be changed', async () => {
    renderReversal();

    expect(await screen.findByRole('textbox', { name: 'Căn cứ quy định' })).toHaveValue(
      draftReversal.reversalBasis,
    );
    expect(screen.getByRole('textbox', { name: 'Ngày hạch toán' })).toBeEnabled();
    expect(screen.getByRole('textbox', { name: 'Bút toán gốc' })).toHaveValue('BT-2027-00005');
    ['Bút toán gốc', 'Ngày chứng từ', 'Loại chứng từ', 'Số chứng từ', 'Diễn giải', 'Lý do'].forEach(
      (name) => expect(screen.getByRole('textbox', { name })).toBeDisabled(),
    );
    expect(screen.getByText('3 lines')).toBeInTheDocument();
    expect(screen.getByText('bien-ban-thanh-ly-orbis.pdf')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Thêm dòng' })).not.toBeInTheDocument();
  });

  it('saves the date and the basis, the document date with them, the files still its basis', async () => {
    const sent = renderReversal();
    const basis = await screen.findByRole('textbox', { name: 'Căn cứ quy định' });
    const postingDate = screen.getByRole('textbox', { name: 'Ngày hạch toán' });
    await userEvent.clear(postingDate);
    await userEvent.type(postingDate, '28/01/2027');
    await userEvent.clear(basis);
    await userEvent.type(basis, 'Điều 27 Luật Kế toán');
    expect(screen.getByRole('textbox', { name: 'Ngày chứng từ' })).toHaveValue('28/01/2027');

    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      version: draftReversal.version,
      postingDate: '2027-01-28',
      documentDate: '2027-01-28',
      reversalBasis: 'Điều 27 Luật Kế toán',
      attachments: [
        { storedFileId: 'sf-basis-1', purpose: EJournalAttachmentPurpose.ReversalBasis },
      ],
    });
  });

  it('asks for the basis and for a file before it is sent', async () => {
    const sent = renderReversal();
    await userEvent.clear(await screen.findByRole('textbox', { name: 'Căn cứ quy định' }));
    await userEvent.click(
      screen.getByRole('button', { name: 'Bỏ tệp bien-ban-thanh-ly-orbis.pdf' }),
    );

    await userEvent.click(screen.getByRole('button', { name: 'Lưu và ghi sổ' }));

    expect(
      await screen.findByText('Bạn chưa nhập căn cứ quy định. Hãy nhập căn cứ rồi lưu lại'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Bạn chưa đính kèm tệp căn cứ. Hãy chọn tệp rồi lưu lại'),
    ).toBeInTheDocument();
    expect(sent).toHaveLength(0);
  });

  it('says at the two boxes what the server refused them for', async () => {
    renderReversal();
    server.use(
      http.put('*/journal-entries/:id', () =>
        HttpResponse.json(
          {
            code: EApiErrorCode.FieldsRejected,
            fieldErrors: ['reversalBasis', 'attachments'].map((field) => ({
              field,
              code: EApiErrorCode.FieldRequired,
              mentions: [],
            })),
          },
          { status: 400 },
        ),
      ),
    );

    await userEvent.click(await screen.findByRole('button', { name: 'Lưu nháp' }));

    expect(
      await screen.findByText('Bạn chưa nhập căn cứ quy định. Hãy nhập căn cứ rồi lưu lại'),
    ).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Căn cứ quy định' })).toBeInvalid();
    expect(
      screen.getByText('Bạn chưa đính kèm tệp căn cứ. Hãy chọn tệp rồi lưu lại'),
    ).toBeInTheDocument();
    expect(screen.getByText('Sửa các ô và dòng được đánh dấu đỏ rồi lưu lại.')).toBeInTheDocument();
  });

  it('FIN-02 US-02 R56 refuses a posting date that does not exist, asking no number for it', async () => {
    const sent = renderReversal();
    const asked: string[] = [];
    server.use(
      http.get('*/journal-entries/next-document-number', ({ request }) => {
        asked.push(new URL(request.url).searchParams.get('documentDate') ?? '');
        return HttpResponse.json({ number: 'PKT-2027-00006' });
      }),
    );
    const postingDate = await screen.findByRole('textbox', { name: 'Ngày hạch toán' });
    await retypeDay(postingDate, '31/06/2027');
    expect(screen.getByRole('textbox', { name: 'Ngày chứng từ' })).toHaveValue('');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu nháp' }));

    await expectDayRefused(postingDate, 'Ngày hạch toán', '31/06/2027');
    expect(sent).toEqual([]);
    expect(asked.filter((day) => day.includes('/'))).toEqual([]);
  });
});

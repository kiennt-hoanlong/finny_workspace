import { EJournalAttachmentPurpose, EJournalEntryAction } from '@finny/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  journalAmendRefusalFixtures,
  journalEntryAttachmentsFixture,
  orbisJournalEntryDetailFixture,
  renderWithProviders,
  server,
  stubModalDialogs,
  uploadedJournalFileFixture,
} from '@/test-utils';

import { EntryAttachAction } from './entry-attach-action';

import type { IJournalEntryDetail } from '@finny/shared';
import type { JsonBodyType } from 'msw';

stubModalDialogs();

const ATTACH_URL = '*/journal-entries/:id/attachments';
const REASON = 'Bổ sung biên bản thanh lý hợp đồng';

const entry: IJournalEntryDetail = {
  ...orbisJournalEntryDetailFixture,
  allowedActions: [EJournalEntryAction.Attach],
};

const renderAction = (shown: IJournalEntryDetail = entry) =>
  renderWithProviders(<EntryAttachAction entry={shown} />, { locale: 'vi' });

const openDialog = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Đính kèm tệp' }));
  return screen.findByRole('dialog', { name: 'Đính kèm tệp' });
};

const chooseFile = async (dialog: HTMLElement) => {
  await userEvent.upload(
    within(dialog).getByLabelText<HTMLInputElement>('Chọn tệp', { selector: 'input' }),
    new File(['%PDF'], 'bien-ban-thanh-ly-orbis.pdf'),
  );
  await within(dialog).findByRole('button', { name: /^Bỏ tệp/ });
};

const answerAttach = (status: number, body: JsonBodyType) => {
  server.use(http.post(ATTACH_URL, () => HttpResponse.json(body, { status })));
};

describe('EntryAttachAction', () => {
  it('is not shown when the server does not allow it', () => {
    renderAction({ ...entry, allowedActions: [] });

    expect(screen.queryByRole('button', { name: 'Đính kèm tệp' })).not.toBeInTheDocument();
  });

  it('sends nothing without a file or a reason, and says both', async () => {
    let sent = 0;
    server.use(
      http.post(ATTACH_URL, () => {
        sent += 1;
        return HttpResponse.json(journalEntryAttachmentsFixture);
      }),
    );
    renderAction();
    const dialog = await openDialog();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Đính kèm' }));

    expect(await within(dialog).findByText('Chưa chọn Tệp. Hãy chọn Tệp')).toBeVisible();
    expect(within(dialog).getByText('Chưa nhập Lý do. Hãy nhập Lý do')).toBeVisible();
    expect(sent).toBe(0);
  });

  it('cuts a reason pasted past 500 characters, and takes none longer (MSG-CHUNG-20, 21)', async () => {
    renderAction();
    const dialog = await openDialog();
    const reason = within(dialog).getByRole('textbox', { name: 'Lý do' });

    await userEvent.click(reason);
    await userEvent.paste('a'.repeat(600));

    expect(
      await within(dialog).findByText(
        'Lý do tối đa 500 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại',
      ),
    ).toBeVisible();
    expect(reason).toHaveValue('a'.repeat(500));

    // Past what the box takes, as a script would put it there.
    fireEvent.change(reason, { target: { value: 'a'.repeat(501) } });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đính kèm' }));

    expect(await within(dialog).findByText('Lý do tối đa 500 ký tự. Hãy rút gọn')).toBeVisible();
  });

  it('attaches the files as evidence with the reason, then closes', async () => {
    let body: unknown = null;
    server.use(
      http.post(ATTACH_URL, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(journalEntryAttachmentsFixture);
      }),
    );
    renderAction();
    const dialog = await openDialog();

    await chooseFile(dialog);
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Lý do' }), REASON);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đính kèm' }));

    expect(await screen.findByText('Đã đính kèm tệp vào bút toán BT-2027-00005')).toBeVisible();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(body).toEqual({
      version: entry.version,
      reason: REASON,
      files: [
        {
          storedFileId: uploadedJournalFileFixture.storedFileId,
          purpose: EJournalAttachmentPurpose.Evidence,
          fileCategory: null,
          note: null,
        },
      ],
    });
  });

  it('says the period was locked meanwhile, and stays open', async () => {
    const { status, body } = journalAmendRefusalFixtures.attachmentPeriodLocked;
    answerAttach(status, body);
    renderAction();
    const dialog = await openDialog();

    await chooseFile(dialog);
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Lý do' }), REASON);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Đính kèm' }));

    expect(
      await within(dialog).findByText(
        'Kỳ 01/2027 đã khóa nên không đính kèm được tệp. Hãy nhờ Kế toán trưởng mở lại kỳ rồi đính kèm',
      ),
    ).toBeVisible();
  });
});

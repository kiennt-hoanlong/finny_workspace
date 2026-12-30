import { JOURNAL_ATTACHMENT_MAX_BYTES } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { setSessionUserReader } from '@/lib';
import { renderWithProviders, server, uploadedJournalFileFixture } from '@/test-utils';

import { AttachmentPicker } from './attachment-picker';
import { useAttachmentUploads } from './use-attachment-uploads';

import type { IUploadedJournalFile } from '@finny/shared';

import type { IAttachmentFile, IAttachmentLimit } from './use-attachment-uploads';

const FIVE_FILES_ONLY: IAttachmentLimit = {
  count: 5,
  message: 'Mỗi dòng chỉ gắn tối đa 5 tệp. Hãy bỏ bớt một tệp bằng nút Bỏ tệp rồi chọn lại',
};

/** The store keeping each file sent to it under the next of these answers. */
const serveUploads = (...answers: Partial<IUploadedJournalFile>[]) => {
  let sent = 0;
  server.use(
    http.post('*/journal-entries/attachments/upload', () => {
      const answer = answers[sent] ?? {};
      sent += 1;
      return HttpResponse.json(
        { ...uploadedJournalFileFixture, storedFileId: `sf-${sent}`, ...answer },
        { status: 201 },
      );
    }),
  );
  return () => sent;
};

interface IHarnessProps {
  initialFiles?: IAttachmentFile[];
  limit?: IAttachmentLimit;
}

/** A screen around the picker: what it would save, and whether it may save now. */
const Harness = ({ initialFiles, limit }: IHarnessProps) => {
  const uploads = useAttachmentUploads({ initialFiles, limit });
  return (
    <>
      <AttachmentPicker hint="Tệp bằng chứng, tối đa 5 tệp, mỗi tệp 20 MB" uploads={uploads} />
      <output aria-label="saved">{uploads.files.map((file) => file.storedFileId).join(' ')}</output>
      <button disabled={uploads.isUploading} type="button">
        Lưu
      </button>
    </>
  );
};

const makeFile = (name: string, size?: number): File => {
  const file = new File(['%PDF'], name);
  if (size !== undefined) Object.defineProperty(file, 'size', { value: size });
  return file;
};

const getInput = () => screen.getByLabelText<HTMLInputElement>('Chọn tệp', { selector: 'input' });
const getNames = () =>
  screen.queryAllByRole('listitem').map((row) => within(row).getAllByText(/\S/)[0]?.textContent);
const getSaved = () => screen.getByRole('status', { name: 'saved' }).textContent;

describe('AttachmentPicker', () => {
  it('takes several files at once, lists them once the store has them, and lets go of one', async () => {
    const getSent = serveUploads({ fileName: 'bien-ban.pdf' }, { fileName: 'sao-ke.xlsx' });
    renderWithProviders(<Harness />, { locale: 'vi' });

    await userEvent.upload(getInput(), [makeFile('bien-ban.pdf'), makeFile('sao-ke.xlsx')]);
    await waitFor(() => expect(getSaved()).toBe('sf-1 sf-2'));
    const listed = getNames();
    await userEvent.click(screen.getByRole('button', { name: 'Bỏ tệp bien-ban.pdf' }));

    expect([getSent(), listed, getNames(), getSaved()]).toEqual([
      2,
      ['bien-ban.pdf', 'sao-ke.xlsx'],
      ['sao-ke.xlsx'],
      'sf-2',
    ]);
    expect(screen.getByText('Tệp bằng chứng, tối đa 5 tệp, mỗi tệp 20 MB')).toBeInTheDocument();
  });

  it('takes a file of any kind for an entry (FIN-21 UC 4.5, Bảng 4.5)', async () => {
    const getSent = serveUploads({ fileName: 'thu-yeu-cau.docx' }, { fileName: 'du-lieu.zip' });
    renderWithProviders(<Harness />, { locale: 'vi' });

    await userEvent.upload(getInput(), [makeFile('thu-yeu-cau.docx'), makeFile('du-lieu.zip')]);

    await waitFor(() => expect(getSaved()).toBe('sf-1 sf-2'));
    expect([getSent(), screen.queryByRole('alert')]).toEqual([2, null]);
  });

  it('keeps the save off while a file is on its way', async () => {
    let release = (): void => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.post('*/journal-entries/attachments/upload', async () => {
        await held;
        return HttpResponse.json(uploadedJournalFileFixture, { status: 201 });
      }),
    );
    renderWithProviders(<Harness />, { locale: 'vi' });

    await userEvent.upload(getInput(), makeFile('hop-dong-thue.pdf'));
    const whileSending = [
      screen.getByRole('button', { name: 'Lưu' }).hasAttribute('disabled'),
      screen.getByText('Đang tải lên…').textContent,
    ];
    release();

    await waitFor(() => expect(screen.getByRole('button', { name: 'Lưu' })).toBeEnabled());
    expect(whileSending).toEqual([true, 'Đang tải lên…']);
  });

  it('leaves out a file over 20 MB and says which (FIN-21 UC 4.5 3a)', async () => {
    const getSent = serveUploads({ fileName: 'sao-ke.xlsx' });
    renderWithProviders(<Harness />, { locale: 'vi' });

    await userEvent.upload(getInput(), [
      makeFile('Bien-ban-doi-soat.pdf', JOURNAL_ATTACHMENT_MAX_BYTES + 1),
      makeFile('sao-ke.xlsx', JOURNAL_ATTACHMENT_MAX_BYTES),
    ]);

    expect(
      await screen.findByText(
        'Tệp Bien-ban-doi-soat.pdf lớn hơn 20 MB. Hãy giảm dung lượng, chia thành nhiều tệp hoặc chọn tệp khác',
      ),
    ).toHaveAttribute('role', 'alert');
    await waitFor(() => expect(getSaved()).toBe('sf-1'));
    expect([getSent(), getNames()]).toEqual([1, ['sao-ke.xlsx']]);
  });

  it('takes no more files than the screen allows and says the sentence of the screen', async () => {
    const getSent = serveUploads({ fileName: 'email-xac-nhan.pdf' });
    const initialFiles = ['a', 'b', 'c', 'd'].map((name) => ({
      storedFileId: `kept-${name}`,
      fileName: `${name}.pdf`,
      byteSize: 1,
    }));
    renderWithProviders(<Harness initialFiles={initialFiles} limit={FIVE_FILES_ONLY} />, {
      locale: 'vi',
    });

    await userEvent.upload(getInput(), [makeFile('email-xac-nhan.pdf'), makeFile('thu-sau.pdf')]);

    expect(await screen.findByText(FIVE_FILES_ONLY.message)).toBeInTheDocument();
    await waitFor(() => expect(getSaved()).toBe('kept-a kept-b kept-c kept-d sf-1'));
    expect(getSent()).toBe(1);
  });

  it('sends no more of the files once another user logged in on the tab (FIN-01 QT-08 d)', async () => {
    let userId = 'u-1';
    const stop = setSessionUserReader(() => userId);
    const upload = vi.fn(() => {
      userId = 'u-2';
      return HttpResponse.json(uploadedJournalFileFixture, { status: 201 });
    });
    server.use(http.post('*/journal-entries/attachments/upload', upload));
    renderWithProviders(<Harness />, { locale: 'vi' });

    await userEvent.upload(getInput(), [makeFile('a.pdf'), makeFile('b.pdf')]);

    await waitFor(() => expect(screen.getByRole('button', { name: 'Lưu' })).toBeEnabled());
    expect(upload).toHaveBeenCalledTimes(1);
    stop();
  });

  it('says the upload failed and keeps the file out of the list (FIN-21 UC 4.5 5a)', async () => {
    server.use(
      http.post('*/journal-entries/attachments/upload', () =>
        HttpResponse.json({ code: 'INTERNAL_ERROR', message: 'boom' }, { status: 500 }),
      ),
    );
    renderWithProviders(<Harness />, { locale: 'vi' });

    await userEvent.upload(getInput(), makeFile('hop-dong-thue.pdf'));

    expect(await screen.findByText('Tải tệp không thành công. Hãy thử lại')).toBeInTheDocument();
    expect([getNames(), getSaved()]).toEqual([[], '']);
  });

  it('asks to choose again after a lost connection, and sends nothing on its own (MSG-CHUNG-35)', async () => {
    let sent = 0;
    server.use(
      http.post('*/journal-entries/attachments/upload', () => {
        sent += 1;
        return HttpResponse.error();
      }),
    );
    renderWithProviders(<Harness />, { locale: 'vi' });
    await userEvent.upload(getInput(), makeFile('hop-dong-thue.pdf'));
    const lost = 'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại';
    expect(await screen.findByText(lost)).toBeInTheDocument();
    expect([getNames(), getSaved()]).toEqual([[], '']);

    const opened = vi.fn();
    getInput().addEventListener('click', opened);
    await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));

    expect(opened).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(lost)).not.toBeInTheDocument();
    expect(sent).toBe(1);

    serveUploads({ fileName: 'hop-dong-thue.pdf' });
    await userEvent.upload(getInput(), makeFile('hop-dong-thue.pdf'));
    await waitFor(() => expect(getSaved()).toBe('sf-1'));
  });

  it('tells of a file the company already keeps with the same content (FIN-21 QT-16)', async () => {
    serveUploads({
      fileName: 'HD-0001234-ban-2.pdf',
      duplicateOf: { storedFileId: 'sf-old', fileName: 'HD-0001234.pdf' },
    });
    renderWithProviders(<Harness />, { locale: 'vi' });

    await userEvent.upload(getInput(), makeFile('HD-0001234-ban-2.pdf'));

    expect(
      await screen.findByText('Tệp có nội dung giống tệp HD-0001234.pdf đã tải lên'),
    ).toBeInTheDocument();
  });
});

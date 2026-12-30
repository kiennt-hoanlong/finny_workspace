import { EApiErrorCode, ERecordFileCategory, UPLOAD_FILE_MAX_BYTES } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  duplicatePartnerFileFixture,
  partnerAttachmentFixtures,
  renderWithProviders,
  server,
  stubModalDialogs,
  stubViewportWidth,
  uploadedPartnerFileFixture,
} from '@/test-utils';

import { AddPartnerFilesDialog } from './add-partner-files-dialog';

import type { IUploadedPartnerFile } from '@finny/shared';

type TAnswer = Partial<IUploadedPartnerFile> | { status: number; code: EApiErrorCode };

/**
 * The store keeping each file under the next of these answers, or refusing it, and the partner
 * taking each file it is given. Keeps what was asked of either.
 */
const serve = (...answers: TAnswer[]) => {
  const asked = { uploads: 0, bodies: [] as unknown[] };
  server.use(
    http.post('*/partners/attachments/upload', () => {
      const answer = answers[asked.uploads] ?? {};
      asked.uploads += 1;
      if ('status' in answer) {
        const { status, code } = answer;
        return HttpResponse.json({ message: 'Refused', code }, { status });
      }
      return HttpResponse.json(
        { ...uploadedPartnerFileFixture, storedFileId: `f-${asked.uploads}`, ...answer },
        { status: 201 },
      );
    }),
    http.post('*/partners/:id/attachments', async ({ request }) => {
      asked.bodies.push(await request.json());
      return HttpResponse.json(partnerAttachmentFixtures[0], { status: 201 });
    }),
  );
  return asked;
};

const makeFile = (name: string, content = name): File => new File([content], name);

const makeLargeFile = (name: string): File => {
  const file = makeFile(name);
  Object.defineProperty(file, 'size', { value: UPLOAD_FILE_MAX_BYTES + 1 });
  return file;
};

const open = () => {
  const onClose = vi.fn();
  renderWithProviders(<AddPartnerFilesDialog onClose={onClose} partnerId="pt-1" />, {
    locale: 'vi',
  });
  return onClose;
};

const choose = (...files: File[]): Promise<void> =>
  userEvent.upload(screen.getByLabelText('Chọn tệp', { selector: 'input' }), files);

const getSend = (): HTMLElement => screen.getByRole('button', { name: 'Tải lên' });
const send = (): Promise<void> => userEvent.click(getSend());
const getChosen = (): HTMLElement[] => screen.queryAllByRole('listitem');

beforeAll(stubModalDialogs);

beforeEach(() => {
  stubViewportWidth(1440);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AddPartnerFilesDialog (FIN-21 UC-05)', () => {
  it('sends each file with what is said of it, then closes and says how many (step 8)', async () => {
    const asked = serve();
    const onClose = open();
    expect(getSend()).toBeDisabled();

    await choose(makeFile('GiayPhepKD.pdf'), makeFile('HopDongKhung.pdf'));
    const [licence] = getChosen();
    if (!licence) throw new Error('No file is listed');
    expect(licence).toHaveTextContent('GiayPhepKD.pdf · 1 KB');
    await userEvent.type(within(licence).getByLabelText('Ghi chú'), 'Bản sao y');
    await userEvent.click(within(licence).getByRole('combobox', { name: 'Loại hồ sơ' }));
    await userEvent.click(screen.getByRole('option', { name: 'Giấy phép kinh doanh' }));
    await send();

    expect(await screen.findByText('Đã đính kèm 2 tệp')).toBeInTheDocument();
    expect(onClose).toHaveBeenCalledOnce();
    expect(asked.bodies).toEqual([
      {
        storedFileId: 'f-1',
        existingFileId: null,
        category: ERecordFileCategory.BusinessLicense,
        note: 'Bản sao y',
      },
      { storedFileId: 'f-2', existingFileId: null, category: null, note: null },
    ]);
  });

  it('leaves out a file over 20 MB and one chosen twice, and sends the others (E2, E6)', async () => {
    const asked = serve();
    const onClose = open();

    await choose(
      makeLargeFile('HopDong-ThueVP-scan.pdf'),
      makeFile('IMG_0012.jpg', 'same'),
      makeFile('IMG_0015.jpg', 'same'),
    );

    expect(
      screen.getByText(
        'Tệp HopDong-ThueVP-scan.pdf lớn hơn 20 MB. Hãy giảm dung lượng, chia thành nhiều tệp hoặc chọn tệp khác',
      ),
    ).toBeVisible();
    expect(
      await screen.findByText(
        'Tệp IMG_0012.jpg và tệp IMG_0015.jpg có nội dung giống nhau. Hệ thống chỉ tải lên tệp IMG_0012.jpg',
      ),
    ).toBeVisible();
    // Nothing is asked of a file that is never sent.
    expect(screen.getAllByLabelText('Ghi chú')).toHaveLength(1);
    await send();

    expect(await screen.findByText('Đã đính kèm 1 tệp. 2 tệp không tải được')).toBeInTheDocument();
    expect([asked.uploads, asked.bodies.length]).toEqual([1, 1]);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('takes a file out by "Bỏ", and with the last one the sending (step 2)', async () => {
    serve();
    const onClose = open();

    await choose(makeFile('IMG_0012.jpg', 'same'), makeFile('IMG_0015.jpg', 'same'));
    await screen.findByText(/có nội dung giống nhau/);
    await userEvent.click(screen.getByRole('button', { name: 'Bỏ tệp IMG_0012.jpg' }));

    // The one left is a copy of nothing any more.
    await waitFor(() => expect(screen.queryByText(/có nội dung giống nhau/)).toBeNull());
    await userEvent.click(screen.getByRole('button', { name: 'Bỏ tệp IMG_0015.jpg' }));

    expect(getChosen()).toEqual([]);
    expect(getSend()).toBeDisabled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('asks before the files chosen are dropped (MSG-CHUNG-37)', async () => {
    const onClose = open();
    await choose(makeFile('GiayPhepKD.pdf'));

    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    const question = screen.getByRole('dialog', { name: 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?' });
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(within(question).getByRole('button', { name: 'Vẫn rời đi' }));

    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe('a file the store has already (FIN-21 UC-05 A2)', () => {
  const openQuestion = async () => {
    const asked = serve({ duplicateOf: duplicatePartnerFileFixture.duplicateOf });
    const onClose = open();
    await choose(makeFile('HoaDon-ban-sao.pdf'));
    await send();
    const dialog = await screen.findByRole('dialog', { name: 'Tệp đã có trong kho tệp' });
    return { asked, onClose, dialog };
  };

  it.each([
    ['Dùng tệp đã có', 'f-old'],
    ['Vẫn tải lên', null],
  ])('names it and the records that hold it; "%s" attaches one of the two', async (name, id) => {
    const { asked, onClose, dialog } = await openQuestion();

    expect(dialog).toHaveTextContent(
      'Tệp có nội dung giống tệp HD-0001234.pdf đã tải lên ngày 06/01/2027',
    );
    expect(dialog).toHaveTextContent('Đang gắn với:BT-2027-00012');
    await userEvent.click(within(dialog).getByRole('button', { name }));

    expect(await screen.findByText('Đã đính kèm 1 tệp')).toBeInTheDocument();
    expect(asked.bodies).toEqual([
      { storedFileId: 'f-1', existingFileId: id, category: null, note: null },
    ]);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('attaches nothing by "Bỏ qua tệp này", nor says anything', async () => {
    const { asked, onClose, dialog } = await openQuestion();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Bỏ qua tệp này' }));

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(asked.bodies).toEqual([]);
    expect(screen.queryByText(/^Đã đính kèm/)).not.toBeInTheDocument();
  });

  it('says so when the partner holds it (E5)', async () => {
    const { onClose, dialog } = await openQuestion();
    server.use(
      http.post('*/partners/:id/attachments', () =>
        HttpResponse.json(
          { message: 'Held', code: EApiErrorCode.PartnerFileAlreadyAttached },
          { status: 409 },
        ),
      ),
    );

    await userEvent.click(within(dialog).getByRole('button', { name: 'Dùng tệp đã có' }));

    expect(await screen.findByText('Tệp này đã được đính kèm. Hãy chọn tệp khác')).toBeVisible();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('a sending that fails', () => {
  it('goes on after a file the store did not keep, and sends that one alone again (E7)', async () => {
    const asked = serve({}, { status: 503, code: EApiErrorCode.UploadFileNotStored }, {}, {});
    const onClose = open();

    await choose(makeFile('a.pdf'), makeFile('b.pdf', 'bb'), makeFile('c.pdf', 'ccc'));
    await send();

    expect(await screen.findByText('Tải tệp không thành công. Hãy thử lại')).toBeVisible();
    expect(screen.getByText('Đã đính kèm 2 tệp. 1 tệp không tải được')).toBeInTheDocument();
    expect(getChosen()).toHaveLength(1);
    expect(getChosen()[0]).toHaveTextContent('b.pdf');
    expect(onClose).not.toHaveBeenCalled();
    await send();

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(asked.uploads).toBe(4);
    expect(asked.bodies).toHaveLength(3);
  });

  it('stops at a partner merged meanwhile, whose files are added elsewhere (E10)', async () => {
    const asked = serve();
    server.use(
      http.post('*/partners/:id/attachments', () =>
        HttpResponse.json(
          {
            message: 'Merged',
            code: EApiErrorCode.PartnerMerged,
            mentions: ['DT00131', 'DT00125'],
          },
          { status: 409 },
        ),
      ),
    );
    const onClose = open();

    await choose(makeFile('a.pdf'), makeFile('b.pdf', 'bb'));
    await send();

    expect(
      await screen.findByText(
        'Đối tác DT00131 đang ở trạng thái Đã gộp nên không thêm tệp được. Hãy làm việc này ở đối tác giữ lại DT00125',
      ),
    ).toBeVisible();
    expect(asked.uploads).toBe(1);
    expect(getSend()).toBeDisabled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps the files when the connection is lost, for "Tải lại" to send again', async () => {
    serve();
    server.use(
      http.post('*/partners/attachments/upload', () => HttpResponse.error(), { once: true }),
    );
    const onClose = open();

    await choose(makeFile('a.pdf'));
    await send();
    expect(
      await screen.findByText('Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại'),
    ).toBeVisible();
    expect(getChosen()).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  });
});

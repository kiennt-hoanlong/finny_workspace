import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  earlierNightlyRunFixture,
  EVIDENCE_FILE_TEXT,
  mindraFixture,
  reconciliationRefusalFixtures,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { ReconciliationView } from './reconciliation-view';

const cells = (...actions: EPermissionAction[]) =>
  actions.map((action) => composePermissionCode(EAuditModule.Fin13, action));

const VIEW = cells(EPermissionAction.View);
const CONFIRM = cells(EPermissionAction.View, EPermissionAction.ConfirmDifference);

const RESOLVE_URL = '*/balance-reconciliation/discrepancies/:id/resolve';
const FILE_URL = '*/balance-reconciliation/discrepancies/:id/attachments/:attachmentId';
const UPLOAD_URL = '*/api/backend/balance-reconciliation/attachments/upload';

const NOTE = 'Số dư theo đối tượng cộng hai lần khi ghi sổ lại, các dòng bút toán đúng';
const FILE_LIMIT = 'Mỗi dòng chỉ gắn tối đa 5 tệp. Hãy bỏ bớt một tệp bằng nút Bỏ tệp rồi chọn lại';
const TOO_LARGE_BYTES = 20 * 1024 * 1024 + 1;

const renderView = (searchParams = '') =>
  renderWithProviders(
    <ReconciliationView
      forbidden={<p>forbidden</p>}
      loading={<p>loading</p>}
      renderError={() => <p>error</p>}
    />,
    { locale: 'vi', searchParams, hasUrlMemory: true },
  );

const makeFile = (name: string, size?: number): File => {
  const file = new File(['%PDF'], name);
  if (size !== undefined) Object.defineProperty(file, 'size', { value: size });
  return file;
};

/** The upload route of the reconciliation keeping the files sent to it, `names` in that order. */
const serveUploads = (...names: string[]) => {
  let sent = 0;
  server.use(
    http.post(UPLOAD_URL, () => {
      const fileName = names[sent];
      sent += 1;
      return HttpResponse.json(
        { storedFileId: `f-${sent}`, fileName, byteSize: 4, duplicateOf: null },
        { status: 201 },
      );
    }),
  );
  return () => sent;
};

const findInput = () => screen.findByLabelText<HTMLInputElement>('Chọn tệp', { selector: 'input' });

describe('evidence files of "Xử lý chênh lệch"', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends the files chosen with the marking (Figma 736:356150)', async () => {
    signInWith(CONFIRM, mindraFixture);
    serveUploads('hop-dong-thue.pdf');
    const sent: unknown[] = [];
    server.use(
      http.post(RESOLVE_URL, async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json({ closedCount: 1 });
      }),
    );
    renderView();

    await userEvent.upload(await findInput(), makeFile('hop-dong-thue.pdf'));
    expect(await screen.findByRole('button', { name: 'Bỏ tệp hop-dong-thue.pdf' })).toBeEnabled();
    expect(screen.getByText('Tệp bằng chứng, tối đa 5 tệp, mỗi tệp 20 MB')).toBeInTheDocument();

    await userEvent.type(screen.getByRole('textbox', { name: 'Ghi chú xử lý' }), NOTE);
    await userEvent.click(screen.getByRole('button', { name: 'Đánh dấu đã xử lý' }));

    await waitFor(() => expect(sent).toEqual([{ note: NOTE, storedFileIds: ['f-1'] }]));
  });

  it('leaves out a file that is no PDF, photo nor Excel, by its name (Bảng 4.13; MSG-CHUNG-28)', async () => {
    signInWith(CONFIRM, mindraFixture);
    const taken = ['bien-ban.pdf', 'anh.JPG', 'sao-ke.xlsx', 'sao-ke.xls'];
    const getSent = serveUploads(...taken);
    renderView();

    await userEvent.upload(
      await findInput(),
      ['bien-ban.docx', ...taken].map((name) => makeFile(name)),
    );

    expect(
      await screen.findByText(
        'Tệp bien-ban.docx không đúng loại. Hãy chọn tệp PDF, ảnh hoặc Excel',
      ),
    ).toHaveAttribute('role', 'alert');
    expect(await screen.findByRole('button', { name: 'Bỏ tệp sao-ke.xls' })).toBeEnabled();
    expect(screen.getAllByRole('button', { name: /^Bỏ tệp / })).toHaveLength(taken.length);
    expect(getSent()).toBe(taken.length);
  });

  it('leaves out a file that is not what its name says (Bảng 4.13; MSG-CHUNG-27)', async () => {
    signInWith(CONFIRM, mindraFixture);
    server.use(
      http.post(UPLOAD_URL, () =>
        HttpResponse.json(
          {
            code: EApiErrorCode.UploadFileInvalid,
            message: 'The file is not taken here',
            mentions: ['chuong-trinh.pdf'],
          },
          { status: 400 },
        ),
      ),
    );
    renderView();

    await userEvent.upload(await findInput(), makeFile('chuong-trinh.pdf'));

    expect(
      await screen.findByText('Tệp không hợp lệ hoặc có mã độc. Hãy chọn tệp khác'),
    ).toHaveAttribute('role', 'alert');
    expect(
      screen.queryByRole('button', { name: 'Bỏ tệp chuong-trinh.pdf' }),
    ).not.toBeInTheDocument();
  });

  it.each([
    [
      'the store did not keep the file (8f)',
      () =>
        HttpResponse.json(
          { code: EApiErrorCode.UploadFileNotStored, message: 'The file was not stored' },
          { status: 503 },
        ),
      'Tải tệp không thành công. Hãy thử lại',
    ],
    [
      'the connection is lost (MSG-CHUNG-35)',
      () => HttpResponse.error(),
      'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại',
    ],
  ])('says it when %s', async (_case, answer, sentence) => {
    signInWith(CONFIRM, mindraFixture);
    server.use(http.post(UPLOAD_URL, answer));
    renderView();

    await userEvent.upload(await findInput(), makeFile('bien-ban.pdf'));

    expect(await screen.findByText(sentence)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Bỏ tệp bien-ban.pdf' })).not.toBeInTheDocument();
  });

  it('leaves out the sixth file and says why (8d; Figma 1475:295920)', async () => {
    signInWith(CONFIRM, mindraFixture);
    renderView();

    await userEvent.upload(
      await findInput(),
      ['a', 'b', 'c', 'd', 'e', 'f'].map((name) => makeFile(`${name}.pdf`)),
    );

    expect(await screen.findByText(FILE_LIMIT)).toBeInTheDocument();
  });

  it('leaves out a file over 20 MB and says why (8e; Figma 1475:296212)', async () => {
    signInWith(CONFIRM, mindraFixture);
    renderView();

    await userEvent.upload(await findInput(), makeFile('so-phu-ngan-hang.pdf', TOO_LARGE_BYTES));

    expect(
      await screen.findByText(
        'Tệp so-phu-ngan-hang.pdf lớn hơn 20 MB. Hãy giảm dung lượng, chia thành nhiều tệp hoặc chọn tệp khác',
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Bỏ tệp so-phu-ngan-hang.pdf' }),
    ).not.toBeInTheDocument();
  });

  it('says the limit when the server counts more files than a line takes', async () => {
    signInWith(CONFIRM, mindraFixture);
    const { status, body } = reconciliationRefusalFixtures.discrepancyAttachmentLimit;
    server.use(http.post(RESOLVE_URL, () => HttpResponse.json(body, { status })));
    renderView();

    await userEvent.type(await screen.findByRole('textbox', { name: 'Ghi chú xử lý' }), NOTE);
    await userEvent.click(screen.getByRole('button', { name: 'Đánh dấu đã xử lý' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Chưa đánh dấu được dòng chênh lệch');
    expect(alert).toHaveTextContent(FILE_LIMIT);
  });

  it('lets anyone who sees the line save the files of its marking (bước 6)', async () => {
    signInWith(VIEW, mindraFixture);
    const read: string[] = [];
    const saved: Blob[] = [];
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
      if (blob instanceof Blob) saved.push(blob);
      return 'blob:evidence';
    });
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function recordClick(
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });
    server.use(
      http.get<{ id: string; attachmentId: string }>(FILE_URL, ({ params }) => {
        read.push(`${params.id}/${params.attachmentId}`);
        return new HttpResponse(EVIDENCE_FILE_TEXT, {
          headers: { 'Content-Type': 'application/pdf' },
        });
      }),
    );
    renderView(`?run=${earlierNightlyRunFixture.id}`);

    expect(
      await screen.findByRole('button', { name: 'Tải tệp Sao-ke-cong-no-DT00150.xlsx' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Tệp bằng chứng')).toBeInTheDocument();
    expect(screen.queryByLabelText('Chọn tệp', { selector: 'input' })).not.toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: 'Tải tệp Bien-ban-doi-soat-331.pdf' }),
    );

    await waitFor(() => expect(names).toEqual(['Bien-ban-doi-soat-331.pdf']));
    expect(read).toEqual(['disc-131-manual/da-1']);
    expect(await saved[0]?.text()).toBe(EVIDENCE_FILE_TEXT);
  });
});

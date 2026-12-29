import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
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

const findInput = () => screen.findByLabelText<HTMLInputElement>('Chọn tệp', { selector: 'input' });

describe('evidence files of "Xử lý chênh lệch"', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sends the files chosen with the marking (Figma 736:356150)', async () => {
    signInWith(CONFIRM, mindraFixture);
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

    await waitFor(() => expect(sent).toEqual([{ note: NOTE, storedFileIds: ['sf-1'] }]));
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

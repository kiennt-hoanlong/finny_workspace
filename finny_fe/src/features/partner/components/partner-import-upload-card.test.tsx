import { EApiErrorCode } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import writeXlsxFile from 'write-excel-file/browser';

import {
  partnerImportFixture,
  partnerImportHeader,
  renderWithProviders,
  server,
} from '@/test-utils';

import { usePartnerImportCreation } from '../use-partner-import-creation';
import { usePartnerImportUpload } from '../use-partner-import-upload';
import { PartnerImportUploadCard } from './partner-import-upload-card';

import type { IPartnerImportCreation } from '../use-partner-import-creation';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const toXlsx = async (rows: string[][], name: string) =>
  new File([await writeXlsxFile(rows).toBlob()], name, { type: XLSX_TYPE });

/** The card and the file chosen in it, which the tabs hold. */
const HeldCard = ({ creation }: { creation: IPartnerImportCreation }) => (
  <PartnerImportUploadCard upload={usePartnerImportUpload(creation)} />
);

/** The card as the page holds it: reading and sending the file for real, against the MSW API. */
const CardWithCreation = () => <HeldCard creation={usePartnerImportCreation()} />;

/** The card with `creation` stood in for, to show a state the API would take time to reach. */
const renderCard = (creation: Partial<IPartnerImportCreation> = {}) => {
  const upload = vi.fn<IPartnerImportCreation['upload']>();
  const clearProblem = vi.fn();
  renderWithProviders(
    <HeldCard
      creation={{
        upload,
        isBusy: false,
        isFileProblem: false,
        isLost: false,
        clearProblem,
        readImportsAgain: vi.fn(),
        ...creation,
      }}
    />,
  );
  return { upload, clearProblem };
};

/** Records what `POST /partner-imports` receives. */
const recordUploads = (): unknown[] => {
  const bodies: unknown[] = [];
  server.use(
    http.post('*/partner-imports', async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({ code: 'INTERNAL', requestId: 'req-upload' }, { status: 500 });
    }),
  );
  return bodies;
};

const getFileInput = () => screen.getByLabelText('Excel file made from the template');

/** A busy machine takes seconds to write a file of 5.200 rows, and as long to read it. */
const LARGE_FILE_MS = 10_000;

/** A file of the template holding one partner. */
const templateFile = async (name = 'A.xlsx') =>
  toXlsx([partnerImportHeader('Tên đối tác', 'Loại đối tác'), ['Minh An', 'Tổ chức']], name);

describe('PartnerImportUploadCard', () => {
  it('names the limits of a file and what happens to codes already in the directory', () => {
    renderCard();

    expect(screen.getByRole('region', { name: 'Upload a file' })).toHaveTextContent(
      'Up to 5.000 rows or 5 MB',
    );
    expect(
      screen.getByText(/A row whose code is already in the directory is skipped/),
    ).toBeVisible();
  });

  it('asks for a file before uploading', async () => {
    const { upload } = renderCard();

    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No file chosen. Choose an Excel file made from the template',
    );
    expect(upload).not.toHaveBeenCalled();
  });

  it('sends the rows of the template, then empties the card', async () => {
    renderWithProviders(<CardWithCreation />);
    const file = await toXlsx(
      [
        partnerImportHeader('Tên đối tác *', 'Loại đối tác *', 'Mã số thuế'),
        ['Công ty CP In Hoa Sen', 'Tổ chức', '0312345678'],
      ],
      'DanhBaDoiTac.xlsx',
    );
    const bodies: unknown[] = [];
    server.use(
      http.post('*/partner-imports', async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(partnerImportFixture, { status: 201 });
      }),
    );

    await userEvent.upload(getFileInput(), file);
    expect(screen.getByText('DanhBaDoiTac.xlsx')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

    await waitFor(() => expect(screen.queryByText('DanhBaDoiTac.xlsx')).not.toBeInTheDocument());
    expect(bodies).toEqual([
      {
        fileName: 'DanhBaDoiTac.xlsx',
        rows: [
          {
            rowNumber: 1,
            cells: { name: 'Công ty CP In Hoa Sen', kind: 'Tổ chức', taxCode: '0312345678' },
          },
        ],
      },
    ]);
  });

  it('keeps a file that is not the template, with the reason (2a)', async () => {
    const bodies = recordUploads();
    renderWithProviders(<CardWithCreation />);
    const file = await toXlsx([['Mã', 'Tên']], 'DanhBa-thang-1.xlsx');

    await userEvent.upload(getFileInput(), file);
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The file does not match the template. Download the template and try again',
    );
    expect(screen.getByText('DanhBa-thang-1.xlsx')).toBeVisible();
    expect(getFileInput()).toHaveAttribute('aria-invalid', 'true');
    expect(bodies).toEqual([]);
  });

  it('refuses a file of another kind by its name, dropped or picked past the filter (2a)', async () => {
    const bodies = recordUploads();
    renderWithProviders(<CardWithCreation />, { locale: 'vi' });
    const input = screen.getByLabelText('Tệp Excel theo mẫu');
    const file = new File(['Mã đối tác,Tên đối tác'], 'DanhBa.csv', { type: 'text/csv' });

    // The dialog of the browser offers .xlsx files first, and still lets others be picked.
    await userEvent.setup({ applyAccept: false }).upload(input, file);
    await userEvent.click(screen.getByRole('button', { name: 'Tải lên' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /^Tệp DanhBa\.csv không đúng loại\. Hãy chọn tệp Excel \.xlsx$/,
    );
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('DanhBa.csv')).toBeVisible();
    expect(bodies).toEqual([]);
  });

  it('refuses a file renamed to .xlsx, which is not a workbook (2a)', async () => {
    const bodies = recordUploads();
    renderWithProviders(<CardWithCreation />, { locale: 'vi' });
    const input = screen.getByLabelText('Tệp Excel theo mẫu');

    await userEvent.upload(input, new File(['Ghi chú'], 'DanhBa.xlsx', { type: XLSX_TYPE }));
    await userEvent.click(screen.getByRole('button', { name: 'Tải lên' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /^Tệp không hợp lệ hoặc có mã độc\. Hãy chọn tệp khác$/,
    );
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(bodies).toEqual([]);
  });

  it.each([
    [
      '5.200 rows',
      async () =>
        toXlsx(
          [
            partnerImportHeader('Tên đối tác', 'Loại đối tác'),
            ...Array.from({ length: 5200 }, (_, index) => [`Đối tác ${index + 1}`, 'Tổ chức']),
          ],
          'DanhBa.xlsx',
        ),
      'Tệp có 5.200 dòng, tối đa 5.000 dòng. Hãy chia thành nhiều tệp, mỗi tệp một lần nhập',
    ],
    [
      '6 MB',
      () => new File([new Uint8Array(6 * 1024 * 1024)], 'DanhBa.xlsx', { type: XLSX_TYPE }),
      'Tệp nặng 6 MB, tối đa 5 MB. Hãy chia thành nhiều tệp, mỗi tệp một lần nhập',
    ],
  ])(
    'says what a file over a limit holds: %s (2b, P5-T06-S3)',
    async (_, makeFile, sentence) => {
      const bodies = recordUploads();
      renderWithProviders(<CardWithCreation />, { locale: 'vi' });
      const input = screen.getByLabelText('Tệp Excel theo mẫu');

      await userEvent.upload(input, await makeFile());
      await userEvent.click(screen.getByRole('button', { name: 'Tải lên' }));

      const alert = await screen.findByRole('alert', {}, { timeout: LARGE_FILE_MS });
      expect(alert.textContent).toBe(sentence);
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(bodies).toEqual([]);
    },
    2 * LARGE_FILE_MS,
  );

  it('removes the chosen file, and with it the reason it was refused', async () => {
    renderWithProviders(<CardWithCreation />);
    await userEvent.upload(getFileInput(), await toXlsx([['Mã', 'Tên']], 'DanhBa.xlsx'));
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));
    await screen.findByRole('alert');

    await userEvent.click(screen.getByRole('button', { name: 'Remove DanhBa.xlsx' }));

    expect(screen.queryByText('DanhBa.xlsx')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('waits while the rows are on their way, and shows why the API refused them', () => {
    renderCard({ isBusy: true, problemText: 'The server could not be reached' });

    expect(screen.getByRole('button', { name: 'Uploading…' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('The server could not be reached');
  });

  it('drops the reason the last file was refused once another file is chosen', async () => {
    const { clearProblem } = renderCard({ problemText: 'The server could not be reached' });

    await userEvent.upload(getFileInput(), await toXlsx([['Mã', 'Tên']], 'DanhBa-moi.xlsx'));

    expect(clearProblem).toHaveBeenCalled();
  });

  it('says why the API refused the file, until another one is chosen', async () => {
    const bodies = recordUploads();
    renderWithProviders(<CardWithCreation />);
    const file = await toXlsx(
      [partnerImportHeader('Tên đối tác', 'Loại đối tác'), ['Minh An', 'Tổ chức']],
      'A.xlsx',
    );

    await userEvent.upload(getFileInput(), file);
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The system ran into an error, reference code req-upload. Please try again or send this ' +
        'code to an administrator',
    );
    // The file is not at fault.
    expect(getFileInput()).not.toHaveAttribute('aria-invalid', 'true');
    expect(bodies).toHaveLength(1);
    await userEvent.upload(getFileInput(), await toXlsx([['Mã', 'Tên']], 'B.xlsx'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each([
    [
      'the proxy, without a code',
      () =>
        new HttpResponse('<html><body>413 Request Entity Too Large</body></html>', {
          status: 413,
          headers: { 'Content-Type': 'text/html' },
        }),
    ],
    [
      'the API',
      () => HttpResponse.json({ code: EApiErrorCode.PartnerImportTooLarge }, { status: 413 }),
    ],
  ])(
    'says the file holds too much data when %s refuses it as too large (2b)',
    async (_, answer) => {
      server.use(http.post('*/partner-imports', answer));
      renderWithProviders(<CardWithCreation />);
      const file = await toXlsx(
        [partnerImportHeader('Tên đối tác', 'Loại đối tác'), ['Minh An', 'Tổ chức']],
        'A.xlsx',
      );

      await userEvent.upload(getFileInput(), file);
      await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'The file holds too much data to send at once. Split it into smaller files',
      );
      expect(getFileInput()).toHaveAttribute('aria-invalid', 'true');
    },
  );

  it('says the user may not import when the API refuses them, the file not at fault', async () => {
    server.use(
      http.post('*/partner-imports', () =>
        HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
      ),
    );
    renderWithProviders(<CardWithCreation />);
    const file = await toXlsx(
      [partnerImportHeader('Tên đối tác', 'Loại đối tác'), ['Minh An', 'Tổ chức']],
      'A.xlsx',
    );

    await userEvent.upload(getFileInput(), file);
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You do not have permission to do this. Contact your administrator',
    );
    expect(getFileInput()).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('A.xlsx')).toBeVisible();
  });

  it('names the cell Excel changed, and sends nothing', async () => {
    const bodies = recordUploads();
    renderWithProviders(<CardWithCreation />);
    const written = await writeXlsxFile([
      partnerImportHeader('Tên đối tác', 'Loại đối tác', 'Mã số thuế').map((value) => ({
        value,
        type: String,
      })),
      [
        { value: 'Minh An', type: String },
        { value: 'Tổ chức', type: String },
        { value: 101234567, type: Number },
      ],
    ]).toBlob();

    await userEvent.upload(getFileInput(), new File([written], 'DanhBa.xlsx', { type: XLSX_TYPE }));
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Cell C2 (Tax code) holds a number or a date, so Excel may have changed the value, such as by dropping leading zeros. Format the column as Text and type the value again',
    );
    expect(bodies).toEqual([]);
  });

  it('drops a file the browser no longer reads, as once it was saved again, to be chosen anew', async () => {
    const bodies = recordUploads();
    renderWithProviders(<CardWithCreation />);
    const file = await toXlsx(
      [partnerImportHeader('Tên đối tác', 'Loại đối tác'), ['Minh An', 'Tổ chức']],
      'A.xlsx',
    );
    // What Chrome does once the file chosen was changed on disk.
    Object.defineProperty(file, 'arrayBuffer', {
      value: () =>
        Promise.reject(new DOMException('The file could not be read', 'NotReadableError')),
    });

    await userEvent.upload(getFileInput(), file);
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The file changed or moved after it was chosen. Choose it again',
    );
    expect(screen.queryByText('A.xlsx')).not.toBeInTheDocument();
    expect(bodies).toEqual([]);
  });

  it('keeps the file unmarked when its reader fails in a way of its own', async () => {
    const bodies = recordUploads();
    vi.doMock('read-excel-file/universal', () => {
      throw new Error('The reader failed');
    });
    try {
      renderWithProviders(<CardWithCreation />);

      await userEvent.upload(getFileInput(), await templateFile());
      await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'The file could not be read. Try again',
      );
      expect(getFileInput()).not.toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByText('A.xlsx')).toBeVisible();
      expect(bodies).toEqual([]);
    } finally {
      vi.doUnmock('read-excel-file/universal');
    }
  });

  describe('when Finny gives no answer (MSG-CHUNG-35)', () => {
    it.each([
      ['the connection drops', () => HttpResponse.error()],
      [
        'the backend is out of reach',
        () => HttpResponse.json({ code: EApiErrorCode.UpstreamUnavailable }, { status: 502 }),
      ],
    ])('offers the file box again, and sends nothing on its own: %s', async (_, answer) => {
      const post = vi.fn(answer);
      server.use(http.post('*/partner-imports', post));
      renderWithProviders(<CardWithCreation />, { locale: 'vi' });
      const input = screen.getByLabelText('Tệp Excel theo mẫu');
      await userEvent.upload(input, await templateFile());
      await userEvent.click(screen.getByRole('button', { name: 'Tải lên' }));

      const notice = await screen.findByRole('alert');
      expect(
        within(notice).getByText('Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại'),
      ).toBeVisible();
      // The file is not at fault.
      expect(input).not.toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByText('A.xlsx')).toBeVisible();

      await userEvent.click(within(notice).getByRole('button', { name: 'Tải lại' }));

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.queryByText('A.xlsx')).not.toBeInTheDocument();
      expect(input).toHaveFocus();
      expect(post).toHaveBeenCalledTimes(1);
    });

    it('offers it too when the reader itself cannot be fetched, and reads the next file', async () => {
      const bodies = recordUploads();
      // The browser rejects the import of the reader; Vitest would wrap what this factory throws,
      // so the failure comes one step later, as the reader is taken from its module.
      vi.doMock('read-excel-file/universal', () => ({
        get readSheet() {
          throw new TypeError('Failed to fetch dynamically imported module');
        },
      }));
      try {
        renderWithProviders(<CardWithCreation />);
        await userEvent.upload(getFileInput(), await templateFile());
        await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

        expect(await screen.findByRole('alert')).toHaveTextContent(
          'Could not connect to Finny. Check the network, then press Reload',
        );
        expect(getFileInput()).not.toHaveAttribute('aria-invalid', 'true');
        expect(bodies).toEqual([]);
      } finally {
        vi.doUnmock('read-excel-file/universal');
      }

      await userEvent.click(screen.getByRole('button', { name: 'Reload' }));
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      await userEvent.upload(getFileInput(), await templateFile('B.xlsx'));
      await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

      await waitFor(() => expect(bodies).toMatchObject([{ fileName: 'B.xlsx' }]));
    });

    it('says instead that a file that ran out of time may have been taken', async () => {
      server.use(
        http.post('*/partner-imports', () =>
          HttpResponse.json({ code: EApiErrorCode.UpstreamUnavailable }, { status: 504 }),
        ),
      );
      renderWithProviders(<CardWithCreation />);
      await userEvent.upload(getFileInput(), await templateFile());
      await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'The server took too long to answer. Your action may have gone through: check before you ' +
          'try again.',
      );
      expect(screen.queryByRole('button', { name: 'Reload' })).not.toBeInTheDocument();
    });
  });
});

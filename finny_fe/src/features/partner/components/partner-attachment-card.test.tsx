import {
  EApiErrorCode,
  EAuditObjectType,
  EFileRecordKind,
  EPartnerStatus,
  EPermissionAction,
  ERecordFileCategory,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  fin03Cells,
  hoanLongFixture,
  partnerAttachmentFixtures,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { PartnerAttachmentCard } from './partner-attachment-card';

import type { IPartnerAttachment } from '@finny/shared';

const CONTRACT = 'HopDongKhung-MinhAn.pdf';
const CONTACTS = 'DanhSachLienHe.xlsx';
/** The last cell of a row: what its three icons say when pointed at. */
const ICONS = 'Tải vềSửaGỡ';

interface IWrites {
  edits: unknown[];
  removals: string[];
}

/** Serves the files, and keeps what is written to them. */
const serveFiles = (files: IPartnerAttachment[] = partnerAttachmentFixtures): IWrites => {
  const writes: IWrites = { edits: [], removals: [] };
  let list = files;
  server.use(
    http.get('*/partners/:id/attachments', () => HttpResponse.json(list)),
    http.put('*/partners/:id/attachments/:attachmentId', async ({ params, request }) => {
      const body = (await request.json()) as Pick<IPartnerAttachment, 'category' | 'note'>;
      writes.edits.push(body);
      const { category, note } = body;
      list = list.map((file) =>
        file.id === params.attachmentId ? { ...file, category, note } : file,
      );
      return HttpResponse.json(list.find(({ id }) => id === params.attachmentId));
    }),
    http.delete('*/partners/:id/attachments/:attachmentId', ({ params }) => {
      writes.removals.push(String(params.attachmentId));
      list = list.filter(({ id }) => id !== params.attachmentId);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return writes;
};

/** The card, once its files and the cells of the user are read. */
const openCard = async (status: EPartnerStatus = EPartnerStatus.Active): Promise<HTMLElement> => {
  const { queryClient } = renderWithProviders(
    <PartnerAttachmentCard partner={{ id: 'pt-1', status }} />,
    { locale: 'vi' },
  );
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  return screen.getByRole('region', { name: /^Tệp đính kèm/ });
};

const readRows = (): (string | null)[][] => {
  const [, ...rows] = within(screen.getByRole('table')).getAllByRole('row');
  return rows.map((row) =>
    within(row)
      .getAllByRole('cell')
      .map(({ textContent }) => textContent),
  );
};

/** What the browser was handed: the name of a file saved, or the address a tab went to. */
const watchBrowser = (): { saved: string[]; shown: string[] } => {
  const handed = { saved: [] as string[], shown: [] as string[] };
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: () => 'blob:file-1', revokeObjectURL: vi.fn() }),
  );
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function recordClick(
    this: HTMLAnchorElement,
  ) {
    handed.saved.push(this.download);
  });
  vi.stubGlobal('open', () => ({
    location: { assign: (address: string) => handed.shown.push(address) },
    close: vi.fn(),
  }));
  return handed;
};

const serveBytes = (type: string): void =>
  server.use(
    http.get('*/partners/:id/attachments/:attachmentId/file', () =>
      HttpResponse.arrayBuffer(new TextEncoder().encode('%PDF-1.7').buffer, {
        headers: { 'Content-Type': type },
      }),
    ),
  );

beforeAll(stubModalDialogs);

beforeEach(() => {
  stubViewportWidth(1440);
  signInWith(fin03Cells(EPermissionAction.Update));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('PartnerAttachmentCard (UC 4.3 step 1, FIN-21 UC-05 to UC-07)', () => {
  it('counts the files in its title, and says of each what the use case lists', async () => {
    serveFiles();
    const card = await openCard();

    expect(within(card).getByRole('heading')).toHaveTextContent('Tệp đính kèm (2)');
    expect(
      within(card)
        .getAllByRole('columnheader')
        .map((header) => header.textContent || header.getAttribute('aria-label')),
    ).toEqual([
      'Tên tệp',
      'Loại hồ sơ',
      'Ghi chú',
      'Dung lượng',
      'Người tải lên và ngày',
      'Hạn lưu trữ',
      'Thao tác',
    ]);
    expect(readRows()).toEqual([
      [
        `${CONTRACT}Đang gắn với 3 bản ghi`,
        'Hợp đồng',
        'Hợp đồng khung mua vật tư năm 2027',
        '1,2 MB',
        'Kế toán trưởng, 05/01/2027',
        'Vĩnh viễn',
        ICONS,
      ],
      [CONTACTS, '', '', '420 KB', 'Kế toán viên, 06/01/2027', 'Vĩnh viễn', ICONS],
    ]);
  });

  it('says so when there is no file', async () => {
    serveFiles([]);
    const card = await openCard();

    expect(within(card).getByRole('heading')).toHaveTextContent('Tệp đính kèm (0)');
    expect(within(card).getByText('Chưa có tệp đính kèm')).toBeVisible();
    expect(within(card).getByRole('button', { name: 'Thêm tệp' })).toBeVisible();
  });

  it.each([
    ['a user who may only view', fin03Cells(), undefined, EPartnerStatus.Active],
    [
      'a working company that is inactive',
      fin03Cells(EPermissionAction.Update),
      { ...hoanLongFixture, isActive: false },
      EPartnerStatus.Active,
    ],
    [
      'a merged partner (UC 4.3 1a)',
      fin03Cells(EPermissionAction.Update),
      undefined,
      EPartnerStatus.Merged,
    ],
  ])('only opens and saves for %s', async (_case, permissions, company, status) => {
    signInWith(permissions, company);
    serveFiles();
    const card = await openCard(status);

    expect(
      within(card)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label') ?? button.textContent),
    ).toEqual([
      CONTRACT,
      'Đang gắn với 3 bản ghi',
      `Tải về ${CONTRACT}`,
      CONTACTS,
      `Tải về ${CONTACTS}`,
    ]);
  });

  it('lists the files one under the other on a tablet, with what the columns hold', async () => {
    stubViewportWidth(1024);
    serveFiles();
    const card = await openCard();

    expect(within(card).queryByRole('table')).not.toBeInTheDocument();
    const [contract] = within(card).getAllByRole('listitem');
    expect(contract).toHaveTextContent(
      'Hợp đồng · 1,2 MB · Kế toán trưởng, 05/01/2027 · Hạn lưu trữ: Vĩnh viễn',
    );
    expect(contract).toHaveTextContent('Hợp đồng khung mua vật tư năm 2027');
  });
});

describe('opening a file (FIN-21 UC-06)', () => {
  it('shows a PDF in a new tab, and saves a file of another kind', async () => {
    const handed = watchBrowser();
    serveBytes('application/pdf');
    serveFiles();
    await openCard();

    await userEvent.click(screen.getByRole('button', { name: CONTRACT }));
    await waitFor(() => expect(handed.shown).toEqual(['blob:file-1']));
    await userEvent.click(screen.getByRole('button', { name: CONTACTS }));
    await waitFor(() => expect(handed.saved).toEqual([CONTACTS]));
  });

  it('saves a file named as a PDF whose content is not one', async () => {
    const handed = watchBrowser();
    serveBytes('application/octet-stream');
    serveFiles();
    await openCard();

    await userEvent.click(screen.getByRole('button', { name: CONTRACT }));

    await waitFor(() => expect(handed).toEqual({ saved: [CONTRACT], shown: [] }));
  });

  it('saves a PDF too by "Tải về"', async () => {
    const handed = watchBrowser();
    serveBytes('application/pdf');
    serveFiles();
    await openCard();

    await userEvent.click(screen.getByRole('button', { name: `Tải về ${CONTRACT}` }));

    await waitFor(() => expect(handed).toEqual({ saved: [CONTRACT], shown: [] }));
  });

  it('gives the new tab its file, though the row was turned into boxes meanwhile', async () => {
    const handed = watchBrowser();
    const { promise, resolve } = Promise.withResolvers<undefined>();
    server.use(
      http.get('*/partners/:id/attachments/:attachmentId/file', async () => {
        await promise;
        return HttpResponse.arrayBuffer(new TextEncoder().encode('%PDF-1.7').buffer, {
          headers: { 'Content-Type': 'application/pdf' },
        });
      }),
    );
    serveFiles();
    await openCard();

    await userEvent.click(screen.getByRole('button', { name: CONTRACT }));
    await userEvent.click(screen.getByRole('button', { name: `Sửa thông tin tệp ${CONTRACT}` }));
    expect(screen.queryByRole('button', { name: CONTRACT })).not.toBeInTheDocument();
    resolve(undefined);

    await waitFor(() => expect(handed.shown).toEqual(['blob:file-1']));
  });

  it('lists the records that hold the file, those the user may not view only counted', async () => {
    serveFiles();
    server.use(
      http.get('*/partners/:id/attachments/:attachmentId/records', () =>
        HttpResponse.json({
          records: [
            {
              kind: EFileRecordKind.Partner,
              id: 'pt-1',
              code: 'DT00125',
              name: 'Công ty TNHH Vật tư Minh An',
            },
            {
              kind: EFileRecordKind.JournalEntry,
              id: 'je-12',
              number: null,
              postingDate: '2027-01-11',
              companyName: 'Hoàn Long',
            },
          ],
          hiddenCount: 1,
        }),
      ),
    );
    await openCard();

    await userEvent.click(screen.getByRole('button', { name: 'Đang gắn với 3 bản ghi' }));

    const dialog = screen.getByRole('dialog', { name: 'Đang gắn với 3 bản ghi' });
    const items = await within(dialog).findAllByRole('listitem');
    expect(items.map(({ textContent }) => textContent)).toEqual([
      'DT00125 Công ty TNHH Vật tư Minh An',
      'Bút toán nháp ngày 11/01/2027 · Hoàn Long',
      'và 1 bản ghi bạn không có quyền xem',
    ]);
  });
});

describe('editing a file (FIN-21 UC-05 A3)', () => {
  const startEdit = async (name = CONTRACT): Promise<HTMLElement> => {
    await userEvent.click(screen.getByRole('button', { name: `Sửa thông tin tệp ${name}` }));
    return screen.getByLabelText('Ghi chú');
  };

  it('saves the kind of record and the note against the row as it was read', async () => {
    const { edits } = serveFiles();
    await openCard();

    const note = await startEdit(CONTACTS);
    await userEvent.type(note, '  Danh bạ người liên hệ ');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText('Đã lưu thông tin tệp')).toBeInTheDocument();
    expect(edits).toEqual([
      {
        category: null,
        note: 'Danh bạ người liên hệ',
        expectedUpdatedAt: '2027-01-06T08:00:00.000Z',
      },
    ]);
    expect(readRows()[1]?.[2]).toBe('Danh bạ người liên hệ');
    // The boxes went: the keyboard goes on from the button that opened them.
    expect(screen.getByRole('button', { name: `Sửa thông tin tệp ${CONTACTS}` })).toHaveFocus();
  });

  it('asks before what was typed is dropped, and not when nothing was (MSG-CHUNG-37)', async () => {
    serveFiles();
    await openCard();

    await startEdit();
    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    expect(screen.queryByLabelText('Ghi chú')).not.toBeInTheDocument();

    await userEvent.type(await startEdit(), ' (bản sao)');
    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    await userEvent.click(
      within(
        screen.getByRole('dialog', { name: 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?' }),
      ).getByRole('button', { name: 'Ở lại' }),
    );

    expect(screen.getByLabelText('Ghi chú')).toHaveValue(
      'Hợp đồng khung mua vật tư năm 2027 (bản sao)',
    );
  });

  it('edits one row at a time', async () => {
    serveFiles();
    await openCard();

    await startEdit();

    expect(screen.getByRole('button', { name: `Sửa thông tin tệp ${CONTACTS}` })).toBeDisabled();
  });

  it('says who took the file off first, and frees "Sửa" of the others (UC-07 E1)', async () => {
    serveFiles();
    await openCard();
    server.use(
      http.put('*/partners/:id/attachments/:attachmentId', () => {
        // The list read again after the refusal has it no more.
        serveFiles(partnerAttachmentFixtures.slice(1));
        return HttpResponse.json(
          {
            message: 'Refused',
            code: EApiErrorCode.RecordRemoved,
            mentions: [
              EAuditObjectType.PartnerAttachment,
              CONTRACT,
              '',
              'Lê Thu',
              '',
              '2027-01-07T02:00:00.000Z',
            ],
          },
          { status: 409 },
        );
      }),
    );

    await userEvent.type(await startEdit(), ' (bản sao)');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => expect(screen.queryByLabelText('Ghi chú')).not.toBeInTheDocument());
    expect(screen.getByText(/^Tệp HopDongKhung-MinhAn\.pdf .*Lê Thu/)).toBeVisible();
    expect(screen.getByRole('button', { name: `Sửa thông tin tệp ${CONTACTS}` })).toBeEnabled();
  });

  it('warns of what a payroll summary may hold', async () => {
    serveFiles(
      partnerAttachmentFixtures.map((file) => ({
        ...file,
        category: ERecordFileCategory.PayrollSummary,
      })),
    );
    await openCard();

    expect(await startEdit(CONTACTS)).toHaveAttribute(
      'placeholder',
      'Chỉ gắn bảng lương tổng hợp, không gắn bảng có lương từng người',
    );
  });

  it.each([
    [
      'the partner was merged meanwhile (E9)',
      { code: EApiErrorCode.PartnerMerged, mentions: ['DT00131', 'DT00125'] },
      'Đối tác DT00131 đang ở trạng thái Đã gộp nên không sửa được thông tin tệp. Hãy làm việc này ở đối tác giữ lại DT00125',
    ],
    [
      'somebody saved the row first',
      {
        code: EApiErrorCode.RecordChanged,
        mentions: [
          EAuditObjectType.PartnerAttachment,
          CONTRACT,
          '',
          'Lê Thu',
          '',
          '2027-01-07T02:00:00.000Z',
        ],
      },
      /^Tệp HopDongKhung-MinhAn\.pdf /,
    ],
  ])('keeps the boxes when %s', async (_case, refusal, sentence) => {
    serveFiles();
    await openCard();
    server.use(
      http.put('*/partners/:id/attachments/:attachmentId', () =>
        HttpResponse.json({ message: 'Refused', ...refusal }, { status: 409 }),
      ),
    );

    await userEvent.type(await startEdit(), ' (bản sao)');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Chưa lưu được thông tin tệp');
    expect(within(alert).getByText(sentence)).toBeVisible();
    expect(screen.getByLabelText('Ghi chú')).toHaveValue(
      'Hợp đồng khung mua vật tư năm 2027 (bản sao)',
    );
  });
});

describe('taking a file off (FIN-21 UC-07 A1)', () => {
  it('asks first, says the file stays in the store, then drops the row', async () => {
    const { removals } = serveFiles();
    await openCard();

    await userEvent.click(screen.getByRole('button', { name: `Gỡ tệp ${CONTRACT}` }));
    const dialog = screen.getByRole('dialog', { name: 'Gỡ tệp khỏi đối tác' });
    expect(dialog).toHaveTextContent(
      `Gỡ tệp ${CONTRACT} khỏi đối tác này? Tệp vẫn được giữ trong kho tệp`,
    );
    expect(removals).toEqual([]);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Gỡ' }));

    expect(await screen.findByText('Đã gỡ tệp khỏi đối tác')).toBeInTheDocument();
    expect(removals).toEqual(['pat-1']);
    expect(readRows()).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Tệp đính kèm (1)' })).toHaveFocus();
  });
});

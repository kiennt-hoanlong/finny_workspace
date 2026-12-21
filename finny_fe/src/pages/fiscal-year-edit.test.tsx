import { EApiErrorCode } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  firstYearDefaultsFixture,
  makeFiscalYear,
  renderFiscalYearApp,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type { IFiscalYearView, IUpdateFiscalYearInput } from '@finny/shared';

const Y2025 = makeFiscalYear({ taxNoticeNo: '12/TB-HL' });

type TRefusal = { code: string; mentions?: string[] } | null;

/** Answers `PATCH /fiscal-years/:id` with the year as `after` leaves it, or with `refusal`. */
const answerUpdate = (
  db: { years: IFiscalYearView[] },
  after: Partial<IFiscalYearView> = {},
  refusal: TRefusal = null,
) => {
  const bodies: IUpdateFiscalYearInput[] = [];
  server.use(
    http.patch('*/api/backend/fiscal-years/:id', async ({ request, params }) => {
      bodies.push((await request.json()) as IUpdateFiscalYearInput);
      if (refusal) return HttpResponse.json(refusal, { status: 409 });
      const saved = { ...db.years.find(({ id }) => id === params.id), ...after };
      Object.assign(db, { years: db.years.map((year) => (year.id === params.id ? saved : year)) });
      return HttpResponse.json(saved);
    }),
  );
  return bodies;
};

const answerUpload = () => {
  const uploads: unknown[] = [];
  server.use(
    http.post('*/api/backend/fiscal-years/attachments/upload', ({ request }) => {
      uploads.push(request.headers.get('content-type'));
      return HttpResponse.json(
        { storedFileId: 'f-new', fileName: 'bctc.pdf', byteSize: 3, duplicateOf: null },
        { status: 201 },
      );
    }),
  );
  return uploads;
};

const openEdit = async (
  year: IFiscalYearView = Y2025,
  options: Partial<Parameters<typeof renderFiscalYearApp>[0]> = {},
) => {
  const app = renderFiscalYearApp({ routes, years: [year], ...options });
  const row = await screen.findByRole('row', { name: new RegExp(`^${year.year} `) });
  await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }));
  const dialog = await screen.findByRole('dialog', { name: `Sửa năm tài chính ${year.year}` });
  await within(dialog).findByLabelText('Năm');
  return { ...app, dialog };
};

const field = (label: string): HTMLInputElement => screen.getByLabelText<HTMLInputElement>(label);

const retype = async (label: string, text: string) => {
  await userEvent.clear(field(label));
  await userEvent.type(field(label), text);
};

const save = async () => userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

describe('Sửa năm tài chính (FIN-02 UC 4.3 luồng sửa)', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  describe('a year no rule locks (luồng sửa 1)', () => {
    it('H05 opens on the year as saved, in the layout of the open form', async () => {
      await openEdit({
        ...Y2025,
        taxNoticeDate: '2025-07-15',
        taxNoticeFile: { id: 'f-1', fileName: 'thong-bao.pdf', sizeBytes: 10 },
      });

      expect(field('Pháp nhân')).toHaveValue('Hoàn Long');
      expect(field('Năm')).toHaveValue('2025');
      expect(field('Năm')).not.toHaveAttribute('readonly');
      expect(screen.getByRole('combobox', { name: 'Kỳ đầu tiên dùng Finny' })).toHaveTextContent(
        'Kỳ 07/2025',
      );
      expect(field('Chế độ kế toán của version gốc')).toHaveValue('Thông tư 99');
      expect(field('Số văn bản thông báo cơ quan thuế')).toHaveValue('12/TB-HL');
      expect(field('Ngày thông báo')).toHaveValue('15/07/2025');
      expect(screen.getByRole('link', { name: 'thong-bao.pdf' })).toHaveAttribute(
        'href',
        '/api/backend/fiscal-years/y-2025/files/tax-notice',
      );
      // The server drops `content-disposition`: the link itself names the file it saves.
      expect(screen.getByRole('link', { name: 'thong-bao.pdf' })).toHaveAttribute(
        'download',
        'thong-bao.pdf',
      );
    });

    it('H07 saves a new first period and notice number, says so and marks the row', async () => {
      const { db } = await openEdit();
      const bodies = answerUpdate(db, { firstPeriodStart: '2025-04-01', lockedPeriodCount: 3 });
      await userEvent.click(screen.getByRole('combobox', { name: 'Kỳ đầu tiên dùng Finny' }));
      await userEvent.click(await screen.findByRole('option', { name: 'Kỳ 04/2025' }));
      await retype('Số văn bản thông báo cơ quan thuế', '15/TB-HL');

      await save();

      expect(await screen.findByText('Đã lưu năm tài chính 2025')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      const row = screen.getByRole('row', { name: /^2025 / });
      expect(row).toHaveAttribute('aria-selected', 'true');
      expect(row).toHaveTextContent('3/12');
      expect(bodies).toEqual([
        {
          expectedUpdatedAt: Y2025.updatedAt,
          firstPeriodStart: '2025-04-01',
          taxNoticeNo: '15/TB-HL',
        },
      ]);
    });

    it('H08 a change of "Năm" fills both dates and puts the first period back to period 1', async () => {
      const year = makeFiscalYear({
        id: 'y-2027',
        year: 2027,
        startDate: '2027-01-01',
        endDate: '2027-12-31',
        firstPeriodStart: '2027-03-01',
      });
      const { db } = await openEdit(year);
      const bodies = answerUpdate(db, { year: 2028 });

      await retype('Năm', '2028');

      expect(field('Ngày bắt đầu')).toHaveValue('01/01/2028');
      expect(field('Ngày kết thúc')).toHaveValue('31/12/2028');
      expect(screen.getByRole('combobox', { name: 'Kỳ đầu tiên dùng Finny' })).toHaveTextContent(
        'Kỳ 01/2028',
      );
      await save();
      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).toEqual({
        expectedUpdatedAt: year.updatedAt,
        year: 2028,
        startDate: '2028-01-01',
        endDate: '2028-12-31',
        firstPeriodStart: '2028-01-01',
      });
    });

    it('H08 a year typed away and back brings the saved first period back, and sends none', async () => {
      const { db } = await openEdit();
      const bodies = answerUpdate(db);
      const period = screen.getByRole('combobox', { name: 'Kỳ đầu tiên dùng Finny' });

      await retype('Năm', '2026');
      expect(period).toHaveTextContent('Kỳ 01/2026');
      await retype('Năm', '2025');

      expect(period).toHaveTextContent('Kỳ 07/2025');
      await save();
      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).toEqual({ expectedUpdatedAt: Y2025.updatedAt });
    });

    it('H08 a date typed away and back brings the saved first period back', async () => {
      await openEdit();
      const period = screen.getByRole('combobox', { name: 'Kỳ đầu tiên dùng Finny' });

      await retype('Ngày kết thúc', '30092025');
      expect(period).toHaveTextContent('Kỳ 01/2025');
      await retype('Ngày kết thúc', '31122025');

      expect(period).toHaveTextContent('Kỳ 07/2025');
    });

    it('H08 the saved year typed back brings the saved dates of an unusual first year back', async () => {
      await openEdit(
        makeFiscalYear({
          id: 'y-2028',
          year: 2028,
          startDate: '2027-11-15',
          endDate: '2028-12-31',
          firstPeriodStart: '2027-11-15',
        }),
      );

      await retype('Năm', '2029');
      expect(field('Ngày bắt đầu')).toHaveValue('01/01/2029');
      await retype('Năm', '2028');

      expect(field('Ngày bắt đầu')).toHaveValue('15/11/2027');
      expect(field('Ngày kết thúc')).toHaveValue('31/12/2028');
    });

    it('H05 "Gỡ" takes the saved copy of the notice off the year', async () => {
      const { db } = await openEdit({
        ...Y2025,
        taxNoticeFile: { id: 'f-1', fileName: 'thong-bao.pdf', sizeBytes: 10 },
      });
      const bodies = answerUpdate(db, { taxNoticeFile: null });

      await userEvent.click(screen.getByRole('button', { name: 'Gỡ' }));
      await save();

      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).toEqual({ expectedUpdatedAt: Y2025.updatedAt, taxNoticeFileId: null });
    });

    it('R14 shows 1a under the end date and keeps the form open', async () => {
      const { db } = await openEdit();
      answerUpdate(
        db,
        {},
        { code: EApiErrorCode.FiscalYearGapWithNext, mentions: ['2025', '2026'] },
      );
      await retype('Ngày kết thúc', '30092025');

      await save();

      const sentence = await screen.findByText(
        'Năm tài chính 2025 không còn nối liền năm tài chính 2026. Hãy sửa ngày kết thúc',
      );
      expect(sentence.parentElement).toContainElement(field('Ngày kết thúc'));
    });

    it('R15 shows 1b under the start date', async () => {
      const { db } = await openEdit();
      answerUpdate(
        db,
        {},
        { code: EApiErrorCode.FiscalYearGapWithPrevious, mentions: ['2025', '2024'] },
      );
      await retype('Ngày bắt đầu', '01042025');

      await save();

      const sentence = await screen.findByText(
        'Năm tài chính 2025 không còn nối liền năm tài chính 2024. Hãy sửa ngày bắt đầu',
      );
      expect(sentence.parentElement).toContainElement(field('Ngày bắt đầu'));
    });

    it('E13 says who changed the year first, and does not save over it', async () => {
      const { db } = await openEdit();
      answerUpdate(
        db,
        {},
        {
          code: EApiErrorCode.FiscalYearChanged,
          mentions: ['2025', 'Trần Thị Hạnh', 'CHIEF_ACCOUNTANT', '2027-01-12T03:05:00.000Z'],
        },
      );
      await retype('Số văn bản thông báo cơ quan thuế', '15/TB-HL');

      await save();

      expect(
        await screen.findByText(
          'Năm tài chính 2025 đã được Trần Thị Hạnh, Kế toán trưởng, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
        ),
      ).toBeInTheDocument();
      expect(screen.getByRole('dialog', { name: 'Sửa năm tài chính 2025' })).toBeInTheDocument();
    });

    it('E13 says who deleted the year first', async () => {
      const { db } = await openEdit();
      answerUpdate(
        db,
        {},
        {
          code: EApiErrorCode.FiscalYearRemoved,
          mentions: ['2025', 'Trần Thị Hạnh', 'CHIEF_ACCOUNTANT', '2027-01-12T03:05:00.000Z'],
        },
      );
      await retype('Số văn bản thông báo cơ quan thuế', '15/TB-HL');

      await save();

      expect(
        await screen.findByText(
          'Năm tài chính 2025 đã được Trần Thị Hạnh, Kế toán trưởng, xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
        ),
      ).toBeInTheDocument();
    });

    it('E09 "Hủy" asks before it drops a change', async () => {
      await openEdit();
      await retype('Số văn bản thông báo cơ quan thuế', '15/TB-HL');

      await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));

      expect(
        await screen.findByRole('dialog', { name: 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?' }),
      ).toBeInTheDocument();
    });
  });

  describe('a year the rules lock (luồng sửa 2)', () => {
    it('H15 shows the year, both dates and the first period read only, and saves the notice', async () => {
      const locked = { ...Y2025, areDatesLocked: true, isFirstPeriodLocked: true };
      const { db } = await openEdit(locked);
      const bodies = answerUpdate(db);

      expect(field('Năm')).toHaveAttribute('readonly');
      expect(field('Ngày bắt đầu')).toHaveAttribute('readonly');
      expect(field('Ngày bắt đầu')).toHaveValue('01/01/2025');
      expect(field('Ngày kết thúc')).toHaveAttribute('readonly');
      expect(field('Kỳ đầu tiên dùng Finny')).toHaveAttribute('readonly');
      expect(field('Kỳ đầu tiên dùng Finny')).toHaveValue('Kỳ 07/2025');
      expect(
        screen.queryByText('Chỉ Kế toán trưởng chọn được kỳ đầu tiên'),
      ).not.toBeInTheDocument();

      await retype('Số văn bản thông báo cơ quan thuế', '15/TB-HL');
      await save();

      expect(await screen.findByText('Đã lưu năm tài chính 2025')).toBeInTheDocument();
      expect(bodies).toEqual([{ expectedUpdatedAt: Y2025.updatedAt, taxNoticeNo: '15/TB-HL' }]);
    });

    it('H15 says under the title why the fields of a locked first year do not change', async () => {
      const { dialog } = await openEdit({
        ...Y2025,
        areDatesLocked: true,
        isFirstPeriodLocked: true,
      });

      expect(dialog).toHaveAccessibleDescription(
        'Năm đã có kỳ từng khóa: năm, ngày bắt đầu, ngày kết thúc và kỳ đầu tiên dùng Finny không sửa được.',
      );
    });

    it('H15 leaves the first period out of the line on a locked later year', async () => {
      const { dialog } = await openEdit(
        makeFiscalYear({ areDatesLocked: true, isFirstYear: false, firstPeriodStart: null }),
      );

      expect(dialog).toHaveAccessibleDescription(
        'Năm đã có kỳ từng khóa: năm, ngày bắt đầu và ngày kết thúc không sửa được.',
      );
    });

    it('H13 has no line under the title when only the chief accountant rule applies', async () => {
      const { dialog } = await openEdit(Y2025, {
        defaults: { ...firstYearDefaultsFixture, canChooseFirstPeriod: false },
      });

      expect(dialog).not.toHaveTextContent('Năm đã có kỳ từng khóa');
      expect(dialog).toHaveAccessibleDescription('');
    });

    it('H13 shows the first period read only, with the note, to whoever is not chief accountant', async () => {
      await openEdit(Y2025, {
        defaults: { ...firstYearDefaultsFixture, canChooseFirstPeriod: false },
      });

      expect(field('Kỳ đầu tiên dùng Finny')).toHaveAttribute('readonly');
      expect(screen.getByText('Chỉ Kế toán trưởng chọn được kỳ đầu tiên')).toBeInTheDocument();
    });

    it('H03 shows no first period on a year that is not the first', async () => {
      await openEdit(makeFiscalYear({ isFirstYear: false, firstPeriodStart: null }));

      expect(screen.queryByLabelText('Kỳ đầu tiên dùng Finny')).not.toBeInTheDocument();
    });
  });

  describe('the issue date of the statements, the first time (luồng sửa 3)', () => {
    it('H09 saves the date with its file, and says so with no reminder', async () => {
      const fsFile = { id: 'f-new', fileName: 'bctc.pdf', sizeBytes: 3 };
      const { db } = await openEdit();
      const bodies = answerUpdate(db, { fsIssuedOn: '2026-03-20', fsFile });
      const uploads = answerUpload();
      await userEvent.type(field('Ngày phát hành báo cáo tài chính năm'), '20032026');
      await userEvent.upload(field('Tệp báo cáo tài chính đã nộp'), new File(['pdf'], 'bctc.pdf'));

      await save();

      expect(await screen.findByText('Đã lưu năm tài chính 2025')).toBeInTheDocument();
      expect(uploads).toHaveLength(1);
      expect(bodies).toEqual([
        { expectedUpdatedAt: Y2025.updatedAt, fsIssuedOn: '2026-03-20', fsFileId: 'f-new' },
      ]);
      expect(screen.queryByText('Thiếu tệp')).not.toBeInTheDocument();
      expect(
        screen.queryByText('Chưa gắn tệp báo cáo tài chính đã nộp. Nên gắn tệp'),
      ).not.toBeInTheDocument();
    });

    it('H09 shows a filled issue date and its file read only', async () => {
      await openEdit({
        ...Y2025,
        fsIssuedOn: '2026-03-20',
        fsFile: { id: 'f-2', fileName: 'bctc.pdf', sizeBytes: 3 },
      });

      expect(field('Ngày phát hành báo cáo tài chính năm')).toHaveAttribute('readonly');
      expect(field('Ngày phát hành báo cáo tài chính năm')).toHaveValue('20/03/2026');
      expect(screen.getByRole('link', { name: 'bctc.pdf' })).toHaveAttribute(
        'href',
        '/api/backend/fiscal-years/y-2025/files/statements',
      );
      expect(screen.getByRole('link', { name: 'bctc.pdf' })).toHaveAttribute(
        'download',
        'bctc.pdf',
      );
      expect(screen.queryByRole('button', { name: 'Gỡ' })).not.toBeInTheDocument();
    });

    it('H10 saves the date without a file, reminds, and marks the year "Thiếu tệp"', async () => {
      const { db } = await openEdit();
      answerUpdate(db, { fsIssuedOn: '2026-03-20' });
      await userEvent.type(field('Ngày phát hành báo cáo tài chính năm'), '20032026');

      await save();

      expect(await screen.findByText('Đã lưu năm tài chính 2025')).toBeInTheDocument();
      expect(
        screen.getByText('Chưa gắn tệp báo cáo tài chính đã nộp. Nên gắn tệp'),
      ).toBeInTheDocument();
      expect(
        await within(screen.getByRole('row', { name: /^2025 / })).findByText('Thiếu tệp'),
      ).toBeInTheDocument();
    });

    it('R16 takes 3a away once the issue date changes, before the next save', async () => {
      const sentence =
        'Ngày phát hành phải sau ngày kết thúc năm tài chính và không ở tương lai. Hãy nhập lại ngày phát hành';
      const { db } = await openEdit();
      answerUpdate(db, {}, { code: EApiErrorCode.FsIssuedOnInvalid });
      await userEvent.type(field('Ngày phát hành báo cáo tài chính năm'), '31122025');
      await save();
      await screen.findByText(sentence);

      await retype('Ngày phát hành báo cáo tài chính năm', '20032026');

      expect(screen.queryByText(sentence)).not.toBeInTheDocument();
      expect(field('Ngày phát hành báo cáo tài chính năm')).not.toHaveAttribute(
        'aria-invalid',
        'true',
      );
    });

    it('H16 attaches the statements to a year that misses them: the date stays read only', async () => {
      const fsFile = { id: 'f-new', fileName: 'bctc.pdf', sizeBytes: 3 };
      const { db } = await openEdit({ ...Y2025, fsIssuedOn: '2026-03-20' });
      const bodies = answerUpdate(db, { fsFile });
      answerUpload();
      expect(field('Ngày phát hành báo cáo tài chính năm')).toHaveAttribute('readonly');

      await userEvent.upload(field('Tệp báo cáo tài chính đã nộp'), new File(['pdf'], 'bctc.pdf'));
      await save();

      expect(await screen.findByText('Đã lưu năm tài chính 2025')).toBeInTheDocument();
      expect(bodies).toEqual([{ expectedUpdatedAt: Y2025.updatedAt, fsFileId: 'f-new' }]);
      expect(screen.queryByText('Thiếu tệp')).not.toBeInTheDocument();
    });

    it('H10 does not remind again when a year already missing its file is saved', async () => {
      const { db } = await openEdit({ ...Y2025, fsIssuedOn: '2026-03-20' });
      answerUpdate(db, { taxNoticeNo: '15/TB-HL' });
      await retype('Số văn bản thông báo cơ quan thuế', '15/TB-HL');

      await save();

      expect(await screen.findByText('Đã lưu năm tài chính 2025')).toBeInTheDocument();
      expect(
        screen.queryByText('Chưa gắn tệp báo cáo tài chính đã nộp. Nên gắn tệp'),
      ).not.toBeInTheDocument();
    });

    it('R16 shows 3a in red under the issue date', async () => {
      const { db } = await openEdit();
      answerUpdate(db, {}, { code: EApiErrorCode.FsIssuedOnInvalid });
      await userEvent.type(field('Ngày phát hành báo cáo tài chính năm'), '31122025');

      await save();

      const sentence = await screen.findByText(
        'Ngày phát hành phải sau ngày kết thúc năm tài chính và không ở tương lai. Hãy nhập lại ngày phát hành',
      );
      expect(sentence.parentElement).toContainElement(
        field('Ngày phát hành báo cáo tài chính năm'),
      );
      expect(field('Ngày phát hành báo cáo tài chính năm')).toHaveAttribute('aria-invalid', 'true');
    });
  });
});

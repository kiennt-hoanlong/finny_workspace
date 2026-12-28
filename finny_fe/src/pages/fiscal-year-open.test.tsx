import { EApiErrorCode, UPLOAD_FILE_MAX_BYTES } from '@finny/shared';
import { act, configure, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { setSessionUserReader } from '@/lib';
import {
  dayInvalidText,
  expectDayRefused,
  findToast,
  firstYearDefaultsFixture,
  makeFiscalYear,
  renderFiscalYearApp,
  retypeDay,
  server,
  stubModalDialogs,
} from '@/test-utils';
import { TOAST_DURATION_MS } from '@mindra-ui';

import { routes } from '../router';

import type { ICreateFiscalYearInput, IFiscalYearView } from '@finny/shared';

const NEXT_YEAR_DEFAULTS = {
  isFirstYear: false,
  year: 2026,
  startDate: '2026-01-01',
  endDate: '2026-12-31',
  canChooseFirstPeriod: true,
};

const UNUSUAL_SENTENCE =
  'Năm tài chính đầu tiên khác 12 tháng hoặc không bắt đầu ngày đầu quý chỉ dùng cho doanh nghiệp mới thành lập. Bạn có chắc không?';

type TRefusal = { code: string; mentions?: string[]; fieldErrors?: object[] } | null;

/** Answers `POST /fiscal-years`: each call with the next of `answers`, `null` being a 201. */
const answerCreate = (db: { years: IFiscalYearView[] }, answers: TRefusal[] = []) => {
  const bodies: ICreateFiscalYearInput[] = [];
  server.use(
    http.post('*/api/backend/fiscal-years', async ({ request }) => {
      const body = (await request.json()) as ICreateFiscalYearInput;
      const refusal = answers[bodies.length] ?? null;
      bodies.push(body);
      if (refusal) return HttpResponse.json(refusal, { status: 409 });
      const created = makeFiscalYear({
        id: `y-${body.year}`,
        year: body.year,
        startDate: body.startDate,
        endDate: body.endDate,
        lockedPeriodCount: 0,
        fsIssuedOn: body.fsIssuedOn ?? null,
      });
      db.years.unshift(created);
      return HttpResponse.json(created, { status: 201 });
    }),
  );
  return bodies;
};

/**
 * Answers `POST /fiscal-years/attachments/upload` (multipart, one file) and keeps the type of each
 * body sent.
 */
const answerUpload = (status = 201, code?: EApiErrorCode) => {
  const uploads: (string | null)[] = [];
  server.use(
    http.post('*/api/backend/fiscal-years/attachments/upload', ({ request }) => {
      uploads.push(request.headers.get('content-type'));
      if (status !== 201) return HttpResponse.json({ code, mentions: [] }, { status });
      return HttpResponse.json(
        {
          storedFileId: `f-${uploads.length}`,
          fileName: 'thong-bao.pdf',
          byteSize: 3,
          duplicateOf: null,
        },
        { status: 201 },
      );
    }),
  );
  return uploads;
};

const openForm = async (options: Partial<Parameters<typeof renderFiscalYearApp>[0]> = {}) => {
  const app = renderFiscalYearApp({ routes, ...options });
  await userEvent.click(await screen.findByRole('button', { name: 'Mở năm tài chính' }));
  const dialog = await screen.findByRole('dialog', { name: 'Mở năm tài chính' });
  await within(dialog).findByLabelText('Năm');
  return { ...app, dialog };
};

const field = (label: string): HTMLInputElement => screen.getByLabelText<HTMLInputElement>(label);

const retype = async (label: string, text: string) => {
  await userEvent.clear(field(label));
  if (text !== '') await userEvent.type(field(label), text);
};

const save = async () => userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

const oversized = (name: string): File => {
  const file = new File(['x'], name, { type: 'application/pdf' });
  Object.defineProperty(file, 'size', { value: UPLOAD_FILE_MAX_BYTES + 1 });
  return file;
};

describe('Mở năm tài chính (FIN-02 UC 4.3 luồng chính)', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  describe('the first year of a company (3a)', () => {
    it('H02 opens on this year, 01/01 to 31/12, period 1, both regimes read only', async () => {
      const { dialog } = await openForm();

      expect(field('Pháp nhân')).toHaveValue('Hoàn Long');
      expect(field('Pháp nhân')).toHaveAttribute('readonly');
      expect(field('Năm')).toHaveValue('2026');
      expect(field('Ngày bắt đầu')).toHaveValue('01/01/2026');
      expect(field('Ngày kết thúc')).toHaveValue('31/12/2026');
      expect(screen.getByRole('combobox', { name: 'Kỳ đầu tiên dùng Finny' })).toHaveTextContent(
        'Kỳ 01/2026',
      );
      expect(field('Chế độ kế toán của version gốc')).toHaveValue('Thông tư 99');
      expect(field('Chế độ kế toán của version gốc')).toHaveAttribute('readonly');
      expect(field('Chế độ kế toán của version MISA')).toHaveValue('Thông tư 99');
      expect(field('Chế độ kế toán của version MISA')).toHaveAttribute('readonly');
      expect(dialog).toHaveTextContent(
        'Năm tài chính đầu tiên của Hoàn Long. Lưu xong hệ thống sinh 12 kỳ tháng Đang mở của năm 2026.',
      );
    });

    it('H02 shows every field of Bảng 4.3, the statements file under the issue date', async () => {
      await openForm();

      expect(field('Số văn bản thông báo cơ quan thuế')).toHaveValue('');
      expect(field('Ngày thông báo')).toHaveValue('');
      expect(field('Bản chụp thông báo')).toHaveAttribute('type', 'file');
      // The browser's own box, with its English words, is not what shows: a button of ours is.
      expect(screen.getByText('Chọn tệp')).toHaveAttribute('for', field('Bản chụp thông báo').id);
      expect(field('Ngày phát hành báo cáo tài chính năm')).toHaveValue('');
      // The statements go with an issue date: no file before the date is in.
      expect(field('Tệp báo cáo tài chính đã nộp')).toHaveAttribute('readonly');
    });

    it('H09 takes the statements file once the issue date is in', async () => {
      await openForm();

      await userEvent.type(field('Ngày phát hành báo cáo tài chính năm'), '20032027');

      expect(field('Tệp báo cáo tài chính đã nộp')).toHaveAttribute('type', 'file');
    });

    it('H09 keeps the picked statements while another issue date is typed over the first', async () => {
      const { db } = await openForm();
      const bodies = answerCreate(db);
      answerUpload();
      await userEvent.type(field('Ngày phát hành báo cáo tài chính năm'), '20032027');
      await userEvent.upload(field('Tệp báo cáo tài chính đã nộp'), new File(['pdf'], 'bctc.pdf'));

      await retype('Ngày phát hành báo cáo tài chính năm', '25032027');
      await userEvent.tab();

      expect(screen.getByText('bctc.pdf')).toBeInTheDocument();
      await save();
      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).toMatchObject({ fsIssuedOn: '2027-03-25', fsFileId: 'f-1' });
    });

    it('H09 drops the picked statements when the issue date is left empty', async () => {
      await openForm();
      await userEvent.type(field('Ngày phát hành báo cáo tài chính năm'), '20032027');
      await userEvent.upload(field('Tệp báo cáo tài chính đã nộp'), new File(['pdf'], 'bctc.pdf'));
      expect(screen.getByText('bctc.pdf')).toBeInTheDocument();

      await userEvent.clear(field('Ngày phát hành báo cáo tài chính năm'));
      await userEvent.tab();

      expect(screen.queryByText('bctc.pdf')).not.toBeInTheDocument();
      expect(field('Tệp báo cáo tài chính đã nộp')).toHaveAttribute('readonly');
    });

    it('H02 a change of "Năm" fills both dates again', async () => {
      await openForm();

      await retype('Năm', '2025');

      expect(field('Ngày bắt đầu')).toHaveValue('01/01/2025');
      expect(field('Ngày kết thúc')).toHaveValue('31/12/2025');
    });

    it('H17 a year before 2026 says its figures were converted, on the base version only', async () => {
      await openForm();

      await retype('Năm', '2025');

      expect(field('Chế độ kế toán của version gốc')).toHaveValue(
        'Thông tư 99 (số liệu nhập bù, quy đổi từ Thông tư 133)',
      );
      expect(field('Chế độ kế toán của version MISA')).toHaveValue('Thông tư 99');
    });

    it('H02 saves the year with the first period chosen, says so and opens its periods', async () => {
      const { db, router } = await openForm();
      const bodies = answerCreate(db);
      await retype('Năm', '2025');
      await userEvent.click(screen.getByRole('combobox', { name: 'Kỳ đầu tiên dùng Finny' }));
      await userEvent.click(await screen.findByRole('option', { name: 'Kỳ 07/2025' }));

      await save();

      expect(
        await screen.findByText('Đã mở năm tài chính 2025 của Hoàn Long, sinh 12 kỳ'),
      ).toBeInTheDocument();
      expect(
        await screen.findByRole('heading', { name: 'Danh sách kỳ của năm tài chính 2025' }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/catalogs/fiscal-years/y-2025');
      expect(bodies).toEqual([
        {
          year: 2025,
          startDate: '2025-01-01',
          endDate: '2025-12-31',
          firstPeriodStart: '2025-07-01',
          taxNoticeNo: null,
          taxNoticeDate: null,
          taxNoticeFileId: null,
          fsIssuedOn: null,
          fsFileId: null,
        },
      ]);
    });

    describe('US-02 the sentence of a year opened (QT-93 c, Bảng 3.2 dòng 3)', () => {
      const OPENED = 'Đã mở năm tài chính 2026 của Hoàn Long, sinh 12 kỳ';

      afterEach(() => {
        vi.useRealTimers();
        configure({ reactStrictMode: false });
      });

      it('H25, E24 is in the corner for five seconds, and not back on Back, forward or a reload', async () => {
        expect(TOAST_DURATION_MS).toBe(5000);
        const { db, router } = await openForm();
        answerCreate(db);
        vi.useFakeTimers({ shouldAdvanceTime: true });

        await save();
        await findToast(OPENED);
        await act(async () => vi.advanceTimersByTimeAsync(TOAST_DURATION_MS));
        expect(screen.queryByText(OPENED)).not.toBeInTheDocument();

        await act(async () => router.navigate(-1));
        await screen.findByRole('heading', { level: 1, name: 'Năm và kỳ' });
        await act(async () => router.navigate(1));
        await screen.findByRole('heading', { name: 'Danh sách kỳ của năm tài chính 2026' });
        expect(screen.queryByText(OPENED)).not.toBeInTheDocument();
        // A reload reads the state of the address again: the sentence is not in it.
        expect(JSON.stringify(router.state.location.state)).not.toContain(OPENED);
      });

      it('E25 is shown once under StrictMode', async () => {
        configure({ reactStrictMode: true });
        const { db } = await openForm();
        answerCreate(db);
        const shown: string[] = [];
        const observer = new MutationObserver((records) => {
          records
            .flatMap(({ addedNodes }) => [...addedNodes])
            .filter((node) => node.textContent?.includes(OPENED))
            .forEach((node) => shown.push(node.nodeName));
        });
        observer.observe(document.body, { childList: true, subtree: true });

        await save();
        await findToast(OPENED);
        await screen.findByRole('heading', { name: 'Danh sách kỳ của năm tài chính 2026' });
        observer.disconnect();

        expect(shown).toHaveLength(1);
      });
    });

    it('US-02 H31, E26 says which periods the first period locks, as soon as it changes', async () => {
      const { dialog } = await openForm();
      const allOpen =
        'Năm tài chính đầu tiên của Hoàn Long. Lưu xong hệ thống sinh 12 kỳ tháng Đang mở của năm 2026.';
      const choose = async (name: string) => {
        await userEvent.click(screen.getByRole('combobox', { name: 'Kỳ đầu tiên dùng Finny' }));
        await userEvent.click(await screen.findByRole('option', { name }));
      };

      await choose('Kỳ 07/2026');
      expect(dialog).toHaveTextContent(
        'Năm tài chính đầu tiên của Hoàn Long. Lưu xong hệ thống sinh 12 kỳ tháng của năm 2026: các kỳ trước kỳ 07/2026 Đã khóa, từ kỳ 07/2026 trở đi Đang mở.',
      );
      expect(dialog).not.toHaveTextContent('12 kỳ tháng Đang mở');

      await choose('Kỳ 01/2026');
      expect(dialog).toHaveTextContent(allOpen);

      await choose('Kỳ 07/2026');
      await retype('Năm', '2025');
      expect(dialog).toHaveTextContent(allOpen.replace('2026', '2025'));
    });

    it('E08 a change of "Năm" puts the first period back to period 1 of the new year', async () => {
      await openForm();
      const period = screen.getByRole('combobox', { name: 'Kỳ đầu tiên dùng Finny' });
      await userEvent.click(period);
      await userEvent.click(await screen.findByRole('option', { name: 'Kỳ 07/2026' }));
      expect(period).toHaveTextContent('Kỳ 07/2026');

      await retype('Năm', '2025');

      expect(period).toHaveTextContent('Kỳ 01/2025');
      await userEvent.click(period);
      const options = (await screen.findAllByRole('option')).map((option) => option.textContent);
      expect(options).toHaveLength(12);
      expect(options[0]).toBe('Kỳ 01/2025');
      expect(options[11]).toBe('Kỳ 12/2025');
    });

    it('E08 a change of the end date puts the first period back to period 1', async () => {
      await openForm();
      const period = screen.getByRole('combobox', { name: 'Kỳ đầu tiên dùng Finny' });
      await userEvent.click(period);
      await userEvent.click(await screen.findByRole('option', { name: 'Kỳ 07/2026' }));

      await retype('Ngày kết thúc', '31032027');

      expect(period).toHaveTextContent('Kỳ 01/2026');
    });

    it('H13 shows the first period read only, with the note, to whoever is not chief accountant', async () => {
      const { db } = await openForm({
        defaults: { ...firstYearDefaultsFixture, canChooseFirstPeriod: false },
      });
      const bodies = answerCreate(db);

      expect(field('Kỳ đầu tiên dùng Finny')).toHaveValue('Kỳ 01/2026');
      expect(field('Kỳ đầu tiên dùng Finny')).toHaveAttribute('readonly');
      expect(screen.getByText('Chỉ Kế toán trưởng chọn được kỳ đầu tiên')).toBeInTheDocument();

      await save();

      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).not.toHaveProperty('firstPeriodStart');
    });
  });

  describe('a later year', () => {
    it('H03 opens on the next year, with no first period, and saves it', async () => {
      const { db } = await openForm({ years: [makeFiscalYear()], defaults: NEXT_YEAR_DEFAULTS });
      const bodies = answerCreate(db);

      expect(field('Năm')).toHaveValue('2026');
      expect(field('Ngày bắt đầu')).toHaveValue('01/01/2026');
      expect(screen.queryByLabelText('Kỳ đầu tiên dùng Finny')).not.toBeInTheDocument();
      expect(screen.getByRole('dialog')).toHaveTextContent(
        'Năm tiếp theo của Hoàn Long. Lưu xong hệ thống sinh 12 kỳ tháng Đang mở.',
      );

      await save();

      expect(
        await screen.findByText('Đã mở năm tài chính 2026 của Hoàn Long, sinh 12 kỳ'),
      ).toBeInTheDocument();
      expect(bodies[0]).not.toHaveProperty('firstPeriodStart');
    });

    it('R01 shows 5a in red under "Năm", and saves nothing', async () => {
      const { db } = await openForm({ years: [makeFiscalYear()], defaults: NEXT_YEAR_DEFAULTS });
      answerCreate(db, [{ code: EApiErrorCode.FiscalYearTaken, mentions: ['Hoàn Long', '2026'] }]);

      await save();

      const sentence = await screen.findByText(
        'Hoàn Long đã có năm tài chính 2026. Hãy chọn năm khác',
      );
      expect(sentence).toHaveAttribute('role', 'alert');
      expect(field('Năm')).toHaveAttribute('aria-invalid', 'true');
      expect(sentence.parentElement).toContainElement(field('Năm'));
      expect(screen.getByRole('dialog', { name: 'Mở năm tài chính' })).toBeInTheDocument();
    });

    it('R01 takes the sentence of the backend away once "Năm" changes', async () => {
      const { db } = await openForm({ years: [makeFiscalYear()], defaults: NEXT_YEAR_DEFAULTS });
      answerCreate(db, [{ code: EApiErrorCode.FiscalYearTaken, mentions: ['Hoàn Long', '2026'] }]);
      await save();
      await screen.findByText('Hoàn Long đã có năm tài chính 2026. Hãy chọn năm khác');

      await retype('Năm', '2027');

      expect(
        screen.queryByText('Hoàn Long đã có năm tài chính 2026. Hãy chọn năm khác'),
      ).not.toBeInTheDocument();
      expect(field('Năm')).not.toHaveAttribute('aria-invalid', 'true');
    });

    it('R04 takes 5f, shown under "Năm", away once the end date changes', async () => {
      const sentence =
        'Năm 2026 không khớp ngày kết thúc 31/12/2027. Hãy sửa năm hoặc ngày kết thúc';
      const { db } = await openForm({ years: [makeFiscalYear()], defaults: NEXT_YEAR_DEFAULTS });
      answerCreate(db, [
        { code: EApiErrorCode.FiscalYearEndMismatch, mentions: ['2026', '2027-12-31'] },
      ]);
      await retype('Ngày kết thúc', '31122027');
      await save();
      expect((await screen.findByText(sentence)).parentElement).toContainElement(field('Năm'));

      await retype('Ngày kết thúc', '31122026');

      expect(screen.queryByText(sentence)).not.toBeInTheDocument();
    });

    it('E43 shows a sentence under each field that is wrong, each until its own field changes', async () => {
      const mismatch =
        'Năm 2026 không khớp ngày kết thúc 31/03/2027. Hãy sửa năm hoặc ngày kết thúc';
      const gap =
        'Năm tài chính phải bắt đầu ngày 01/01/2026, ngay sau ngày kết thúc của năm 2025. Hãy sửa ngày bắt đầu';
      const { db } = await openForm({ years: [makeFiscalYear()], defaults: NEXT_YEAR_DEFAULTS });
      const year = { code: EApiErrorCode.FiscalYearEndMismatch, mentions: ['2026', '2027-03-31'] };
      const startDate = {
        code: EApiErrorCode.FiscalYearStartNotContiguous,
        mentions: ['2026-01-01', '2025'],
      };
      answerCreate(db, [
        {
          ...year,
          fieldErrors: [
            { field: 'year', ...year },
            { field: 'startDate', ...startDate },
          ],
        },
      ]);
      await retype('Ngày bắt đầu', '01042026');
      await retype('Ngày kết thúc', '31032027');
      await save();
      expect((await screen.findByText(mismatch)).parentElement).toContainElement(field('Năm'));
      expect(screen.getByText(gap).parentElement).toContainElement(field('Ngày bắt đầu'));

      await retype('Ngày bắt đầu', '01012026');

      expect(screen.queryByText(gap)).not.toBeInTheDocument();
      expect(screen.getByText(mismatch)).toBeInTheDocument();
    });

    it('H18 a change of "Năm" keeps the start date, the end twelve months after it', async () => {
      await openForm({ years: [makeFiscalYear()], defaults: NEXT_YEAR_DEFAULTS });

      await retype('Năm', '2029');

      expect(field('Ngày bắt đầu')).toHaveValue('01/01/2026');
      expect(field('Ngày kết thúc')).toHaveValue('31/12/2026');
    });

    it('R01 keeps the sentence while a field it is not about changes', async () => {
      const { db } = await openForm({ years: [makeFiscalYear()], defaults: NEXT_YEAR_DEFAULTS });
      answerCreate(db, [{ code: EApiErrorCode.FiscalYearTaken, mentions: ['Hoàn Long', '2026'] }]);
      await save();
      await screen.findByText('Hoàn Long đã có năm tài chính 2026. Hãy chọn năm khác');

      await userEvent.type(field('Số văn bản thông báo cơ quan thuế'), '12/TB-HL');

      expect(
        screen.getByText('Hoàn Long đã có năm tài chính 2026. Hãy chọn năm khác'),
      ).toBeInTheDocument();
    });

    it('R06 shows 5c under the end date, with the date to choose', async () => {
      const { db } = await openForm({ years: [makeFiscalYear()], defaults: NEXT_YEAR_DEFAULTS });
      answerCreate(db, [
        { code: EApiErrorCode.FiscalYearNotTwelveMonths, mentions: ['2026-12-31'] },
      ]);
      await retype('Ngày kết thúc', '30112026');

      await save();

      const sentence = await screen.findByText(
        'Năm tài chính phải dài đúng 12 tháng. Hãy chọn ngày kết thúc 31/12/2026',
      );
      expect(sentence.parentElement).toContainElement(field('Ngày kết thúc'));
    });
  });

  describe('the question about an unusual first year (5d, 5e1)', () => {
    const fillFifteenMonths = async () => {
      await retype('Năm', '2028');
      await retype('Ngày bắt đầu', '01012027');
      await retype('Ngày kết thúc', '31032028');
    };
    const refusals = [{ code: EApiErrorCode.FirstFiscalYearConfirmationRequired }];

    it('H06 asks with the sentence of 5d, "Mở năm" and "Không", then saves on "Mở năm"', async () => {
      const { db } = await openForm();
      const bodies = answerCreate(db, refusals);
      await fillFifteenMonths();

      await save();
      const question = await screen.findByRole('dialog', { name: UNUSUAL_SENTENCE });
      expect(
        within(question)
          .getAllByRole('button')
          .map((button) => button.textContent),
      ).toEqual(['Không', 'Mở năm']);
      await userEvent.click(within(question).getByRole('button', { name: 'Mở năm' }));

      expect(
        await screen.findByText(/^Đã mở năm tài chính 2028 của Hoàn Long/),
      ).toBeInTheDocument();
      expect(bodies).toHaveLength(2);
      expect(bodies[0]).not.toHaveProperty('isUnusualFirstYearConfirmed');
      expect(bodies[1]).toMatchObject({
        year: 2028,
        startDate: '2027-01-01',
        endDate: '2028-03-31',
        isUnusualFirstYearConfirmed: true,
      });
    });

    it('E10 "Không" goes back to the form with what was typed, and saves nothing', async () => {
      const { db } = await openForm();
      const bodies = answerCreate(db, refusals);
      await fillFifteenMonths();
      await save();
      const question = await screen.findByRole('dialog', { name: UNUSUAL_SENTENCE });

      await userEvent.click(within(question).getByRole('button', { name: 'Không' }));

      expect(screen.queryByRole('dialog', { name: UNUSUAL_SENTENCE })).not.toBeInTheDocument();
      expect(field('Năm')).toHaveValue('2028');
      expect(field('Ngày kết thúc')).toHaveValue('31/03/2028');
      expect(bodies).toHaveLength(1);
    });

    it('R07 shows the 15-month sentence of 5d under the end date, with no question', async () => {
      const { db } = await openForm();
      answerCreate(db, [{ code: EApiErrorCode.FirstFiscalYearTooLong }]);

      await save();

      expect(
        await screen.findByText(
          'Năm tài chính đầu tiên phải ngắn hơn 15 tháng. Hãy sửa ngày kết thúc',
        ),
      ).toBeInTheDocument();
      expect(screen.getAllByRole('dialog')).toHaveLength(1);
    });

    it('R07 promises no number of periods beside a sentence about the dates, until they change', async () => {
      const { db, dialog } = await openForm();
      answerCreate(db, [{ code: EApiErrorCode.FirstFiscalYearTooLong }]);
      await retype('Năm', '2027');
      await retype('Ngày bắt đầu', '01012026');
      await retype('Ngày kết thúc', '30062027');
      expect(dialog).toHaveTextContent('sinh 18 kỳ tháng');

      await save();
      await screen.findByText(
        'Năm tài chính đầu tiên phải ngắn hơn 15 tháng. Hãy sửa ngày kết thúc',
      );
      expect(dialog).not.toHaveTextContent('kỳ tháng Đang mở');

      await retype('Ngày kết thúc', '31032027');

      expect(dialog).toHaveTextContent('sinh 15 kỳ tháng Đang mở của năm 2027.');
    });

    it('R11 promises no number of periods while "Năm" is refused by the form', async () => {
      const { dialog } = await openForm();
      await retype('Năm', '');

      await save();

      await screen.findByText('Chưa nhập Năm. Hãy nhập Năm');
      expect(dialog).not.toHaveTextContent('kỳ tháng Đang mở');
    });
  });

  describe('what the form checks itself (issue #10)', () => {
    it('R11 marks an empty "Năm" in red and asks for it', async () => {
      const { db } = await openForm();
      const bodies = answerCreate(db);
      await retype('Năm', '');

      await save();

      expect(await screen.findByText('Chưa nhập Năm. Hãy nhập Năm')).toBeInTheDocument();
      expect(field('Năm')).toHaveAttribute('aria-invalid', 'true');
      expect(bodies).toEqual([]);
    });

    it('R11 asks for an empty "Năm" and an empty end date at once, each under its field', async () => {
      await openForm();
      await retype('Ngày kết thúc', '');
      await retype('Năm', '');

      await save();

      expect(
        (await screen.findByText('Chưa nhập Năm. Hãy nhập Năm')).parentElement,
      ).toContainElement(field('Năm'));
      expect(
        screen.getByText('Chưa nhập Ngày kết thúc. Hãy nhập Ngày kết thúc').parentElement,
      ).toContainElement(field('Ngày kết thúc'));
    });

    it('R11 asks for an empty end date by its name', async () => {
      await openForm();
      await retype('Ngày kết thúc', '');

      await save();

      expect(
        await screen.findByText('Chưa nhập Ngày kết thúc. Hãy nhập Ngày kết thúc'),
      ).toBeInTheDocument();
      expect(field('Ngày kết thúc')).toHaveAttribute('aria-invalid', 'true');
    });

    it('R11 asks for an empty start date by its name', async () => {
      await openForm();
      await retype('Ngày bắt đầu', '');

      await save();

      expect(
        await screen.findByText('Chưa nhập Ngày bắt đầu. Hãy nhập Ngày bắt đầu'),
      ).toBeInTheDocument();
    });

    it('R12 refuses a year of three digits', async () => {
      const { db } = await openForm();
      const bodies = answerCreate(db);
      await retype('Năm', '202');

      await save();

      expect(
        await screen.findByText('Năm phải là số gồm 4 chữ số. Hãy nhập lại'),
      ).toBeInTheDocument();
      expect(bodies).toEqual([]);
    });

    it('R12 takes digits only in "Năm", four at most', async () => {
      await openForm();

      await retype('Năm', '2a0b2-57');

      expect(field('Năm')).toHaveValue('2025');
    });

    it('R13 refuses an end date that is not after the start date', async () => {
      const { db } = await openForm();
      const bodies = answerCreate(db);
      await retype('Ngày kết thúc', '31122025');

      await save();

      expect(
        await screen.findByText('Ngày kết thúc phải sau ngày bắt đầu. Hãy sửa ngày kết thúc'),
      ).toBeInTheDocument();
      expect(bodies).toEqual([]);
    });

    it('E11 keeps 50 characters of a longer paste in the notice number, and says so', async () => {
      await openForm();
      await userEvent.click(field('Số văn bản thông báo cơ quan thuế'));

      await userEvent.paste('1'.repeat(51));

      expect(field('Số văn bản thông báo cơ quan thuế')).toHaveValue('1'.repeat(50));
      expect(
        await screen.findByText(
          'Số văn bản thông báo cơ quan thuế tối đa 50 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại',
        ),
      ).toBeInTheDocument();
    });

    it('R10 refuses a copy of the notice over 20 MB with 5g, and uploads nothing', async () => {
      const { db } = await openForm();
      const bodies = answerCreate(db);
      const uploads = answerUpload();
      await userEvent.upload(field('Bản chụp thông báo'), oversized('thong-bao.pdf'));

      await save();

      expect(
        await screen.findByText(
          'Tệp thong-bao.pdf lớn hơn 20 MB. Hãy giảm dung lượng hoặc chọn tệp khác',
        ),
      ).toBeInTheDocument();
      expect(uploads).toEqual([]);
      expect(bodies).toEqual([]);
    });

    it('R18 refuses a statements file over 20 MB with the sentence of 3e', async () => {
      const { db } = await openForm();
      const bodies = answerCreate(db);
      await userEvent.type(field('Ngày phát hành báo cáo tài chính năm'), '20032027');
      await userEvent.upload(field('Tệp báo cáo tài chính đã nộp'), oversized('bctc.pdf'));

      await save();

      expect(
        await screen.findByText(
          'Tệp bctc.pdf lớn hơn 20 MB. Hãy giảm dung lượng hoặc chọn tệp khác',
        ),
      ).toBeInTheDocument();
      expect(bodies).toEqual([]);
    });
  });

  describe('the notice of the tax office and its file (Bảng 4.3 rows 7 to 9)', () => {
    it('H05 uploads the copy first, then saves the year with it', async () => {
      const { db } = await openForm();
      const bodies = answerCreate(db);
      const uploads = answerUpload();
      await userEvent.type(field('Số văn bản thông báo cơ quan thuế'), '12/TB-HL');
      await userEvent.type(field('Ngày thông báo'), '15072025');
      await userEvent.upload(
        field('Bản chụp thông báo'),
        new File(['pdf'], 'thong-bao.pdf', { type: 'application/pdf' }),
      );
      expect(screen.getByText('thong-bao.pdf')).toBeInTheDocument();

      await save();

      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(uploads).toEqual([expect.stringMatching(/^multipart\/form-data/)]);
      expect(bodies[0]).toMatchObject({
        taxNoticeNo: '12/TB-HL',
        taxNoticeDate: '2025-07-15',
        taxNoticeFileId: 'f-1',
      });
    });

    it('saves nothing once another user logged in on the tab (FIN-01 QT-08 d)', async () => {
      const { db } = await openForm();
      const bodies = answerCreate(db);
      let userId = 'u-1';
      const stop = setSessionUserReader(() => userId);
      server.use(
        http.post('*/api/backend/fiscal-years/attachments/upload', () => {
          userId = 'u-2';
          return HttpResponse.json(
            { storedFileId: 'f-1', fileName: 'thong-bao.pdf', byteSize: 3, duplicateOf: null },
            { status: 201 },
          );
        }),
      );
      await userEvent.upload(field('Bản chụp thông báo'), new File(['pdf'], 'thong-bao.pdf'));

      await save();

      await waitFor(() => expect(userId).toBe('u-2'));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Lưu' })).toBeEnabled());
      expect(bodies).toEqual([]);
      stop();
    });

    it('H05 "Gỡ" takes a picked file off the form', async () => {
      await openForm();
      await userEvent.upload(field('Bản chụp thông báo'), new File(['pdf'], 'thong-bao.pdf'));

      await userEvent.click(screen.getByRole('button', { name: 'Gỡ' }));

      expect(screen.queryByText('thong-bao.pdf')).not.toBeInTheDocument();
      expect(field('Bản chụp thông báo')).toHaveAttribute('type', 'file');
    });

    it('H06 does not upload a file again when the question is answered', async () => {
      const { db } = await openForm();
      const bodies = answerCreate(db, [
        { code: EApiErrorCode.FirstFiscalYearConfirmationRequired },
      ]);
      const uploads = answerUpload();
      await userEvent.upload(field('Bản chụp thông báo'), new File(['pdf'], 'thong-bao.pdf'));
      await save();

      await userEvent.click(await screen.findByRole('button', { name: 'Mở năm' }));

      await waitFor(() => expect(bodies).toHaveLength(2));
      expect(uploads).toHaveLength(1);
      expect(bodies[1]).toMatchObject({ taxNoticeFileId: 'f-1' });
    });

    it('R32 says "Tải tệp không thành công" when the file store fails, and saves no year', async () => {
      const { db } = await openForm();
      const bodies = answerCreate(db);
      answerUpload(503, EApiErrorCode.UploadFileNotStored);
      await userEvent.upload(field('Bản chụp thông báo'), new File(['pdf'], 'thong-bao.pdf'));

      await save();

      expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent(
        'Tải tệp không thành công. Hãy thử lại',
      );
      expect(bodies).toEqual([]);
    });

    it('R40 a copy whose upload is lost is asked for again, and saves no year', async () => {
      const lost = 'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại';
      const { db, dialog } = await openForm();
      const bodies = answerCreate(db);
      const uploads: string[] = [];
      server.use(
        http.post('*/api/backend/fiscal-years/attachments/upload', () => {
          uploads.push('upload');
          return HttpResponse.error();
        }),
      );
      await userEvent.upload(field('Bản chụp thông báo'), new File(['pdf'], 'thong-bao.pdf'));

      await save();

      expect(await within(dialog).findByText(lost)).toBeInTheDocument();
      expect(within(dialog).getAllByRole('alert')).toHaveLength(1);
      const openBox = vi.spyOn(HTMLInputElement.prototype, 'click').mockReturnValue();
      await userEvent.click(within(dialog).getByRole('button', { name: 'Tải lại' }));

      expect(openBox.mock.contexts).toEqual([field('Bản chụp thông báo')]);
      openBox.mockRestore();
      expect(field('Bản chụp thông báo')).toHaveFocus();
      expect(within(dialog).queryByText('thong-bao.pdf')).not.toBeInTheDocument();
      expect(within(dialog).queryByText(lost)).not.toBeInTheDocument();
      expect(uploads).toHaveLength(1);
      expect(bodies).toEqual([]);
    });

    it('5g names the file the store refused as too large (413)', async () => {
      const { db } = await openForm();
      const bodies = answerCreate(db);
      answerUpload(413, EApiErrorCode.UploadFileTooLarge);
      await userEvent.upload(field('Bản chụp thông báo'), new File(['pdf'], 'thong-bao.pdf'));

      await save();

      expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent(
        'Tệp thong-bao.pdf lớn hơn 20 MB. Hãy giảm dung lượng hoặc chọn tệp khác',
      );
      expect(bodies).toEqual([]);
    });

    it.each(['Bản chụp thông báo', 'Tệp báo cáo tài chính đã nộp'])(
      'R25 (MSG-CHUNG-28) "%s" does not take a file of another type, nor sends it',
      async (label) => {
        const { db } = await openForm();
        const bodies = answerCreate(db);
        const uploads = answerUpload();
        await userEvent.type(field('Ngày phát hành báo cáo tài chính năm'), '20032027');
        await userEvent.upload(field(label), new File(['x'], 'bang-ke.docx'));

        await save();

        expect(
          await screen.findByText(
            'Tệp bang-ke.docx không đúng loại. Hãy chọn tệp PDF, JPG, JPEG hoặc PNG',
          ),
        ).toBeInTheDocument();
        expect([uploads, bodies]).toEqual([[], []]);
      },
    );

    it('R26, R48, R54 (MSG-CHUNG-27) says under its field that a file cannot be opened, until another is picked', async () => {
      const { db } = await openForm();
      const bodies = answerCreate(db);
      answerUpload(400, EApiErrorCode.UploadFileInvalid);
      await userEvent.upload(field('Bản chụp thông báo'), new File(['pdf'], 'thong-bao.pdf'));

      await save();

      const sentence = 'Tệp không hợp lệ hoặc có mã độc. Hãy chọn tệp khác';
      expect(await screen.findByText(sentence)).toBeInTheDocument();
      expect(screen.getAllByText(sentence)).toHaveLength(1);
      expect(bodies).toEqual([]);

      await userEvent.click(screen.getByRole('button', { name: 'Gỡ' }));
      await userEvent.upload(field('Bản chụp thông báo'), new File(['pdf'], 'ban-khac.pdf'));

      expect(screen.queryByText(sentence)).not.toBeInTheDocument();
    });

    it('H10 saves an issue date without its file, with the reminder of 3e', async () => {
      const { db } = await openForm();
      answerCreate(db);
      await userEvent.type(field('Ngày phát hành báo cáo tài chính năm'), '20032027');

      await save();

      expect(
        await screen.findByText('Chưa gắn tệp báo cáo tài chính đã nộp. Nên gắn tệp'),
      ).toBeInTheDocument();
      // US-02 R43: the reminder stays on the page, what was done is in the corner.
      expect(
        within(screen.getByRole('main')).getByText(
          'Chưa gắn tệp báo cáo tài chính đã nộp. Nên gắn tệp',
        ),
      ).toBeInTheDocument();
      await findToast('Đã mở năm tài chính 2026 của Hoàn Long, sinh 12 kỳ');
    });
  });

  describe('leaving and pressing twice', () => {
    it('E09 "Hủy" closes an untouched form at once', async () => {
      await openForm();

      await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('E09 "Hủy" asks before it drops what was typed; "Ở lại" keeps the form', async () => {
      await openForm();
      await retype('Năm', '2025');

      await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
      const question = await screen.findByRole('dialog', {
        name: 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?',
      });
      await userEvent.click(within(question).getByRole('button', { name: 'Ở lại' }));

      expect(field('Năm')).toHaveValue('2025');
      expect(screen.getAllByRole('dialog')).toHaveLength(1);
    });

    it('E09 "Vẫn rời đi" closes the form and saves nothing', async () => {
      const { db } = await openForm();
      const bodies = answerCreate(db);
      await retype('Năm', '2025');
      await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));

      await userEvent.click(await screen.findByRole('button', { name: 'Vẫn rời đi' }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(bodies).toEqual([]);
    });

    it('E12 dims "Lưu" from the press to the answer, so a second press sends nothing', async () => {
      const { db } = await openForm();
      let release = (): void => undefined;
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      let requests = 0;
      server.use(
        http.post('*/api/backend/fiscal-years', async () => {
          requests += 1;
          await held;
          const created = makeFiscalYear({ id: 'y-2026', year: 2026 });
          db.years.unshift(created);
          return HttpResponse.json(created, { status: 201 });
        }),
      );

      await save();
      await waitFor(() => expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled());
      await save();
      release();

      expect(await screen.findByText(/^Đã mở năm tài chính 2026/)).toBeInTheDocument();
      expect(requests).toBe(1);
    });
  });

  describe('a date that does not exist (US-02, MSG-CHUNG-16)', () => {
    it('R50 a required box left empty and a wrong date are both told on one "Lưu"', async () => {
      const { db } = await openForm();
      const bodies = answerCreate(db);
      await retypeDay(field('Ngày bắt đầu'), '');
      await retypeDay(field('Ngày thông báo'), '31/06/2027');
      await save();

      await expectDayRefused(field('Ngày thông báo'), 'Ngày thông báo', '31/06/2027');
      expect(screen.getByText(/^Chưa nhập Ngày bắt đầu/)).toBeInTheDocument();
      expect(screen.getAllByRole('alert')).toHaveLength(2);
      expect(bodies).toEqual([]);
    });

    it('four wrong dates have a sentence each, and the two of the year are not compared', async () => {
      await openForm();
      const labels = [
        'Ngày bắt đầu',
        'Ngày kết thúc',
        'Ngày thông báo',
        'Ngày phát hành báo cáo tài chính năm',
      ];
      await labels.reduce(
        (previous, label) => previous.then(() => retypeDay(field(label), '31/06/2027')),
        Promise.resolve(),
      );
      await save();

      expect(await screen.findByText(dayInvalidText('Ngày bắt đầu'))).toBeInTheDocument();
      expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toEqual(
        labels.map(dayInvalidText),
      );
    });

    it('takes the statements once the issue date is a real day, not while it is typed', async () => {
      await openForm();
      const issuedOn = field('Ngày phát hành báo cáo tài chính năm');
      const statements = () => field('Tệp báo cáo tài chính đã nộp');
      expect(statements()).toHaveAttribute('readonly');
      await userEvent.type(issuedOn, '25/0');
      expect(statements()).toHaveAttribute('readonly');
      await userEvent.type(issuedOn, '3/2027');
      expect(statements()).toHaveAttribute('type', 'file');
    });

    it('E34 counts no period and picks no first period from a text that is no day', async () => {
      await openForm({ defaults: { ...firstYearDefaultsFixture, canChooseFirstPeriod: false } });
      expect(field('Kỳ đầu tiên dùng Finny')).toHaveValue('Kỳ 01/2026');
      await retypeDay(field('Ngày bắt đầu'), '01/13/2025');

      expect(screen.queryByText(/12 tháng/)).not.toBeInTheDocument();
      expect(field('Kỳ đầu tiên dùng Finny')).toHaveValue('');
      expect(field('Chế độ kế toán của version gốc')).toHaveValue('Thông tư 99');
    });
  });
});

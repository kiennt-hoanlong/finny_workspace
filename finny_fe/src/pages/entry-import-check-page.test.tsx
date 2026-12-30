import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EEntryImportFaultCode,
  EEntryImportMergeRefusal,
  EEntrySide,
  EPermissionAction,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { ENTRY_IMPORT_CHECK_ROUTE } from '@/features/journal';
import {
  composeEntryImportReview,
  entryImportDraftDetailFixture,
  entryImportReviewFixture,
  expectRefusedPage,
  madeEntryImportFixture,
  mindraFixture,
  renderWithProviders,
  server,
  sessionUserFixture,
  signInWith,
} from '@/test-utils';

import { routes } from '../router';
import { EntryImportCheckPage } from './entry-import-check-page';

import type {
  ICreateEntryImportInput,
  IEntryImportChoices,
  IEntryImportReview,
  IMadeEntryImport,
  IUserRef,
} from '@finny/shared';

const cells = (...actions: EPermissionAction[]) =>
  actions.map((action) => composePermissionCode(EAuditModule.Fin13, action));

const REVIEW_URL = '*/entry-imports/checks/:id/review';
const IMPORTS_URL = '*/entry-imports';
const CONNECTION_LOST = 'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại';
const DONE_BY_ANOTHER = 'Việc này vừa được người khác làm. Hãy tải lại trang';
const REFUSAL = 'Bạn không có quyền xem sổ kế toán tại Mindra. Hãy liên hệ quản trị viên';
const DUPLICATE =
  'Dòng 5 của tệp: số chứng từ PC00004 của Phiếu chi năm 2025 đã có ở bút toán Nháp của Mindra. Hãy chọn gộp vào bút toán Nháp đó hoặc tạo bút toán riêng';

const renderPage = () =>
  renderWithProviders(
    <Routes>
      <Route element={<EntryImportCheckPage />} path={ENTRY_IMPORT_CHECK_ROUTE} />
      <Route element={null} path="*" />
    </Routes>,
    { locale: 'vi', route: '/ledger/entry-imports/checks/eic-1' },
  );

/** The page as someone who may take files in sees it, once the file is checked. */
const renderCheck = async (
  actions: EPermissionAction[] = [EPermissionAction.View, EPermissionAction.Create],
) => {
  signInWith(cells(...actions), mindraFixture);
  const view = renderPage();
  await screen.findByRole('heading', { level: 1, name: 'so-nhat-ky-chung-07-2025.xlsx' });
  return view;
};

const answerReview = (over: Partial<IEntryImportReview>): void => {
  server.use(
    http.post(REVIEW_URL, () =>
      HttpResponse.json({ entryImportId: null, review: { ...entryImportReviewFixture, ...over } }),
    ),
  );
};

const answerMade = (over: Partial<IMadeEntryImport>): void => {
  server.use(
    http.post(IMPORTS_URL, () =>
      HttpResponse.json({ ...madeEntryImportFixture, ...over }, { status: 201 }),
    ),
  );
};

const makeButton = () => screen.getByRole('button', { name: 'Lập bút toán Nháp' });
const mergeRadio = () => screen.getByRole('radio', { name: /^Gộp vào bút toán Nháp đó/ });
const separateRadio = () => screen.getByRole('radio', { name: 'Tạo bút toán riêng' });

describe('EntryImportCheckPage', () => {
  it('says what the file would make before anything is made (UC 4.17 bước 3)', async () => {
    await renderCheck();

    expect(screen.getByRole('navigation', { name: 'Đường dẫn' })).toHaveTextContent(
      'Kế toánKiểm tệp nhập',
    );
    expect(
      screen.getByText(
        'Kỳ 07/2025 · 4 chứng từ, 6 dòng · Không có dòng nào cần chọn tài khoản Finny',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Hủy' })).toHaveAttribute(
      'href',
      '/ledger/entry-imports',
    );
    expect(makeButton()).toBeEnabled();

    const reminders = screen.getByRole('region', { name: 'Chỉ nhắc' });
    expect(reminders).toHaveTextContent('2 câu nhắc');
    expect(
      within(reminders)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      'Dòng 2 của tệp: tài khoản Finny 6428 chưa ứng với tài khoản MISA cũ 6427. Hãy kiểm lại nếu ghi nhầm',
      'Dòng 3 của tệp: ô Nguồn tiền Nợ ghi VCB01 đã bị bỏ, vì tài khoản 6427 không dùng ô này',
    ]);

    const marks = screen.getByRole('region', { name: 'Dòng thiếu thông tin' });
    expect(within(marks).getByRole('listitem')).toHaveTextContent(
      'Dòng 3 của tệp: tài khoản 6427 bắt buộc phòng ban mà ô Phòng ban để trống. Hãy điền mã phòng ban trước khi ghi sổ',
    );

    const skipped = screen.getByRole('region', { name: 'Chứng từ bị bỏ qua' });
    expect(skipped).toHaveTextContent('1 chứng từ');
    const [header, ...rows] = within(within(skipped).getByRole('table')).getAllByRole('row');
    expect(header).toHaveTextContent('Số chứng từDòng của tệpLý do');
    // The totals are for the page of the import, to hold its entries against the file.
    expect(rows.map((row) => row.textContent)).toEqual([
      'PC000034Chứng từ PC00003 (dòng 4 của tệp) bị bỏ qua: số tiền không hợp lệ. Số tiền phải lớn hơn 0 và là số đồng nguyên',
    ]);
  });

  it('has no card for what there is nothing to say of', async () => {
    answerReview({ duplicates: [], reminders: [], unusedValues: [], marks: [], skipped: [] });
    await renderCheck();

    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(makeButton()).toBeEnabled();
  });

  it('counts the old accounts still without a Finny one', async () => {
    const ask = {
      code: EEntryImportFaultCode.MisaAccountUnmapped,
      accountCode: '6422',
      accountName: null,
      suggestedCode: null,
      account: null,
      rows: [
        {
          rowNo: 2,
          side: EEntrySide.Debit,
          documentNumber: 'PC00001',
          amount: 5_000_000,
          account: null,
        },
      ],
      isAnswered: false,
    };
    const chosen = { id: 'a-6427', code: '6427', name: 'Chi phí dịch vụ mua ngoài' };
    server.use(http.get('*/accounts', () => HttpResponse.json([])));
    answerReview({
      asks: [
        ask,
        { ...ask, accountCode: '6423' },
        { ...ask, accountCode: '6424', account: chosen, isAnswered: true },
      ],
    });
    await renderCheck();

    expect(
      screen.getByText(/ · 2 tài khoản trong tệp chưa có tài khoản Finny$/),
    ).toBeInTheDocument();
  });

  describe('a number a draft has already (UC 4.17 2k)', () => {
    it('makes an entry of its own unless told to merge, and has the file checked with the choice', async () => {
      const asked: IEntryImportChoices[] = [];
      server.use(
        http.post<never, IEntryImportChoices>(REVIEW_URL, async ({ request }) => {
          const choices = await request.json();
          asked.push(choices);
          return HttpResponse.json(composeEntryImportReview(choices));
        }),
      );
      await renderCheck();

      const notice = screen.getByRole('status');
      expect(notice).toHaveTextContent('Số chứng từ PC00004 trùng bút toán Nháp');
      expect(notice).toHaveTextContent(DUPLICATE);
      const choice = screen.getByRole('group', { name: 'Chứng từ PC00004 (dòng 5 của tệp)' });
      expect(within(choice).getAllByRole('radio')).toHaveLength(2);
      expect(separateRadio()).toBeChecked();
      // The draft is of another posting date than the file.
      expect(choice).toHaveTextContent('Các cặp của chứng từ sẽ theo ngày của bút toán Nháp');

      await userEvent.click(mergeRadio());

      expect(mergeRadio()).toBeChecked();
      await waitFor(() => expect(makeButton()).toBeEnabled());
      expect(mergeRadio()).toBeChecked();
      expect(asked.map(({ merges }) => merges)).toEqual([
        [],
        [{ rowNo: 5, journalEntryId: 'je-draft-pc4' }],
      ]);

      await userEvent.click(separateRadio());

      await waitFor(() => expect(makeButton()).toBeEnabled());
      expect(separateRadio()).toBeChecked();
    });

    it('holds "Lập bút toán Nháp" until the page says what the choice makes', async () => {
      server.use(
        http.post<never, IEntryImportChoices>(REVIEW_URL, async ({ request }) => {
          const choices = await request.json();
          if (choices.merges.length > 0) await delay('infinite');
          return HttpResponse.json(composeEntryImportReview(choices));
        }),
      );
      await renderCheck();

      await userEvent.click(mergeRadio());

      await waitFor(() => expect(makeButton()).toBeDisabled());
      expect(mergeRadio()).toBeChecked();
    });

    it('drops the choice of a draft that takes no more rows (d5)', async () => {
      server.use(
        http.post<never, IEntryImportChoices>(REVIEW_URL, async ({ request }) => {
          const { merges } = await request.json();
          // Posted between the check and the choice.
          return HttpResponse.json(
            merges.length === 0
              ? composeEntryImportReview()
              : { entryImportId: null, review: { ...entryImportReviewFixture, duplicates: [] } },
          );
        }),
      );
      const sent: ICreateEntryImportInput[] = [];
      server.use(
        http.post<never, ICreateEntryImportInput>(IMPORTS_URL, async ({ request }) => {
          sent.push(await request.json());
          return HttpResponse.json(madeEntryImportFixture, { status: 201 });
        }),
      );
      await renderCheck();

      await userEvent.click(mergeRadio());
      await waitFor(() => expect(screen.queryByRole('radio')).not.toBeInTheDocument());
      await userEvent.click(makeButton());

      await waitFor(() => expect(sent).toHaveLength(1));
      expect(sent[0]?.choices.merges).toEqual([]);
    });

    it('tells several drafts of one number apart by their day and total', async () => {
      const [duplicate] = entryImportReviewFixture.duplicates;
      if (!duplicate) throw new Error('the check of 07/2025 has a number of a draft');
      const [draft] = duplicate.drafts;
      if (!draft) throw new Error('that number is one of a draft');
      answerReview({
        duplicates: [
          {
            ...duplicate,
            drafts: [draft, { ...draft, id: 'je-draft-2', totalAmount: null }],
          },
        ],
      });
      await renderCheck();

      const choice = screen.getByRole('group', { name: 'Chứng từ PC00004 (dòng 5 của tệp)' });
      expect(
        within(choice)
          .getAllByRole('radio')
          .map((radio) => radio.closest('label')?.textContent),
      ).toEqual([
        'Gộp vào bút toán Nháp đó: ngày chứng từ 04/07/2025, tổng tiền 12.000.000Các cặp của chứng từ sẽ theo ngày của bút toán Nháp',
        // One about pay, to who may not see any.
        'Gộp vào bút toán Nháp đó: ngày chứng từ 04/07/2025Các cặp của chứng từ sẽ theo ngày của bút toán Nháp',
        'Tạo bút toán riêng',
      ]);
    });

    it('shows hundreds of them 50 a page, and keeps what was chosen on another page', async () => {
      const [duplicate] = entryImportReviewFixture.duplicates;
      if (!duplicate) throw new Error('the check of 07/2025 has a number of a draft');
      // The file was taken in twice.
      const duplicates = Array.from({ length: 120 }, (_, index) => ({
        ...duplicate,
        rowNo: index + 2,
        documentNumber: `PC${index + 2}`,
        drafts: duplicate.drafts.map((draft) => ({ ...draft, id: `je-${index + 2}` })),
      }));
      server.use(
        http.post<never, IEntryImportChoices>(REVIEW_URL, async ({ request }) => {
          const { merges } = await request.json();
          const findDraft = (rowNo: number): string | null =>
            merges.find((merge) => merge.rowNo === rowNo)?.journalEntryId ?? null;
          return HttpResponse.json({
            entryImportId: null,
            review: {
              ...entryImportReviewFixture,
              duplicates: duplicates.map((each) => ({
                ...each,
                mergedInto: findDraft(each.rowNo),
              })),
            },
          });
        }),
      );
      await renderCheck();
      const card = screen.getByRole('region', { name: 'Số chứng từ trùng bút toán Nháp' });
      const listNames = () =>
        within(card)
          .getAllByRole('group')
          .map((group) => group.querySelector('legend')?.textContent);
      expect(card).toHaveTextContent('120 chứng từ');
      expect(listNames()).toHaveLength(50);

      const [merge] = within(card).getAllByLabelText(/^Gộp vào bút toán Nháp đó/);
      if (!merge) throw new Error('the first number can be merged');
      await userEvent.click(merge);
      await userEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
      expect(listNames()[0]).toBe('Chứng từ PC52 (dòng 52 của tệp)');
      await userEvent.click(screen.getByRole('button', { name: 'Trang trước' }));

      expect(within(card).getAllByLabelText(/^Gộp vào bút toán Nháp đó/)[0]).toBeChecked();
    });

    it('puts several numbers in one card, and only tells of a draft that takes no rows', async () => {
      const [duplicate] = entryImportReviewFixture.duplicates;
      if (!duplicate) throw new Error('the check of 07/2025 has a number of a draft');
      answerReview({
        reminders: [],
        unusedValues: [],
        duplicates: [
          duplicate,
          { ...duplicate, rowNo: 6, documentNumber: 'PC00005' },
          {
            ...duplicate,
            rowNo: 7,
            documentNumber: 'PC00006',
            drafts: duplicate.drafts.map((draft) => ({
              ...draft,
              refusal: EEntryImportMergeRefusal.EditNotAllowed,
            })),
          },
        ],
      });
      await renderCheck();

      const card = screen.getByRole('region', { name: 'Số chứng từ trùng bút toán Nháp' });
      expect(card).toHaveTextContent('2 chứng từ');
      expect(within(card).getAllByRole('group')).toHaveLength(2);
      expect(
        within(screen.getByRole('region', { name: 'Chỉ nhắc' })).getByRole('listitem'),
      ).toHaveTextContent(
        'Dòng 7 của tệp: số chứng từ PC00006 của Phiếu chi năm 2025 đã có ở bút toán Nháp của Mindra, bạn không có quyền Sửa nên không gộp được. Hệ thống tạo bút toán riêng',
      );
    });
  });

  describe('"Lập bút toán Nháp" (UC 4.17 bước 4)', () => {
    it('makes the drafts with what was chosen, says so and opens the import', async () => {
      const sent: ICreateEntryImportInput[] = [];
      server.use(
        http.post<never, ICreateEntryImportInput>(IMPORTS_URL, async ({ request }) => {
          sent.push(await request.json());
          return HttpResponse.json(
            { ...madeEntryImportFixture, entryCount: 2, mergedCount: 1 },
            { status: 201 },
          );
        }),
      );
      const { router } = await renderCheck();
      await userEvent.click(mergeRadio());
      await waitFor(() => expect(makeButton()).toBeEnabled());

      await userEvent.click(makeButton());

      await waitFor(() =>
        expect(router.state.location.pathname).toBe('/ledger/entry-imports/ei-2025-07'),
      );
      expect(sent).toEqual([
        {
          checkId: 'eic-1',
          duplicatesKey: 'key-of-pc4',
          choices: {
            misaAccounts: [],
            accounts: [],
            rows: [],
            merges: [{ rowNo: 5, journalEntryId: 'je-draft-pc4' }],
            isLookupSaved: true,
          },
        },
      ]);
      expect(
        screen.getByText(
          'Đã nhập tệp so-nhat-ky-chung-07-2025.xlsx của Mindra, 2 bút toán nháp, gộp 1 chứng từ vào bút toán Nháp đã có',
        ),
      ).toBeInTheDocument();
      expect(screen.getByText('Hãy so tổng với tệp rồi ghi sổ lần nhập')).toBeInTheDocument();
    });

    it.each([
      {
        made: { entryCount: 3, mergedCount: 0 },
        sentence: 'Đã nhập tệp so-nhat-ky-chung-07-2025.xlsx của Mindra, 3 bút toán nháp',
      },
      {
        made: { entryCount: 0, mergedCount: 2 },
        sentence:
          'Đã nhập tệp so-nhat-ky-chung-07-2025.xlsx của Mindra, gộp 2 chứng từ vào bút toán Nháp đã có',
      },
    ])('says "$sentence"', async ({ made, sentence }) => {
      answerMade(made);
      await renderCheck();

      await userEvent.click(makeButton());

      expect(await screen.findByText(sentence)).toBeInTheDocument();
    });

    it('leaves it to the import to say that every document was left out (UC 4.17 3a)', async () => {
      answerMade({ entryCount: 0, mergedCount: 0, skippedCount: 4 });
      const { router } = await renderCheck();

      await userEvent.click(makeButton());

      await waitFor(() =>
        expect(router.state.location.pathname).toBe('/ledger/entry-imports/ei-2025-07'),
      );
      expect(screen.queryByText(/^Đã nhập tệp/)).not.toBeInTheDocument();
    });

    it('waits while the drafts are made, and sends the file once', async () => {
      let sent = 0;
      server.use(
        http.post(IMPORTS_URL, async () => {
          sent += 1;
          await delay('infinite');
          return HttpResponse.json(madeEntryImportFixture, { status: 201 });
        }),
      );
      await renderCheck();

      await userEvent.click(makeButton());

      const waiting = await screen.findByRole('button', { name: 'Đang lập…' });
      expect(waiting).toBeDisabled();
      // What is on screen is what is being made: nothing is chosen any more.
      screen.getAllByRole('radio').forEach((radio) => expect(radio).toBeDisabled());
      await userEvent.click(waiting);
      expect(sent).toBe(1);
    });

    it('says that someone else has done it (UC 4.17 3c), and opens it on "Tải lại"', async () => {
      let reads = 0;
      const { router } = await renderCheck();
      server.use(
        http.post(IMPORTS_URL, () =>
          HttpResponse.json({ code: EApiErrorCode.EntryImportStale }, { status: 409 }),
        ),
        // The import they made of the file: the refusal is read before it opens.
        http.post(REVIEW_URL, () => {
          reads += 1;
          return HttpResponse.json({ entryImportId: 'ei-2025-07', review: null });
        }),
      );

      await userEvent.click(makeButton());

      expect(await screen.findByText(DONE_BY_ANOTHER)).toBeInTheDocument();
      await waitFor(() => expect(reads).toBe(1));
      expect(router.state.location.pathname).toBe('/ledger/entry-imports/checks/eic-1');
      expect(makeButton()).toHaveFocus();

      await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));

      await waitFor(() =>
        expect(router.state.location.pathname).toBe('/ledger/entry-imports/ei-2025-07'),
      );
    });

    it('goes on without a draft that takes no more rows since, and keeps what else was chosen', async () => {
      const sent: ICreateEntryImportInput[] = [];
      let isPosted = false;
      server.use(
        http.post<never, IEntryImportChoices>(REVIEW_URL, async ({ request }) => {
          const choices = await request.json();
          return HttpResponse.json(
            isPosted
              ? { entryImportId: null, review: { ...entryImportReviewFixture, duplicates: [] } }
              : composeEntryImportReview(choices),
          );
        }),
        http.post<never, ICreateEntryImportInput>(IMPORTS_URL, async ({ request }) => {
          sent.push(await request.json());
          if (isPosted) return HttpResponse.json(madeEntryImportFixture, { status: 201 });
          // Somebody posted the draft while the page was open.
          isPosted = true;
          return HttpResponse.json({ code: EApiErrorCode.EntryImportStale }, { status: 409 });
        }),
      );
      const { router } = await renderCheck();
      await userEvent.click(mergeRadio());
      await waitFor(() => expect(makeButton()).toBeEnabled());

      await userEvent.click(makeButton());
      expect(await screen.findByText(DONE_BY_ANOTHER)).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByRole('radio')).not.toBeInTheDocument());
      await userEvent.click(makeButton());

      await waitFor(() =>
        expect(router.state.location.pathname).toBe('/ledger/entry-imports/ei-2025-07'),
      );
      expect(sent.map(({ choices }) => choices.merges)).toEqual([
        [{ rowNo: 5, journalEntryId: 'je-draft-pc4' }],
        [],
      ]);
    });

    it('makes nothing until it has told of a number taken meanwhile (2k)', async () => {
      const [duplicate] = entryImportReviewFixture.duplicates;
      if (!duplicate) throw new Error('the check of 07/2025 has a number of a draft');
      const posted = { ...duplicate, drafts: [], postedEntryNumbers: ['BT-2025-00012'] };
      let isTaken = false;
      const sent: ICreateEntryImportInput[] = [];
      server.use(
        http.post(REVIEW_URL, () =>
          HttpResponse.json({
            entryImportId: null,
            review: {
              ...entryImportReviewFixture,
              duplicates: isTaken ? [posted] : [],
              duplicatesKey: isTaken ? 'one' : 'none',
            },
          }),
        ),
        http.post<never, ICreateEntryImportInput>(IMPORTS_URL, async ({ request }) => {
          sent.push(await request.json());
          if (isTaken) return HttpResponse.json(madeEntryImportFixture, { status: 201 });
          isTaken = true;
          return HttpResponse.json({ code: EApiErrorCode.EntryImportStale }, { status: 409 });
        }),
      );
      const { router } = await renderCheck();

      await userEvent.click(makeButton());

      expect(await screen.findByText(DONE_BY_ANOTHER)).toBeInTheDocument();
      expect(
        await screen.findByText(/số chứng từ PC00004 .* bút toán BT-2025-00012 đã ghi sổ/),
      ).toBeInTheDocument();

      await userEvent.click(makeButton());

      await waitFor(() =>
        expect(router.state.location.pathname).toBe('/ledger/entry-imports/ei-2025-07'),
      );
      expect(sent.map(({ duplicatesKey }) => duplicatesKey)).toEqual(['none', 'one']);
    });

    describe('when the answer never came', () => {
      /** The import made of the file, by this user unless told otherwise. */
      const serveMade = (createdBy: IUserRef = sessionUserFixture): void => {
        const { id, name } = createdBy;
        server.use(
          http.post(REVIEW_URL, () =>
            HttpResponse.json({ entryImportId: 'ei-2025-07', review: null }),
          ),
          http.get('*/entry-imports/ei-2025-07', () =>
            HttpResponse.json({ ...entryImportDraftDetailFixture, createdBy: { id, name } }),
          ),
        );
      };
      const MADE = /^Đã nhập tệp so-nhat-ky-chung-07-2025.xlsx của Mindra, \d+ bút toán nháp/;

      /** Pressed once, and counts what is sent. */
      const loseAnswer = async () => {
        const sent = { count: 0 };
        const view = await renderCheck();
        server.use(
          http.post(IMPORTS_URL, () => {
            sent.count += 1;
            return HttpResponse.error();
          }),
        );
        return { ...view, sent };
      };

      it('says that the drafts were made all the same, and opens them', async () => {
        const { router, sent } = await loseAnswer();
        serveMade();

        await userEvent.click(makeButton());

        expect(await screen.findByText(MADE)).toBeInTheDocument();
        await waitFor(() =>
          expect(router.state.location.pathname).toBe('/ledger/entry-imports/ei-2025-07'),
        );
        expect(sent.count).toBe(1);
      });

      it('says it on "Tải lại" when they were still being made, and sends nothing again', async () => {
        const { router, sent } = await loseAnswer();
        await userEvent.click(makeButton());
        expect(await screen.findByText(CONNECTION_LOST)).toBeInTheDocument();
        serveMade();

        await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));

        expect(await screen.findByText(MADE)).toBeInTheDocument();
        await waitFor(() =>
          expect(router.state.location.pathname).toBe('/ledger/entry-imports/ei-2025-07'),
        );
        expect(sent.count).toBe(1);
      });

      it('opens the import of somebody else without saying that it was made', async () => {
        const { router } = await loseAnswer();
        await userEvent.click(makeButton());
        expect(await screen.findByText(CONNECTION_LOST)).toBeInTheDocument();
        serveMade({ id: 'u-2', name: 'Lê Minh Châu' });

        await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));

        await waitFor(() =>
          expect(router.state.location.pathname).toBe('/ledger/entry-imports/ei-2025-07'),
        );
        expect(screen.queryByText(MADE)).not.toBeInTheDocument();
      });

      it('lets it be pressed again once the check says that nothing was made', async () => {
        await loseAnswer();
        await userEvent.click(makeButton());
        expect(await screen.findByText(CONNECTION_LOST)).toBeInTheDocument();

        await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));

        await waitFor(() => expect(screen.queryByText(CONNECTION_LOST)).not.toBeInTheDocument());
        expect(makeButton()).toBeEnabled();
      });
    });

    it.each([
      [
        'that every document was left out (3a)',
        201,
        { ...madeEntryImportFixture, entryCount: 0, skippedCount: 4 },
        'Tất cả 4 chứng từ của tệp đã bị bỏ qua, chưa có bút toán Nháp nào',
      ],
      ['that it was refused (3c)', 409, { code: EApiErrorCode.EntryImportStale }, DONE_BY_ANOTHER],
    ])('tells whoever left the page %s', async (_case, status, body, sentence) => {
      let release = (): void => undefined;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      const { router } = await renderCheck();
      server.use(
        http.post(IMPORTS_URL, async () => {
          await gate;
          return HttpResponse.json(body, { status });
        }),
      );
      await userEvent.click(makeButton());
      await act(async () => router.navigate('/ledger/entry-imports'));

      release();

      expect(await screen.findByText(sentence)).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/ledger/entry-imports');
    });

    it('is not for who may only post: they read the check, and may have the rows left out', async () => {
      await renderCheck([EPermissionAction.View, EPermissionAction.Post]);

      expect(screen.queryByRole('button', { name: 'Lập bút toán Nháp' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Tải tệp lỗi' })).toBeEnabled();
      expect(mergeRadio()).toBeDisabled();
    });
  });

  it('opens the import of a check whose drafts are made already (UC 4.17 3b)', async () => {
    server.use(
      http.post(REVIEW_URL, () => HttpResponse.json({ entryImportId: 'ei-2025-07', review: null })),
    );
    signInWith(cells(EPermissionAction.View, EPermissionAction.Create), mindraFixture);
    const { router } = renderPage();

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/ledger/entry-imports/ei-2025-07'),
    );
  });

  it.each([EApiErrorCode.EntryImportCheckNotFound, EApiErrorCode.BadRequest])(
    'asks for the file again once the check is over (%s)',
    async (code) => {
      const status = code === EApiErrorCode.BadRequest ? 400 : 404;
      server.use(http.post(REVIEW_URL, () => HttpResponse.json({ code }, { status })));
      signInWith(cells(EPermissionAction.View, EPermissionAction.Create), mindraFixture);
      renderPage();

      expect(
        await screen.findByRole('heading', {
          level: 1,
          name: 'Kết quả kiểm tệp không còn. Hãy nhập lại tệp',
        }),
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Về danh sách lần nhập' })).toHaveAttribute(
        'href',
        '/ledger/entry-imports',
      );
    },
  );

  it('offers to check the file again when the check could not be read', async () => {
    server.use(
      http.post(REVIEW_URL, () => HttpResponse.json({ code: 'INTERNAL' }, { status: 500 }), {
        once: true,
      }),
    );
    signInWith(cells(EPermissionAction.View, EPermissionAction.Create), mindraFixture);
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Thử lại' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'so-nhat-ky-chung-07-2025.xlsx' }),
    ).toBeInTheDocument();
  });

  it('is not for who may only view the books: they neither make nor post what it makes', async () => {
    signInWith(cells(EPermissionAction.View), mindraFixture);

    await expectRefusedPage({
      routes,
      route: '/ledger/entry-imports/checks/eic-1',
      sentence: 'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
    });
  });

  it('says why in the place of the check once the backend refuses it', async () => {
    // The cell was taken away after the session was read, or the file has pay the user may not see.
    server.use(
      http.post(REVIEW_URL, () =>
        HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
      ),
    );
    signInWith(cells(EPermissionAction.View, EPermissionAction.Create), mindraFixture);
    renderPage();

    expect(await screen.findByText(REFUSAL)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lập bút toán Nháp' })).not.toBeInTheDocument();
  });
});

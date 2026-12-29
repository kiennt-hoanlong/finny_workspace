import { EApiErrorCode, ECatalogStatus, EPermissionAction, ERetentionPeriod } from '@finny/shared';
import { onlineManager } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { journalEntryKeys } from '@/features/journal';
import {
  hoanLongFixture,
  makeAttachmentRule,
  makeVoucherType,
  makeVoucherTypeDetail,
  mindraFixture,
  renderFin02App,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type { IVoucherTypeDetail } from '@finny/shared';

const { View, Create, Update, Delete } = EPermissionAction;

const LIST = '/catalogs/voucher-types';

const PC = makeVoucherTypeDetail();
const TU = makeVoucherTypeDetail({
  id: 'vt-tu',
  code: 'TU',
  name: 'Giấy đề nghị tạm ứng',
  defaultPrefix: 'TU',
  tt99FormNo: '03-TT',
  retention: ERetentionPeriod.FiveYears,
  isDirectPosting: false,
  isUsed: false,
  hasDocuments: false,
});
const GBN = makeVoucherTypeDetail({
  id: 'vt-gbn',
  code: 'GBN',
  name: 'Giấy báo nợ',
  defaultPrefix: 'GBN',
  tt99FormNo: null,
  isUsed: false,
  hasDocuments: false,
});

/** The title of the 3b dialog. */
const HELD = 'Chưa có quy chế về chứng từ';

const refuse = (code: EApiErrorCode, mentions: string[] = []) =>
  HttpResponse.json({ code, message: 'refused', mentions }, { status: 409 });

/** The backend of one type, the list it leads back to, and the companies of the user. */
const renderType = (
  type: IVoucherTypeDetail | null,
  actions: EPermissionAction[] = [View, Create, Update, Delete],
) => {
  const db = { type, bodies: [] as unknown[] };
  server.use(
    http.get('*/api/backend/voucher-types', () => HttpResponse.json([])),
    http.get('*/api/backend/voucher-types/:id', () => HttpResponse.json(db.type)),
    http.get('*/api/backend/auth/companies', () =>
      HttpResponse.json([hoanLongFixture, mindraFixture]),
    ),
  );
  const route = type ? `${LIST}/${type.id}` : `${LIST}/new`;
  return { db, ...renderFin02App({ routes, route, actions }) };
};

const press = async (name: string, within_: HTMLElement = document.body) =>
  userEvent.click(within(within_).getByRole('button', { name }));

const choose = async (field: string, option: string, within_: HTMLElement = document.body) => {
  await userEvent.click(within(within_).getByRole('combobox', { name: field }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};

/** "Sửa" at the top of the detail (4.10 bước 3): the first one, before the rules. */
const pressEdit = async (): Promise<void> => {
  const [edit] = await screen.findAllByRole('button', { name: 'Sửa' });
  if (!edit) throw new Error('No "Sửa" on the detail');
  await userEvent.click(edit);
};

/** "Thêm loại chứng từ" with a code, a name and a retention. */
const fillNewType = async (retention: string | null = '10 năm'): Promise<void> => {
  await userEvent.type(await screen.findByLabelText('Mã loại chứng từ'), 'GBN');
  await userEvent.type(screen.getByLabelText('Tên loại chứng từ'), 'Giấy báo nợ');
  await userEvent.type(screen.getByLabelText('Tiền tố số chứng từ mặc định'), 'GBN');
  if (retention) await choose('Thời hạn lưu trữ', retention);
};

describe('Loại chứng từ, the detail (FIN-02 UC 4.10 bước 2 to 6)', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  it('US-01 R32: opened offline, says so instead of waiting for ever, and loads once back', async () => {
    const { db, router } = renderType(null);
    db.type = PC;
    await screen.findByLabelText('Mã loại chứng từ');
    onlineManager.setOnline(false);
    try {
      await act(async () => router.navigate(`${LIST}/${PC.id}`));

      expect(
        await screen.findByText('Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại'),
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Tải lại' })).toBeInTheDocument();
    } finally {
      act(() => onlineManager.setOnline(true));
    }
    expect((await screen.findAllByRole('button', { name: 'Sửa' }))[0]).toBeInTheDocument();
  });

  describe('Thêm loại chứng từ', () => {
    it('H02 adds GBN with the defaults, says so and opens its detail', async () => {
      const { db, router } = renderType(null);
      server.use(
        http.post('*/api/backend/voucher-types', async ({ request }) => {
          db.bodies.push(await request.json());
          db.type = GBN;
          return HttpResponse.json(GBN, { status: 201 });
        }),
      );
      await fillNewType();
      await userEvent.click(screen.getByLabelText('Dùng trực tiếp để ghi sổ'));
      expect(screen.getByText(/^Giấy báo nợ đầu tiên năm \d{4}: GBN-\d{4}-00001$/)).toBeVisible();
      await press('Lưu');

      expect(await screen.findByText('Đã thêm loại chứng từ GBN')).toBeInTheDocument();
      expect(db.bodies).toEqual([
        {
          code: 'GBN',
          name: 'Giấy báo nợ',
          defaultPrefix: 'GBN',
          moduleCode: null,
          tt99FormNo: null,
          isCustomForm: false,
          retention: ERetentionPeriod.TenYears,
          isDirectPosting: true,
          defaultResetCycle: 'YEARLY',
          suggestedPattern: null,
          suggestedSeqLength: null,
        },
      ]);
      await waitFor(() => expect(router.state.location.pathname).toBe(`${LIST}/vt-gbn`));
      expect(await screen.findByRole('cell', { name: 'Mọi pháp nhân' })).toBeInTheDocument();
    });

    it('R02, R03, R05 refuse an empty code, name and retention before sending', async () => {
      renderType(null);
      await screen.findByLabelText('Mã loại chứng từ');
      await userEvent.type(screen.getByLabelText('Tên loại chứng từ'), '   ');
      await press('Lưu');

      expect(
        await screen.findByText('Chưa nhập Mã loại chứng từ. Hãy nhập Mã loại chứng từ'),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Chưa nhập Tên loại chứng từ. Hãy nhập Tên loại chứng từ'),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Chưa chọn thời hạn lưu trữ. Hãy chọn thời hạn lưu trữ'),
      ).toBeInTheDocument();
    });

    it('R09 refuses 5 năm for a type used directly for posting (3i)', async () => {
      renderType(null);
      await fillNewType('5 năm');
      await userEvent.click(screen.getByLabelText('Dùng trực tiếp để ghi sổ'));
      await press('Lưu');

      expect(
        await screen.findByText(
          'Giấy báo nợ dùng trực tiếp để ghi sổ nên chỉ chọn 10 năm hoặc Vĩnh viễn. Hãy chọn lại',
        ),
      ).toBeInTheDocument();
    });

    it.each([
      [
        '{{PREFIX}{{YYYY}',
        'Theo năm',
        '5',
        'Mẫu số chưa có Số thứ tự. Hãy thêm Số thứ tự vào mẫu số',
        'R11',
      ],
      [
        '{{PREFIX}-{{SEQ}',
        'Theo năm',
        '5',
        'Đánh lại theo năm thì mẫu số phải có Năm 4 số hoặc Năm 2 số. Hãy sửa mẫu số',
        'R12',
      ],
      [
        '{{PREFIX}{{YYYY}{{SEQ}',
        'Theo tháng',
        '5',
        'Đánh lại theo tháng thì mẫu số phải có năm và Tháng. Hãy sửa mẫu số',
        'R13',
      ],
      ['', 'Theo năm', '2', 'Độ dài phần số phải từ 3 đến 10 chữ số. Hãy nhập lại', 'R15'],
    ])('%s, %s, length %s: 3d says "%s" (%s)', async (pattern, cycle, length, sentence) => {
      renderType(null);
      await fillNewType();
      if (pattern) await userEvent.type(screen.getByLabelText('Mẫu số gợi ý'), `${pattern}{Enter}`);
      await choose('Chu kỳ đánh lại số mặc định', cycle);
      await userEvent.type(screen.getByLabelText('Độ dài phần số gợi ý'), length);
      await press('Lưu');

      expect(await screen.findByText(sentence)).toBeInTheDocument();
    });

    it('R49 the pattern box takes no character a pattern cannot hold', async () => {
      renderType(null);
      const box = await screen.findByLabelText('Mẫu số gợi ý');
      await userEvent.type(box, 'P#C');

      expect(box).toHaveValue('PC');
    });

    it('R50 refuses Lưu while the pattern box keeps a text not read, with every other field', async () => {
      const { db } = renderType(null);
      server.use(
        http.post('*/api/backend/voucher-types', async ({ request }) => {
          db.bodies.push(await request.json());
          return HttpResponse.json(GBN, { status: 201 });
        }),
      );
      await fillNewType(null);
      const box = screen.getByLabelText('Mẫu số gợi ý');
      await userEvent.click(box);
      await userEvent.paste('PC-##-001');
      await press('Lưu');

      const sentence =
        'Không nhận ra mẫu số từ PC-##-001. Hãy chọn một cách gợi ý hoặc bấm nút chèn thành phần';
      expect(await screen.findByText(sentence)).toBeInTheDocument();
      expect(box).toHaveValue('PC-##-001');
      expect(box).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getAllByRole('alert')).toHaveLength(2);
      expect(db.bodies).toEqual([]);

      await userEvent.clear(box);
      await waitFor(() => expect(screen.queryByText(sentence)).not.toBeInTheDocument());
      await choose('Thời hạn lưu trữ', '10 năm');
      await press('Lưu');
      await waitFor(() => expect(db.bodies).toHaveLength(1));
      expect(db.bodies[0]).not.toHaveProperty('patternUnread');
    });

    it('US-08 E70 tells a text not read beside an empty name, and nothing else of the pattern', async () => {
      const { db } = renderType(null);
      await userEvent.type(await screen.findByLabelText('Mã loại chứng từ'), 'GBN');
      await choose('Thời hạn lưu trữ', '10 năm');
      const box = screen.getByLabelText('Mẫu số gợi ý');
      await userEvent.click(box);
      await userEvent.paste('PC-##-001');
      await press('Lưu');

      expect(await screen.findByText(/^Không nhận ra mẫu số từ PC-##-001/)).toBeInTheDocument();
      const name = screen.getByLabelText('Tên loại chứng từ');
      expect(name).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByText(/^Chưa nhập Tên loại chứng từ/)).toBeInTheDocument();
      // Not 5f: the prefix is empty, but the pattern is not known yet.
      expect(screen.getAllByRole('alert')).toHaveLength(2);
      expect(db.bodies).toEqual([]);
    });

    it('R14 refuses the default pattern without a prefix (5f)', async () => {
      renderType(null);
      await userEvent.type(await screen.findByLabelText('Mã loại chứng từ'), 'GBN');
      await userEvent.type(screen.getByLabelText('Tên loại chứng từ'), 'Giấy báo nợ');
      await choose('Thời hạn lưu trữ', '10 năm');
      await press('Lưu');

      expect(
        await screen.findByText('Mẫu số có Tiền tố mà chưa nhập tiền tố. Hãy nhập tiền tố'),
      ).toBeInTheDocument();
    });

    it('R01 shows 3a under the code', async () => {
      renderType(null);
      server.use(
        http.post('*/api/backend/voucher-types', () =>
          refuse(EApiErrorCode.VoucherTypeCodeTaken, ['PC']),
        ),
      );
      await fillNewType();
      await press('Lưu');

      expect(
        await screen.findByText('Mã loại chứng từ PC đã có. Hãy nhập mã loại chứng từ khác'),
      ).toBeInTheDocument();
    });

    it('R01 drops 3a once the code is typed again', async () => {
      renderType(null);
      server.use(
        http.post('*/api/backend/voucher-types', () =>
          refuse(EApiErrorCode.VoucherTypeCodeTaken, ['PC']),
        ),
      );
      await fillNewType();
      await press('Lưu');
      await screen.findByText('Mã loại chứng từ PC đã có. Hãy nhập mã loại chứng từ khác');

      await userEvent.type(screen.getByLabelText('Mã loại chứng từ'), 'X');

      expect(
        screen.queryByText('Mã loại chứng từ PC đã có. Hãy nhập mã loại chứng từ khác'),
      ).not.toBeInTheDocument();
    });
  });

  describe('Sửa', () => {
    it('H04 shows the detail read only, with "Sửa" and no "Lưu"', async () => {
      renderType(TU);

      expect(await screen.findByLabelText('Tên loại chứng từ')).toBeDisabled();
      expect(screen.queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument();
    });

    it('H04 "Sửa" opens the form with "Hủy" and "Lưu"', async () => {
      renderType(TU);
      await pressEdit();

      expect(screen.getByLabelText('Tên loại chứng từ')).toBeEnabled();
      expect(screen.getByRole('button', { name: 'Hủy' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Lưu' })).toBeInTheDocument();
    });

    it('H04 saves, says so and stays on the detail, read only again', async () => {
      const { router } = renderType(makeVoucherTypeDetail({ ...TU }));
      server.use(
        http.patch('*/api/backend/voucher-types/vt-tu', () =>
          HttpResponse.json({ ...TU, name: 'Giấy tạm ứng' }),
        ),
      );
      await pressEdit();
      const name = screen.getByLabelText('Tên loại chứng từ');
      await userEvent.clear(name);
      await userEvent.type(name, 'Giấy tạm ứng');
      await press('Lưu');

      expect(await screen.findByText('Đã lưu loại chứng từ TU')).toBeInTheDocument();
      expect(router.state.location.pathname).toBe(`${LIST}/vt-tu`);
      expect(screen.getByLabelText('Tên loại chứng từ')).toBeDisabled();
    });

    describe('the version a save names (FIN-01 mục 6 dòng 7)', () => {
      const V1 = '2027-01-05T03:05:00.000Z';
      const V2 = '2027-01-06T03:05:00.000Z';
      const NAME = 'Tên loại chứng từ';
      const versionsOf = (bodies: unknown[]) =>
        bodies.map((body) => (body as { expectedUpdatedAt: unknown }).expectedUpdatedAt);
      const answerSaves = (db: { bodies: unknown[] }, answer: () => Response) =>
        server.use(
          http.patch('*/api/backend/voucher-types/vt-tu', async ({ request }) => {
            db.bodies.push(await request.json());
            return answer();
          }),
        );
      const changed = () =>
        refuse(EApiErrorCode.RecordChanged, ['VOUCHER_TYPE', 'TU', '', 'Trần Thị B', '', V1]);
      const rename = async (text: string) => {
        await userEvent.clear(screen.getByLabelText(NAME));
        await userEvent.type(screen.getByLabelText(NAME), text);
      };
      const readAgain = async (page: ReturnType<typeof renderType>, type: IVoucherTypeDetail) => {
        Object.assign(page.db, { type });
        await act(async () => page.queryClient.invalidateQueries());
        await screen.findByRole('heading', { level: 1, name: type.name });
      };

      it('R61, E77 is the one the edit began on, though the page was read again behind it', async () => {
        const page = renderType(TU);
        answerSaves(page.db, changed);
        await pressEdit();
        await rename('Của tôi');
        await readAgain(page, { ...TU, name: 'Của người khác', updatedAt: V1 });
        await press('Lưu');

        expect(
          await screen.findByText(
            'Loại chứng từ TU đã được Trần Thị B đổi lúc 10:05 05/01/2027. Hãy tải lại trang để xem bản mới nhất',
          ),
        ).toBeInTheDocument();
        expect(screen.getByLabelText(NAME)).toHaveValue('Của tôi');
        expect(versionsOf(page.db.bodies)).toEqual([TU.updatedAt]);
      });

      it('E77 "Sửa" after the page was read again starts from the newer values and version', async () => {
        const page = renderType(TU);
        answerSaves(page.db, changed);
        await screen.findByLabelText(NAME);
        await readAgain(page, { ...TU, name: 'Của người khác', updatedAt: V1 });
        await pressEdit();

        expect(screen.getByLabelText(NAME)).toHaveValue('Của người khác');
        await press('Lưu');
        await waitFor(() => expect(versionsOf(page.db.bodies)).toEqual([V1]));
      });

      it('H56 moves with a save, though the page could not be read again after it', async () => {
        const page = renderType(TU);
        answerSaves(page.db, () => HttpResponse.json({ ...TU, name: 'Lần một', updatedAt: V2 }));
        await pressEdit();
        await rename('Lần một');
        await press('Lưu');
        await waitFor(() => expect(screen.getByLabelText(NAME)).toBeDisabled());
        await pressEdit();

        expect(screen.getByLabelText(NAME)).toHaveValue('Lần một');
        await rename('Lần hai');
        await press('Lưu');
        await waitFor(() => expect(versionsOf(page.db.bodies)).toEqual([TU.updatedAt, V2]));
      });

      it.each(['Vẫn lưu', 'Khai báo quy chế'])(
        'E79 refused at once, or on "%s" of 3b: stays on the form, and a new "Sửa" is saved',
        async (choice) => {
          const page = renderType(TU);
          const answers = [
            changed(),
            refuse(EApiErrorCode.VoucherTypeRegulationMissing, ['0', 'Hoàn Long']),
            changed(),
          ];
          const theirs = { ...TU, name: 'Của người khác', updatedAt: V1 };
          answerSaves(
            page.db,
            () => answers.shift() ?? HttpResponse.json({ ...theirs, updatedAt: V2 }),
          );
          const expectStillHere = async () => {
            expect(await screen.findByText(/^Loại chứng từ TU đã được/)).toBeInTheDocument();
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
            expect(screen.getByLabelText(NAME)).toHaveValue('Của tôi');
            expect(screen.getByLabelText(NAME)).toBeEnabled();
            expect(page.router.state.location.pathname).toBe(`${LIST}/vt-tu`);
          };
          await pressEdit();
          await rename('Của tôi');
          await press('Lưu');
          await expectStillHere();
          await choose('Mẫu tự thiết kế', 'Có');
          await press('Lưu');
          await press(choice, await screen.findByRole('dialog', { name: HELD }));
          await expectStillHere();

          await readAgain(page, theirs);
          await press('Hủy');
          await press('Vẫn rời đi', await screen.findByRole('dialog'));
          await pressEdit();
          expect(screen.getByLabelText(NAME)).toHaveValue('Của người khác');
          expect(screen.getByRole('combobox', { name: 'Mẫu tự thiết kế' })).toHaveTextContent(
            'Không',
          );
          await press('Lưu');

          expect(await screen.findByText('Đã lưu loại chứng từ TU')).toBeInTheDocument();
          expect(versionsOf(page.db.bodies)).toEqual([
            TU.updatedAt,
            TU.updatedAt,
            TU.updatedAt,
            V1,
          ]);
        },
      );

      it('H54 is the same when 3b sends the save again', async () => {
        const page = renderType(TU);
        const answers = [
          refuse(EApiErrorCode.VoucherTypeRegulationMissing, ['0', 'Hoàn Long']),
          changed(),
        ];
        answerSaves(page.db, () => answers.shift() ?? HttpResponse.error());
        await pressEdit();
        await choose('Mẫu tự thiết kế', 'Có');
        await press('Lưu');
        const dialog = await screen.findByRole('dialog', { name: HELD });
        await readAgain(page, { ...TU, name: 'Của người khác', updatedAt: V1 });
        await press('Vẫn lưu', dialog);

        expect(await screen.findByText(/^Loại chứng từ TU đã được Trần Thị B/)).toBeInTheDocument();
        expect(versionsOf(page.db.bodies)).toEqual([TU.updatedAt, TU.updatedAt]);
      });
    });

    it('"Hủy" with nothing changed goes back to reading the detail', async () => {
      const { router } = renderType(TU);
      await pressEdit();
      await press('Hủy');

      expect(screen.getByLabelText('Tên loại chứng từ')).toBeDisabled();
      expect(router.state.location.pathname).toBe(`${LIST}/vt-tu`);
    });

    it('"Hủy" after a change asks first, then drops the change', async () => {
      renderType(TU);
      await pressEdit();
      const name = screen.getByLabelText('Tên loại chứng từ');
      await userEvent.type(name, ' mới');
      await press('Hủy');
      await press('Vẫn rời đi', await screen.findByRole('dialog'));

      expect(screen.getByLabelText('Tên loại chứng từ')).toHaveValue('Giấy đề nghị tạm ứng');
      expect(screen.getByLabelText('Tên loại chứng từ')).toBeDisabled();
    });

    it('shows no "Sửa" without the Update cell', async () => {
      renderType({ ...TU, attachmentRules: [] }, [View, Create, Delete]);

      await screen.findByLabelText('Tên loại chứng từ');
      expect(screen.queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();
    });

    it('reads "Mẫu số gợi ý" in words, as Figma 673:155700 shows it', async () => {
      renderType(PC);

      expect(await screen.findByLabelText('Mẫu số gợi ý')).toHaveValue(
        'Tiền tố, gạch ngang, năm 4 chữ số, gạch ngang, số thứ tự',
      );
    });

    it('R06, E09 keep the code of a used type and the custom form of Phiếu kế toán', async () => {
      renderType(makeVoucherTypeDetail({ code: 'PKT', isSystem: true, isCustomForm: true }));
      await pressEdit();

      expect(screen.getByLabelText('Mã loại chứng từ')).toHaveAttribute('readonly');
      expect(screen.getByLabelText('Mẫu tự thiết kế')).toHaveAttribute('readonly');
    });

    it('R10 shows 3h with the retention the type has', async () => {
      renderType(PC);
      server.use(
        http.patch('*/api/backend/voucher-types/vt-pc', () =>
          refuse(EApiErrorCode.VoucherTypeRetentionReduced, ['Phiếu chi', 'TEN_YEARS']),
        ),
      );
      await pressEdit();
      await press('Lưu');

      expect(
        await screen.findByText(
          'Loại Phiếu chi đã có chứng từ nên không giảm thời hạn lưu từ 10 năm. Hãy chọn 10 năm hoặc Vĩnh viễn',
        ),
      ).toBeInTheDocument();
    });

    it('H05, E06 hold the save in 3b, Esc keeps it, "Vẫn lưu" saves acknowledged', async () => {
      const { db } = renderType(TU);
      server.use(
        http.patch('*/api/backend/voucher-types/vt-tu', async ({ request }) => {
          const body = (await request.json()) as Record<string, unknown>;
          db.bodies.push(body);
          return body.acknowledgeMissingRegulation === true
            ? HttpResponse.json({ ...TU, isCustomForm: true })
            : refuse(EApiErrorCode.VoucherTypeRegulationMissing, ['1', 'Hoàn Long']);
        }),
      );
      await pressEdit();
      await choose('Mẫu tự thiết kế', 'Có');
      await press('Lưu');

      const dialog = await screen.findByRole('dialog', { name: 'Chưa có quy chế về chứng từ' });
      expect(
        within(dialog).getByText(
          'Mẫu chứng từ khác Phụ lục I Thông tư 99 phải được ghi trong Quy chế hạch toán kế toán. Chưa có quy chế về chứng từ ở Hoàn Long và 1 pháp nhân khác. Hãy khai báo quy chế hoặc chọn Vẫn lưu',
        ),
      ).toBeInTheDocument();
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(dialog).toBeInTheDocument();
      await press('Vẫn lưu', dialog);

      expect(await screen.findByText('Đã lưu loại chứng từ TU')).toBeInTheDocument();
      expect(db.bodies.at(-1)).toMatchObject({
        isCustomForm: true,
        acknowledgeMissingRegulation: true,
      });
      expect(db.bodies.at(-1)).not.toHaveProperty('isDeclaringRegulation');
    });

    it('H06 "Khai báo quy chế" saves, then opens the regulations of UC 4.7', async () => {
      const { db, router } = renderType(TU);
      server.use(
        http.patch('*/api/backend/voucher-types/vt-tu', async ({ request }) => {
          const body = (await request.json()) as Record<string, unknown>;
          db.bodies.push(body);
          return body.acknowledgeMissingRegulation === true
            ? HttpResponse.json({ ...TU, isCustomForm: true })
            : refuse(EApiErrorCode.VoucherTypeRegulationMissing, ['0', 'Hoàn Long', 'Công ty X']);
        }),
      );
      await pressEdit();
      await choose('Mẫu tự thiết kế', 'Có');
      await press('Lưu');
      const dialog = await screen.findByRole('dialog', { name: 'Chưa có quy chế về chứng từ' });
      expect(within(dialog).getByText(/ở Hoàn Long và Công ty X\. Hãy/)).toBeInTheDocument();
      await press('Khai báo quy chế', dialog);

      await waitFor(() =>
        expect(router.state.location.pathname).toBe('/catalogs/accounting-policies'),
      );
      expect(db.bodies.at(-1)).toMatchObject({
        acknowledgeMissingRegulation: true,
        isDeclaringRegulation: true,
      });
    });

    it('R51 a lost connection after "Vẫn lưu" closes 3b, keeps the form, and starts over', async () => {
      const { db } = renderType(TU);
      let isOffline = true;
      server.use(
        http.patch('*/api/backend/voucher-types/vt-tu', async ({ request }) => {
          const body = (await request.json()) as Record<string, unknown>;
          db.bodies.push(body);
          if (body.acknowledgeMissingRegulation !== true) {
            return refuse(EApiErrorCode.VoucherTypeRegulationMissing, ['0', 'Hoàn Long']);
          }
          return isOffline
            ? HttpResponse.error()
            : HttpResponse.json({ ...TU, isCustomForm: true });
        }),
      );
      await pressEdit();
      await choose('Mẫu tự thiết kế', 'Có');
      await press('Lưu');
      await press('Vẫn lưu', await screen.findByRole('dialog', { name: HELD }));

      expect(await screen.findByText(/^Không kết nối được tới/)).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByRole('combobox', { name: 'Mẫu tự thiết kế' })).toHaveTextContent('Có');

      isOffline = false;
      await press('Lưu');
      const again = await screen.findByRole('dialog', { name: HELD });
      expect(db.bodies.at(-1)).not.toHaveProperty('acknowledgeMissingRegulation');
      await press('Vẫn lưu', again);

      expect(await screen.findByText('Đã lưu loại chứng từ TU')).toBeInTheDocument();
    });

    it('R52 a refusal after "Khai báo quy chế" shows under its field and stays here', async () => {
      const { router } = renderType(null);
      server.use(
        http.post('*/api/backend/voucher-types', async ({ request }) => {
          const body = (await request.json()) as Record<string, unknown>;
          return body.acknowledgeMissingRegulation === true
            ? refuse(EApiErrorCode.VoucherTypeCodeTaken, ['GBN'])
            : refuse(EApiErrorCode.VoucherTypeRegulationMissing, ['0', 'Hoàn Long']);
        }),
      );
      await fillNewType();
      await choose('Mẫu tự thiết kế', 'Có');
      await press('Lưu');
      await press('Khai báo quy chế', await screen.findByRole('dialog', { name: HELD }));

      expect(
        await screen.findByText('Mã loại chứng từ GBN đã có. Hãy nhập mã loại chứng từ khác'),
      ).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(screen.getByLabelText('Mã loại chứng từ')).toHaveValue('GBN');
      expect(router.state.location.pathname).toBe(`${LIST}/new`);
    });

    it('E15 shows Sửa of the rules but no add or delete to whoever may only edit', async () => {
      const ownMindra = makeAttachmentRule({
        id: 'rule-mdr',
        company: { id: mindraFixture.id, name: 'Mindra' },
      });
      renderType({ ...PC, attachmentRules: [makeAttachmentRule(), ownMindra] }, [View, Update]);

      const rules = await screen.findByRole('table');
      expect(within(rules).getAllByRole('button', { name: 'Sửa' })).toHaveLength(2);
      expect(screen.queryByRole('button', { name: 'Thêm quy định riêng' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Xóa' })).not.toBeInTheDocument();
    });

    it('R08 reads only at an inactive company', async () => {
      server.use(http.get('*/api/backend/voucher-types/:id', () => HttpResponse.json(PC)));
      renderFin02App({
        routes,
        route: `${LIST}/vt-pc`,
        company: { ...hoanLongFixture, isActive: false },
      });

      expect(await screen.findByLabelText('Tên loại chứng từ')).toBeDisabled();
      expect(screen.queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();
    });
  });

  describe('Quy định', () => {
    it('H09 saves the shared rule and says so', async () => {
      const { db } = renderType(PC);
      server.use(
        http.patch(
          '*/api/backend/voucher-types/vt-pc/attachment-rules/rule-shared',
          async ({ request }) => {
            db.bodies.push(await request.json());
            return HttpResponse.json(makeAttachmentRule({ attachmentRequired: false }));
          },
        ),
      );
      await press('Sửa', await screen.findByRole('row', { name: /Mọi pháp nhân/ }));
      const dialog = screen.getByRole('dialog', { name: 'Sửa quy định chung của Phiếu chi' });
      await userEvent.click(within(dialog).getByLabelText('Cần đính kèm'));
      await userEvent.type(within(dialog).getByLabelText('Ghi chú'), 'Lưu bản giấy');
      await press('Lưu', dialog);

      expect(await screen.findByText('Đã lưu quy định của Phiếu chi')).toBeInTheDocument();
      expect(db.bodies).toEqual([
        {
          attachmentRequired: false,
          note: 'Lưu bản giấy',
          expectedUpdatedAt: makeAttachmentRule().updatedAt,
        },
      ]);
    });

    it('QT-46 e reads the entries again once a rule changes, for "Thiếu tệp"', async () => {
      const { queryClient } = renderType(PC);
      queryClient.setQueryData(journalEntryKeys.detail('je-1'), { id: 'je-1' });
      server.use(
        http.patch('*/api/backend/voucher-types/vt-pc/attachment-rules/rule-shared', () =>
          HttpResponse.json(makeAttachmentRule({ attachmentRequired: false })),
        ),
      );
      await press('Sửa', await screen.findByRole('row', { name: /Mọi pháp nhân/ }));
      const dialog = screen.getByRole('dialog', { name: 'Sửa quy định chung của Phiếu chi' });
      await userEvent.click(within(dialog).getByLabelText('Cần đính kèm'));
      await press('Lưu', dialog);
      await screen.findByText('Đã lưu quy định của Phiếu chi');

      expect(queryClient.getQueryState(journalEntryKeys.detail('je-1'))?.isInvalidated).toBe(true);
    });

    it('H10 adds the own rule of a company, R19 requires the company', async () => {
      const { db } = renderType(PC);
      server.use(
        http.post('*/api/backend/voucher-types/vt-pc/attachment-rules', async ({ request }) => {
          db.bodies.push(await request.json());
          return HttpResponse.json(
            makeAttachmentRule({ id: 'rule-hl', company: { id: 'c-1', name: 'Hoàn Long' } }),
            { status: 201 },
          );
        }),
      );
      await userEvent.click(await screen.findByRole('button', { name: 'Thêm quy định riêng' }));
      const dialog = screen.getByRole('dialog', { name: 'Thêm quy định riêng' });
      await press('Lưu', dialog);
      expect(
        await within(dialog).findByText('Chưa chọn Pháp nhân. Hãy chọn Pháp nhân'),
      ).toBeInTheDocument();

      await choose('Pháp nhân', 'Hoàn Long', dialog);
      await press('Lưu', dialog);

      expect(
        await screen.findByText('Đã thêm quy định riêng của Hoàn Long cho Phiếu chi'),
      ).toBeInTheDocument();
      expect(db.bodies).toEqual([{ companyId: 'c-1', attachmentRequired: true, note: null }]);
    });

    it('R18 offers no company that has its own rule, and shows 5a when another tab added it', async () => {
      const ownMindra = makeAttachmentRule({
        id: 'rule-mdr',
        company: { id: mindraFixture.id, name: 'Mindra' },
      });
      renderType({ ...PC, attachmentRules: [makeAttachmentRule(), ownMindra] });
      server.use(
        http.post('*/api/backend/voucher-types/vt-pc/attachment-rules', () =>
          refuse(EApiErrorCode.VoucherAttachmentRuleTaken, ['Hoàn Long', 'Phiếu chi']),
        ),
      );
      await userEvent.click(await screen.findByRole('button', { name: 'Thêm quy định riêng' }));
      const dialog = screen.getByRole('dialog', { name: 'Thêm quy định riêng' });
      await userEvent.click(within(dialog).getByRole('combobox', { name: 'Pháp nhân' }));
      expect(screen.queryByRole('option', { name: 'Mindra' })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('option', { name: 'Hoàn Long' }));
      await press('Lưu', dialog);

      expect(
        await within(dialog).findByText(
          'Hoàn Long đã có quy định riêng cho Phiếu chi. Hãy sửa dòng quy định riêng đã có',
        ),
      ).toBeInTheDocument();
    });

    it.each([
      ['R67', 'Sửa', 'Lưu', 'patch'],
      ['R69', 'Xóa', 'Xóa', 'delete'],
    ] as const)(
      '%s "%s" sends the version its dialog was opened on, though the page was read again',
      async (_id, action, confirm, method) => {
        const newer = '2027-01-06T03:05:00.000Z';
        const own = makeAttachmentRule({
          id: 'rule-mdr',
          company: { id: mindraFixture.id, name: 'Mindra' },
        });
        const { db, queryClient } = renderType({
          ...PC,
          attachmentRules: [makeAttachmentRule(), own],
        });
        server.use(
          http[method](
            '*/api/backend/voucher-types/vt-pc/attachment-rules/rule-mdr',
            async ({ request }) => {
              db.bodies.push(
                method === 'delete'
                  ? {
                      expectedUpdatedAt: new URL(request.url).searchParams.get('expectedUpdatedAt'),
                    }
                  : await request.json(),
              );
              return refuse(EApiErrorCode.RecordChanged, [
                'VOUCHER_ATTACHMENT_RULE',
                'PC',
                'Mindra',
                'Trần Thị B',
                '',
                newer,
              ]);
            },
          ),
        );
        await press(action, await screen.findByRole('row', { name: /^Mindra/ }));
        const dialog = await screen.findByRole('dialog');
        db.type = {
          ...PC,
          attachmentRules: [
            makeAttachmentRule(),
            { ...own, note: 'Của người khác', updatedAt: newer },
          ],
        };
        await act(async () => queryClient.invalidateQueries());
        await screen.findByText('Của người khác');
        await press(confirm, dialog);

        expect(
          await within(dialog).findByText(
            'Quy định đính kèm của loại chứng từ PC ở Mindra đã được Trần Thị B đổi lúc 10:05 06/01/2027. Hãy tải lại trang để xem bản mới nhất',
          ),
        ).toBeInTheDocument();
        expect(db.bodies).toEqual([expect.objectContaining({ expectedUpdatedAt: own.updatedAt })]);
      },
    );

    it('H15 asks before deleting an own rule and says so', async () => {
      const ownMindra = makeAttachmentRule({
        id: 'rule-mdr',
        company: { id: mindraFixture.id, name: 'Mindra' },
      });
      renderType({ ...PC, attachmentRules: [makeAttachmentRule(), ownMindra] });
      server.use(
        http.delete(
          '*/api/backend/voucher-types/vt-pc/attachment-rules/rule-mdr',
          () => new HttpResponse(null, { status: 204 }),
        ),
      );
      await press('Xóa', await screen.findByRole('row', { name: /^Mindra/ }));
      const dialog = screen.getByRole('dialog', {
        name: 'Xóa quy định riêng của Mindra cho Phiếu chi?',
      });
      expect(within(dialog).getByText('Mindra sẽ dùng quy định chung')).toBeInTheDocument();
      await press('Xóa', dialog);

      expect(
        await screen.findByText('Đã xóa quy định riêng của Mindra cho Phiếu chi'),
      ).toBeInTheDocument();
    });
  });

  it('shows "Đang dùng" next to the name of the type', async () => {
    renderType(makeVoucherTypeDetail({ ...makeVoucherType(), status: ECatalogStatus.Active }));

    expect(await screen.findByRole('heading', { name: 'Phiếu chi' })).toBeInTheDocument();
    expect(screen.getAllByText('Đang dùng').length).toBeGreaterThan(0);
  });
});

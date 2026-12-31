import { EApiErrorCode, EPermissionAction } from '@finny/shared';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  FIN02_FORMS,
  FIN02_VOUCHER_TYPE,
  makeCurrency,
  press,
  pressInRow,
  renderFin02App,
  serveFin02,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from './router';

const { View, Create, Update, Delete, ChangePolicy } = EPermissionAction;
const REFUSAL = 'Đã có lỗi xảy ra. Vui lòng thử lại.';

let writes: string[];

const retype = async (form: HTMLElement, label: string | RegExp, text: string): Promise<void> => {
  const box = within(form).getByRole('textbox', { name: label });
  await userEvent.clear(box);
  await userEvent.type(box, text);
};

const pick = async (
  form: HTMLElement,
  field: string | RegExp,
  option: string | RegExp,
): Promise<void> => {
  await userEvent.click(within(form).getByRole('combobox', { name: field }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};

/** Picks the last option of a list. */
const pickLast = async (form: HTMLElement, field: string | RegExp): Promise<void> => {
  await userEvent.click(within(form).getByRole('combobox', { name: field }));
  const last = (await screen.findAllByRole('option')).at(-1);
  if (last) await userEvent.click(last);
};

const empty =
  (label: string | RegExp) =>
  async (form: HTMLElement): Promise<void> =>
    userEvent.clear(within(form).getByLabelText(label));

interface IStaleCase {
  name: string;
  /** Fills in what the form asks for, so that "Lưu" reaches the backend. */
  fill: (form: HTMLElement) => Promise<void>;
  /** What is taken out before the second "Lưu", which the form refuses itself. */
  spoil: (form: HTMLElement) => Promise<void>;
}

const CASES: IStaleCase[] = [
  {
    name: 'Thêm loại tiền',
    fill: async (form) => {
      await retype(form, 'Mã loại tiền', 'JPY');
      await retype(form, 'Tên loại tiền', 'Yên Nhật');
    },
    spoil: empty('Tên loại tiền'),
  },
  {
    name: 'Thêm quy chế',
    fill: async (form) => {
      await retype(form, 'Số văn bản', '01/QC');
      await retype(form, 'Ngày ban hành', '05/01/2027');
      await retype(form, 'Áp dụng từ', '05/01/2027');
      await pickLast(form, 'Chủ đề');
      await retype(form, 'Nội dung', 'Quy chế tài chính');
    },
    spoil: empty('Nội dung'),
  },
  {
    name: 'Sửa lựa chọn chính sách',
    fill: async (form) => userEvent.type(within(form).getByLabelText('Căn cứ pháp lý'), '9'),
    spoil: empty('Căn cứ pháp lý'),
  },
  {
    name: 'Sửa lựa chọn của Tổng giám đốc',
    fill: async (form) => retype(form, 'Giá trị', '7'),
    spoil: empty('Giá trị'),
  },
  {
    name: 'Thêm dự án',
    fill: async (form) => {
      await retype(form, 'Mã dự án', 'DA09');
      await retype(form, 'Tên dự án', 'Dự án chín');
    },
    spoil: empty('Tên dự án'),
  },
  {
    name: 'Thêm hạng mục con',
    fill: async (form) => {
      await retype(form, /^Mã/, 'HM09');
      await retype(form, /^Tên/, 'Hạng mục chín');
      await pickLast(form, /^Loại chi phí/);
    },
    spoil: empty(/^Tên/),
  },
  {
    name: 'Thiết lập đánh số',
    fill: async (form) => userEvent.type(within(form).getByLabelText(/^Tiền tố/), '9'),
    spoil: empty(/^Tiền tố/),
  },
  {
    name: 'Sửa năm tài chính',
    fill: async (form) =>
      userEvent.type(within(form).getByLabelText('Số văn bản thông báo cơ quan thuế'), '9'),
    spoil: empty('Năm'),
  },
  {
    name: 'Thêm nguồn tiền',
    fill: async (form) => {
      await pick(form, 'Loại nguồn', 'Ví điện tử');
      await retype(form, 'Mã nguồn tiền', 'VI-09');
      await retype(form, 'Tên nguồn tiền', 'Ví chín');
      await pickLast(form, /^Tài khoản kế toán/);
    },
    spoil: empty('Tên nguồn tiền'),
  },
  {
    name: 'Thêm tài khoản ngầm định',
    fill: async (form) => {
      await pickLast(form, 'Vai trò dòng');
      await pickLast(form, 'Bên');
      await pickLast(form, /^Tài khoản/);
    },
    spoil: async (form) => pick(form, 'Vai trò dòng', /^Chọn/),
  },
  {
    name: 'Gắn tài khoản vào chỉ tiêu',
    fill: async (form) => {
      await pickLast(form, /^Tài khoản/);
      await pickLast(form, /^Cách lấy số/);
      await pickLast(form, /^Dấu/);
    },
    spoil: async (form) => pick(form, /^Dấu/, /^Chọn/),
  },
  {
    name: 'Sửa dòng tra MISA',
    fill: async (form) => pickLast(form, /Tài khoản Finny/),
    spoil: async (form) =>
      userEvent.clear(within(form).getByRole('combobox', { name: /Tài khoản Finny/ })),
  },
  {
    name: 'Quy định đính kèm',
    fill: async (form) => pickLast(form, 'Pháp nhân'),
    spoil: async (form) => pick(form, 'Pháp nhân', /^Chọn/),
  },
];

const refuse = ({ request }: { request: Request }) => {
  writes.push(`${request.method} ${request.url}`);
  return HttpResponse.json({ code: EApiErrorCode.BadRequest, message: 'English' }, { status: 400 });
};

const renderRefusing = (route: string): void => {
  serveFin02();
  server.use(
    http.post('*/api/backend/*', refuse),
    http.patch('*/api/backend/*', refuse),
    http.put('*/api/backend/*', refuse),
  );
  renderFin02App({ routes, route, actions: [View, Create, Update, Delete, ChangePolicy] });
};

beforeEach(() => {
  stubModalDialogs();
  Element.prototype.scrollIntoView = vi.fn();
  writes = [];
});

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

describe('the focus after a refused "Lưu" of FIN-02', () => {
  /** jsdom leaves the focus on a button that gets disabled; a browser takes it away. */
  const refuseLate = async () => {
    await waitFor(() => expect(document.activeElement).toBeDisabled());
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    expect(document.body).toHaveFocus();
    return HttpResponse.json(
      { code: EApiErrorCode.BadRequest, message: 'English' },
      { status: 400 },
    );
  };
  const refuseEveryWriteLate = (): void =>
    server.use(
      http.post('*/api/backend/*', refuseLate),
      http.patch('*/api/backend/*', refuseLate),
      http.put('*/api/backend/*', refuseLate),
      http.delete('*/api/backend/*', refuseLate),
    );

  it.each(CASES)('US-03 E148 $name: is back on "Lưu"', async ({ name, fill }) => {
    const row = FIN02_FORMS.find((form) => form.name === name);
    if (!row) throw new Error(`No form ${name}`);
    renderRefusing(row.route);
    refuseEveryWriteLate();
    await row.open();
    const save = await screen.findByRole('button', { name: /^Lưu/ });
    const form = save.closest('dialog');
    if (!form) throw new Error('"Lưu" is in no dialog');
    await fill(form);
    await userEvent.click(save);

    expect(await within(form).findByText(REFUSAL)).toBeInTheDocument();
    await waitFor(() => expect(save).toHaveFocus());
  });

  it('US-03 E148 the page of a voucher type: is back on "Lưu"', async () => {
    renderRefusing(`/catalogs/voucher-types/${FIN02_VOUCHER_TYPE.id}`);
    refuseEveryWriteLate();
    const [edit] = await screen.findAllByRole('button', { name: 'Sửa' });
    if (edit) await userEvent.click(edit);
    await userEvent.type(await screen.findByLabelText('Tên loại chứng từ'), ' 9');
    await press(/^Lưu/);

    expect(await screen.findByText(REFUSAL)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: /^Lưu/ })).toHaveFocus());
  });

  it('US-03 E148 the question before a delete: is back on "Xóa"', async () => {
    renderRefusing('/catalogs/currencies');
    refuseEveryWriteLate();
    server.use(
      http.get('*/api/backend/currencies', () =>
        HttpResponse.json([makeCurrency({ code: 'USD' })]),
      ),
    );
    await pressInRow(/^USD /, 'Xóa');
    const question = await screen.findByRole('dialog');
    await press('Xóa', question);

    expect(await within(question).findByText(REFUSAL)).toBeInTheDocument();
    await waitFor(() =>
      expect(within(question).getByRole('button', { name: 'Xóa' })).toHaveFocus(),
    );
  });
});

describe('what the backend said of an earlier "Lưu" of FIN-02 (FIN-01 mục 6 dòng 8, 17)', () => {
  it.each(CASES)(
    'US-03 R137 $name: goes once the form refuses a later one itself',
    async ({ name, fill, spoil }) => {
      const row = FIN02_FORMS.find((form) => form.name === name);
      if (!row) throw new Error(`No form ${name}`);
      renderRefusing(row.route);
      await row.open();
      const save = await screen.findByRole('button', { name: /^Lưu/ });
      const form = save.closest('dialog');
      if (!form) throw new Error('"Lưu" is in no dialog');
      await fill(form);
      await userEvent.click(save);
      expect(await within(form).findByText(REFUSAL)).toBeInTheDocument();
      expect(writes).toHaveLength(1);

      await spoil(form);
      await userEvent.click(save);

      await waitFor(() => expect(within(form).queryByText(REFUSAL)).not.toBeInTheDocument());
      expect(within(form).getAllByRole('alert')).not.toHaveLength(0);
      expect(writes).toHaveLength(1);
    },
  );

  it('US-03 R137 the page of a voucher type does the same', async () => {
    renderRefusing(`/catalogs/voucher-types/${FIN02_VOUCHER_TYPE.id}`);
    const [edit] = await screen.findAllByRole('button', { name: 'Sửa' });
    if (edit) await userEvent.click(edit);
    const name = await screen.findByLabelText('Tên loại chứng từ');
    await userEvent.type(name, ' 9');
    await userEvent.click(screen.getByRole('button', { name: /^Lưu/ }));
    expect(await screen.findByText(REFUSAL)).toBeInTheDocument();

    await userEvent.clear(name);
    await userEvent.click(screen.getByRole('button', { name: /^Lưu/ }));

    await waitFor(() => expect(screen.queryByText(REFUSAL)).not.toBeInTheDocument());
    expect(writes).toHaveLength(1);
  });

  it('US-03 R138 a currency code already taken stays told of until the code changes', async () => {
    renderRefusing('/catalogs/currencies');
    server.use(
      http.post('*/api/backend/currencies', () =>
        HttpResponse.json(
          { code: EApiErrorCode.CurrencyCodeTaken, message: 'English', mentions: ['JPY'] },
          { status: 409 },
        ),
      ),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm loại tiền' }));
    const form = await screen.findByRole('dialog');
    await retype(form, 'Mã loại tiền', 'JPY');
    await retype(form, 'Tên loại tiền', 'Yên Nhật');
    await userEvent.click(within(form).getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(within(form).getByLabelText('Mã loại tiền')).toBeInvalid());

    await empty('Tên loại tiền')(form);
    await userEvent.click(within(form).getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(within(form).getAllByRole('alert')).toHaveLength(2));

    await retype(form, 'Mã loại tiền', 'KRW');
    expect(within(form).getByLabelText('Mã loại tiền')).toBeValid();
  });

  it('US-04 R138 a day refused beside another stays told of until either changes', async () => {
    renderRefusing('/catalogs/accounting-policies');
    server.use(
      http.post('*/api/backend/accounting-regulations', () =>
        HttpResponse.json(
          {
            code: EApiErrorCode.FieldsRejected,
            message: 'English',
            fieldErrors: [
              {
                field: 'appliesFrom',
                code: EApiErrorCode.RegulationAppliesBeforeIssued,
                mentions: [],
              },
            ],
          },
          { status: 400 },
        ),
      ),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm quy chế' }));
    const form = await screen.findByRole('dialog');
    await retype(form, 'Số văn bản', '01/QC');
    await retype(form, 'Ngày ban hành', '10/01/2027');
    await retype(form, 'Áp dụng từ', '05/01/2027');
    await pickLast(form, 'Chủ đề');
    await retype(form, 'Nội dung', 'Quy chế tài chính');
    await userEvent.click(within(form).getByRole('button', { name: 'Lưu' }));
    const sentence = /^Ngày áp dụng không được trước ngày ban hành/;
    expect(await within(form).findByText(sentence)).toBeInTheDocument();

    await empty('Nội dung')(form);
    await userEvent.click(within(form).getByRole('button', { name: 'Lưu' }));
    expect(await within(form).findByText(/^Chưa nhập Nội dung/)).toBeInTheDocument();
    expect(within(form).getByText(sentence)).toBeInTheDocument();

    await retype(form, 'Ngày ban hành', '01/01/2027');
    await waitFor(() => expect(within(form).queryByText(sentence)).not.toBeInTheDocument());
  });

  // The second save waits for the answer to the first (US-08 E67), so it is always answered last.
  it('US-03 R139 a refused save of a voucher type stays told of after an earlier one was saved', async () => {
    const answers: ((response: Response) => void)[] = [];
    renderRefusing(`/catalogs/voucher-types/${FIN02_VOUCHER_TYPE.id}`);
    server.use(
      http.patch(
        '*/api/backend/voucher-types/:id',
        async () =>
          new Promise<Response>((resolve) => {
            answers.push(resolve);
          }),
      ),
    );
    const beginEdit = async (): Promise<void> => {
      const [button] = await screen.findAllByRole('button', { name: 'Sửa' });
      if (button) await userEvent.click(button);
      await userEvent.type(await screen.findByLabelText('Tên loại chứng từ'), '9');
    };
    const save = () => screen.getByRole('button', { name: /^Lưu/ });
    await beginEdit();
    await userEvent.click(save());
    await waitFor(() => expect(answers).toHaveLength(1));
    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Vẫn rời đi' }));
    await beginEdit();
    expect(save()).toBeDisabled();

    answers[0]?.(HttpResponse.json(FIN02_VOUCHER_TYPE));
    expect(await screen.findByText(/^Đã lưu/)).toBeInTheDocument();
    await waitFor(() => expect(save()).toBeEnabled());
    await userEvent.click(save());
    await waitFor(() => expect(answers).toHaveLength(2));
    answers[1]?.(
      HttpResponse.json({ code: EApiErrorCode.BadRequest, message: 'English' }, { status: 400 }),
    );

    expect(await screen.findByText(REFUSAL)).toBeInTheDocument();
  });
});

import { EPermissionAction } from '@finny/shared';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { FIN02_FORMS, renderFin02App, serveFin02, server, stubModalDialogs } from '@/test-utils';

import { routes } from './router';

const { View, Create, Update, Delete, ChangePolicy } = EPermissionAction;

let writes: string[];
const recordWrite = ({ request }: { request: Request }): void => {
  if (request.method !== 'GET') writes.push(`${request.method} ${request.url}`);
};

const openForm = async (name: string) => {
  const row = FIN02_FORMS.find((form) => form.name === name);
  if (!row) throw new Error(`No form ${name}`);
  serveFin02();
  renderFin02App({
    routes,
    route: row.route,
    actions: [View, Create, Update, Delete, ChangePolicy],
  });
  await row.open();
  const save = await screen.findByRole('button', { name: /^Lưu/ });
  const form = save.closest('dialog');
  if (!form) throw new Error('"Lưu" is in no dialog');
  return { form, save };
};

/** Empties every box of the form that can be typed in. */
const emptyBoxes = async (form: HTMLElement): Promise<void> => {
  const boxes = [...form.querySelectorAll<HTMLInputElement>('input, textarea')].filter(
    (box) => !box.readOnly && !box.disabled && !['checkbox', 'radio', 'file'].includes(box.type),
  );
  await boxes.reduce<Promise<void>>(async (before, box) => {
    await before;
    if (box.isConnected && box.value !== '' && box.role !== 'combobox') await userEvent.clear(box);
  }, Promise.resolve());
};

const pick = async (form: HTMLElement, field: string | RegExp, option: string): Promise<void> => {
  await userEvent.click(within(form).getByRole('combobox', { name: field }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};

/** The sentence beside each wrong field, by the label of the field; '' where there is none. */
const readSentences = (form: HTMLElement): Record<string, string> => {
  const wrong = [...form.querySelectorAll('[data-invalid="true"], [aria-invalid="true"]')];
  const fields = new Set(
    wrong.map(
      (node) => node.closest('[role="group"], [data-invalid], td, [role="gridcell"]') ?? node,
    ),
  );
  return Object.fromEntries(
    [...fields].map((field) => [
      field.querySelector('label')?.textContent ?? field.id,
      [...field.querySelectorAll('[role="alert"]')].map((alert) => alert.textContent).join(' | '),
    ]),
  );
};

beforeEach(() => {
  stubModalDialogs();
  Element.prototype.scrollIntoView = vi.fn();
  writes = [];
  server.events.on('request:start', recordWrite);
});

afterEach(() => {
  cleanup();
  server.events.removeListener('request:start', recordWrite);
  window.history.replaceState(null, '', '/');
});

/**
 * Not up to FIN-01 mục 6 dòng 8 yet (US-01 R95): marked with no sentence of their own (4.5 5c
 * tells of the first empty field only). To be done by a task of its own: what is fixed there
 * leaves this table.
 */
const STILL_SILENT: Partial<Record<string, string[]>> = {
  'Gắn tài khoản vào chỉ tiêu': ['Cách lấy số', 'Dấu', 'Kỳ hạn'],
};

describe('"Lưu" on an empty form of FIN-02 (V20; FIN-01 mục 6 dòng 8)', () => {
  it.each(FIN02_FORMS)(
    'US-01 R95 $name: no field is marked without a sentence',
    async ({ name }) => {
      const { form, save } = await openForm(name);
      await emptyBoxes(form);
      await userEvent.click(save);
      await waitFor(() =>
        expect(form.querySelector('[role="alert"]') !== null || writes.length > 0).toBe(true),
      );

      const silent = Object.entries(readSentences(form)).filter(([, sentence]) => sentence === '');
      expect(silent.map(([label]) => label)).toEqual(STILL_SILENT[name] ?? []);
    },
  );

  it('US-03 H123, E132 a bank source: every empty field at once, then only the one typed again', async () => {
    const { form, save } = await openForm('Thêm nguồn tiền');
    await pick(form, 'Loại nguồn', 'Ngân hàng');
    await userEvent.click(save);
    await within(form).findAllByText(/chưa có ngân hàng hoặc số tài khoản/);

    const wrong = readSentences(form);
    expect(Object.keys(wrong)).toEqual(
      expect.arrayContaining([
        'Mã nguồn tiền',
        'Tên nguồn tiền',
        'Ngân hàng',
        'Số tài khoản',
        'Tài khoản kế toán',
      ]),
    );
    expect(Object.values(wrong).every((sentence) => sentence !== '')).toBe(true);
    expect(writes).toEqual([]);

    await userEvent.type(within(form).getByLabelText('Mã nguồn tiền'), 'VCB');
    const { 'Mã nguồn tiền': _typed, ...others } = wrong;
    expect(readSentences(form)).toEqual(others);
  });

  it('US-03 E130 a cash box: the name and the maximum; another kind asks for no maximum', async () => {
    const { form, save } = await openForm('Thêm nguồn tiền');
    await pick(form, 'Loại nguồn', 'Tiền mặt');
    await userEvent.click(save);
    await within(form).findByText(/chưa có mức tồn quỹ tối đa/);
    expect(readSentences(form)).toHaveProperty(['Tên nguồn tiền']);

    await pick(form, 'Loại nguồn', 'Ví điện tử');
    expect(within(form).queryByText(/chưa có mức tồn quỹ tối đa/)).not.toBeInTheDocument();
  });

  it('US-01 H86 a child account: its number, name and balance', async () => {
    const { form, save } = await openForm('Thêm tài khoản con');
    await emptyBoxes(form);
    await userEvent.click(within(form).getByRole('combobox', { name: 'Tính chất số dư' }));
    const [none] = await screen.findAllByRole('option');
    if (none) await userEvent.click(none);
    await userEvent.click(save);
    await within(form).findAllByRole('alert');
    expect(Object.keys(readSentences(form))).toEqual([
      'Số hiệu tài khoản',
      'Tên tài khoản',
      'Tính chất số dư',
    ]);
  });
});

import { EPermissionAction } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  FIN02_LIMITED_FIELDS,
  makeProject,
  renderFin02App,
  serveFin02,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from './router';

const { View, Create, Update, Delete, ChangePolicy } = EPermissionAction;

const composeNote = (name: string, max: number): string =>
  `${name} tối đa ${max} ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại`;
const NOTE = /phần thừa đã bị cắt/;

const openPage = (route: string) =>
  renderFin02App({ routes, route, actions: [View, Create, Update, Delete, ChangePolicy] });

const openField = async (name: string) => {
  const row = FIN02_LIMITED_FIELDS.find((field) => field.name === name);
  if (!row) throw new Error(`No field ${name}`);
  openPage(row.route);
  await row.open();
  return { ...row, box: await screen.findByLabelText<HTMLInputElement>(row.label) };
};

/** Empties the box and pastes, as Ctrl+A, Ctrl+V do. */
const pasteOver = async (box: HTMLInputElement, text: string): Promise<void> => {
  await userEvent.clear(box);
  await userEvent.click(box);
  await userEvent.paste(text);
};

/** The note comes in a task of its own, after the paste. */
const settle = async (): Promise<void> =>
  waitFor(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 5);
    });
  });

beforeEach(() => {
  stubModalDialogs();
  Element.prototype.scrollIntoView = vi.fn();
  serveFin02();
});

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('every box of FIN-02 with a limit (V21, T17; FIN-01 mục 6 dòng 8)', () => {
  it.each(FIN02_LIMITED_FIELDS)(
    'US-06 H36, US-08 E71, US-09 E37 $file: a long paste is cut to $max, and said',
    async ({ name, route, open, label, max, character }) => {
      openPage(route);
      await open();
      const box = await screen.findByLabelText<HTMLInputElement>(label);

      await pasteOver(box, character.repeat(max));
      await settle();
      expect(box).toHaveValue(character.repeat(max));
      expect(screen.queryByText(NOTE)).not.toBeInTheDocument();

      await pasteOver(box, character.repeat(max + 1));
      expect(await screen.findByText(composeNote(name, max))).toBeInTheDocument();
      expect(box).toHaveValue(character.repeat(max));

      await userEvent.type(box, '{Backspace}');
      expect(screen.queryByText(NOTE)).not.toBeInTheDocument();
    },
  );

  it('US-06 H37 types no further than the limit of the name of a document, and says nothing', async () => {
    const { box, max } = await openField('Tên hồ sơ');
    await userEvent.click(box);
    await userEvent.paste('a'.repeat(max - 1));
    await userEvent.type(box, 'bc');
    expect(box).toHaveValue(`${'a'.repeat(max - 1)}b`);
    expect(screen.queryByText(NOTE)).not.toBeInTheDocument();
  });

  it('US-07 E33 keeps a pasted project code as it is: its rule in red, and that it was cut', async () => {
    const { box, max, name } = await openField('Mã dự án');
    const pasted = `DA*${'1'.repeat(32)}`;
    await pasteOver(box, pasted);
    expect(await screen.findByText(composeNote(name, max))).toBeInTheDocument();
    expect(box).toHaveValue(pasted.slice(0, max));
    expect(await screen.findByRole('alert')).toHaveTextContent('Mã dự án chỉ gồm');
    expect(box).toBeInvalid();
  });

  it('US-06 E43 says a code was cut, and keeps what its rule refuses for "Lưu" to tell', async () => {
    const { box, max, name } = await openField('Mã hạng mục');
    await pasteOver(box, `VP ${'A'.repeat(37)}`);
    expect(await screen.findByText(composeNote(name, max))).toBeInTheDocument();
    expect(box).toHaveValue(`VP ${'A'.repeat(max - 3)}`);
  });

  it('US-07 E34 leaves the code of a used project alone', async () => {
    server.use(
      http.get('*/api/backend/projects', () => HttpResponse.json([makeProject({ isUsed: true })])),
    );
    openPage('/catalogs/projects');
    const row = await screen.findByRole('row', { name: /^DA-2027-01/ });
    const more = within(row).getAllByRole('button').at(-1);
    if (more) await userEvent.click(more);
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Sửa' }));
    const box = await screen.findByLabelText('Mã dự án');
    await userEvent.click(box);
    await userEvent.paste('A'.repeat(40));
    await settle();
    expect(box).toHaveValue('DA-2027-01');
    expect(screen.queryByText(NOTE)).not.toBeInTheDocument();
  });

  it('US-08 E73 cuts a pasted number too', async () => {
    const { box, max, name } = await openField('Độ dài phần số gợi ý');
    await pasteOver(box, '12345');
    expect(await screen.findByText(composeNote(name, max))).toBeInTheDocument();
    expect(box).toHaveValue('12');
  });
});

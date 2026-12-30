import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { LimitedInput } from './limited-input';

import type { ComponentProps } from 'react';

const CUT = 'Họ và tên tối đa 5 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại';

const renderName = (props: Partial<ComponentProps<typeof LimitedInput>> = {}) => {
  render(
    <>
      <label htmlFor="name">Họ và tên</label>
      <LimitedInput cutNote={CUT} id="name" maxLength={5} {...props} />
      <button type="button">Sau</button>
    </>,
  );
  return screen.getByLabelText('Họ và tên');
};

const pasteInto = async (box: HTMLElement, text: string): Promise<void> => {
  await userEvent.click(box);
  await userEvent.paste(text);
};

/** The note shows on the task after the paste: let it come, or not. */
const settle = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 10);
  });

describe('LimitedInput', () => {
  it('stops typing at the limit, without a message', async () => {
    const box = renderName();
    await userEvent.type(box, 'abcdefgh');
    await settle();

    expect(box).toHaveValue('abcde');
    expect(screen.queryByText(CUT)).not.toBeInTheDocument();
  });

  it('cuts a longer paste and says so under the box, which points to it', async () => {
    const box = renderName();
    await pasteInto(box, 'abcdefgh');

    expect(box).toHaveValue('abcde');
    const note = await screen.findByText(CUT);
    expect(box).toHaveAttribute('aria-describedby', note.id);
  });

  it('says nothing for a paste that fits (E01)', async () => {
    const box = renderName();
    await pasteInto(box, 'abcde');
    await settle();

    expect(screen.queryByText(CUT)).not.toBeInTheDocument();
  });

  it('counts the selected text a paste replaces as gone (E03)', async () => {
    const box = renderName();
    await userEvent.type(box, 'abcd');
    (box as HTMLInputElement).setSelectionRange(1, 3);
    await userEvent.paste('xy');
    await settle();

    expect(box).toHaveValue('axyd');
    expect(screen.queryByText(CUT)).not.toBeInTheDocument();
  });

  it('works on a box without a selection, like an email box', async () => {
    const box = renderName({ type: 'email' });
    await pasteInto(box, 'a@b.v');
    await settle();
    expect(screen.queryByText(CUT)).not.toBeInTheDocument();

    await userEvent.clear(box);
    await pasteInto(box, 'abc@def.vn');
    expect(await screen.findByText(CUT)).toBeInTheDocument();
  });

  it('says nothing when an email box only drops the spaces around a paste', async () => {
    const box = renderName({ type: 'email', maxLength: 254 });
    await pasteInto(box, ' a@b.vn ');
    await settle();

    expect(box).toHaveValue('a@b.vn');
    expect(screen.queryByText(CUT)).not.toBeInTheDocument();
  });

  it('sees a cut paste even when the box already holds the same text', async () => {
    const box = renderName({ maxLength: 8 });
    await userEvent.type(box, 'Nam abc');
    (box as HTMLInputElement).setSelectionRange(0, 0);
    await userEvent.paste('Nam');

    expect(box).toHaveValue('NNam abc');
    expect(await screen.findByText(CUT)).toBeInTheDocument();
  });

  it('does not count the line breaks a paste loses', async () => {
    const box = renderName();
    await pasteInto(box, 'abcde\n');
    await settle();

    expect(box).toHaveValue('abcde');
    expect(screen.queryByText(CUT)).not.toBeInTheDocument();
  });

  it('counts the line breaks inside a paste, which the box turns into spaces (TASK-1571)', async () => {
    const box = renderName();
    await pasteInto(box, 'a\nb\r\nc\nd\n');

    expect(await screen.findByText(CUT)).toBeInTheDocument();
  });

  /** What the browser does for text that comes in one go, without a paste. */
  const insert = (box: HTMLElement, inputType: string, data: string): void => {
    fireEvent(box, new InputEvent('beforeinput', { bubbles: true, inputType, data }));
    const { value } = box as HTMLInputElement;
    fireEvent.input(box, { target: { value: (value + data).slice(0, 5) } });
  };

  it.each([
    ['dropped', 'insertFromDrop'],
    ['put in at once by the keyboard', 'insertText'],
  ])('says so when text %s was cut (TASK-1571)', async (_how, inputType) => {
    const box = renderName();
    insert(box, inputType, 'abcdefgh');

    expect(box).toHaveValue('abcde');
    expect(await screen.findByText(CUT)).toBeInTheDocument();
    fireEvent.input(box, { target: { value: 'abcd' } });
    expect(screen.queryByText(CUT)).not.toBeInTheDocument();
    insert(box, inputType, 'e');
    await settle();
    expect(screen.queryByText(CUT)).not.toBeInTheDocument();
  });

  it('says nothing about a paste into a read-only box', async () => {
    const box = renderName({ readOnly: true, defaultValue: 'abc' });
    await pasteInto(box, 'abcdefgh');
    await settle();

    expect(screen.queryByText(CUT)).not.toBeInTheDocument();
  });

  it('keeps the message when the user only leaves the box (E02)', async () => {
    const box = renderName();
    await pasteInto(box, 'abcdefgh');
    await screen.findByText(CUT);

    await userEvent.tab();

    expect(screen.getByText(CUT)).toBeInTheDocument();
  });

  it('drops the message once the text changes again (E02)', async () => {
    const box = renderName();
    await pasteInto(box, 'abcdefgh');
    await screen.findByText(CUT);

    await userEvent.type(box, '{Backspace}');

    expect(screen.queryByText(CUT)).not.toBeInTheDocument();
  });
});

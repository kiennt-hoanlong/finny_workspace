import { SAMPLE_ENTRY_CODE_PATTERN } from '@finny/shared';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { filterTypedCode } from './typed-code';

const renderBox = (value = ''): HTMLInputElement => {
  render(
    <input
      defaultValue={value}
      onChange={(event) => filterTypedCode(event, SAMPLE_ENTRY_CODE_PATTERN)}
    />,
  );
  return screen.getByRole<HTMLInputElement>('textbox');
};

const typeAt = async (box: HTMLElement, caret: number, text: string): Promise<void> =>
  userEvent.type(box, text, { initialSelectionStart: caret });

describe('filterTypedCode (FIN-02 2.3 dòng 15)', () => {
  it('keeps letters without marks, digits and - _ .', async () => {
    const box = renderBox();
    await userEvent.type(box, 'VP-THUE_01.a');

    expect(box).toHaveValue('VP-THUE_01.a');
  });

  it('drops any other character typed', async () => {
    const box = renderBox();
    await userEvent.type(box, 'VP##1 Êđ/');

    expect(box).toHaveValue('VP1');
  });

  it('keeps the caret where the dropped character was typed', async () => {
    const box = renderBox('NV060');
    await typeAt(box, 3, '#');
    expect(box.selectionStart).toBe(3);

    await userEvent.keyboard('5');

    expect(box).toHaveValue('NV0560');
  });

  it('leaves a paste as it is, for "Lưu" to name what is wrong', async () => {
    const box = renderBox();
    await userEvent.click(box);
    await userEvent.paste('NV 06!');

    expect(box).toHaveValue('NV 06!');
  });

  it('drops only what is typed around a paste', async () => {
    const box = renderBox();
    await userEvent.click(box);
    await userEvent.paste('NV 06!');

    await typeAt(box, 2, '1#');

    expect(box).toHaveValue('NV1 06!');
  });

  it('leaves the rest of a paste as it is when a part is deleted', async () => {
    const box = renderBox();
    await userEvent.click(box);
    await userEvent.paste('NV 06!!');

    await userEvent.keyboard('{Backspace}');

    expect(box).toHaveValue('NV 06!');
  });
});

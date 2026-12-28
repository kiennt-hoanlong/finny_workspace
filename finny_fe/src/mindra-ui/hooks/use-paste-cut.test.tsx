import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { usePasteCut } from './use-paste-cut';

const CUT = 'cut';

/** A box of 6 characters that takes no space, as the boxes of a code do. */
const CodeBox = ({ initial = '', type = 'text' }: { initial?: string; type?: string }) => {
  const { isCut, handlePaste, handleChange } = usePasteCut();
  return (
    <>
      <input
        aria-label="code"
        defaultValue={initial}
        maxLength={6}
        onPaste={handlePaste}
        type={type}
        onChange={(event) => {
          handleChange();
          Object.assign(event.target, { value: event.target.value.replaceAll(' ', '') });
        }}
      />
      {isCut ? <p>{CUT}</p> : null}
    </>
  );
};

const paste = async (text: string, selected: [number, number] | null = null): Promise<void> => {
  const box = screen.getByLabelText<HTMLInputElement>('code');
  await userEvent.click(box);
  if (selected) box.setSelectionRange(...selected);
  await userEvent.paste(text);
};

describe('usePasteCut (FIN-01 mục 6 dòng 8)', () => {
  it('US-06 E43 says a paste was cut although the box dropped characters of its own', async () => {
    render(<CodeBox />);
    await paste('AB CDEFGH');
    expect(screen.getByLabelText('code')).toHaveValue('ABCDE');
    expect(await screen.findByText(CUT)).toBeInTheDocument();
  });

  it('US-08 E72 counts out what the paste replaces', async () => {
    render(<CodeBox initial="ABCD" />);
    await paste('12345', [0, 3]);
    expect(await screen.findByText(CUT).catch(() => null)).toBeNull();
    expect(screen.getByLabelText('code')).toHaveValue('12345D');

    await paste('9999', [0, 3]);
    expect(await screen.findByText(CUT)).toBeInTheDocument();
  });

  it('US-08 E71, US-09 E37 is quiet for a paste that fits, and after the next change', async () => {
    render(<CodeBox />);
    await paste('ABCDEFG');
    expect(await screen.findByText(CUT)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('code'), '{Backspace}');
    expect(screen.queryByText(CUT)).not.toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('code'));
    await paste('ABCDEF');
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
    expect(screen.queryByText(CUT)).not.toBeInTheDocument();
  });

  it('reads an email box, which tells no selection, once the paste is in', async () => {
    render(<CodeBox type="email" />);
    await paste('a@b.vn');
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
    expect(screen.queryByText(CUT)).not.toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('code'));
    await paste('ab@b.vn');
    expect(await screen.findByText(CUT)).toBeInTheDocument();
  });
});

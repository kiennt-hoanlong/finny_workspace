import { useState } from 'react';

import { fireEvent, render, screen } from '@testing-library/react';

import { reopenFileBox } from './reopen-file-box';

/** A file field as the screens have it: the box is there only while no file is held. */
const Field = ({ boxId = 'box' }: { boxId?: string }) => {
  const [file, setFile] = useState<string | null>('luong.xlsx');
  return file ? (
    <>
      <p>{file}</p>
      <button onClick={() => reopenFileBox(boxId, () => setFile(null))} type="button">
        Tải lại
      </button>
    </>
  ) : (
    <label>
      Tệp
      <input id="box" type="file" />
    </label>
  );
};

describe('reopenFileBox (MSG-CHUNG-35)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('empties the field, then opens its file box within the same press', () => {
    const open = vi.spyOn(HTMLElement.prototype, 'click').mockImplementation(() => undefined);
    render(<Field />);

    fireEvent.click(screen.getByRole('button', { name: 'Tải lại' }));

    expect(screen.queryByText('luong.xlsx')).not.toBeInTheDocument();
    const box = screen.getByLabelText('Tệp');
    expect(open.mock.contexts).toEqual([box]);
    expect(box).toHaveFocus();
  });

  it('only empties the field when its box is not on the page', () => {
    const open = vi.spyOn(HTMLElement.prototype, 'click').mockImplementation(() => undefined);
    render(<Field boxId="another-box" />);

    fireEvent.click(screen.getByRole('button', { name: 'Tải lại' }));

    expect(screen.getByLabelText('Tệp')).toBeInTheDocument();
    expect(open).not.toHaveBeenCalled();
  });
});

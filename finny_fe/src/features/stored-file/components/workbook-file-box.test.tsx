import { useState } from 'react';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { WorkbookFileBox } from './workbook-file-box';

const salaries = new File(['PK'], 'luong-07-2025.xlsx');
const corrected = new File(['PK'], 'luong-07-2025-sua.xlsx');

interface IFieldProps {
  isDisabled?: boolean;
  errorText?: string;
  onChoose?: (file: File | null) => void;
}

const FileField = ({ isDisabled = false, errorText, onChoose }: IFieldProps) => {
  const [file, setFile] = useState<File | null>(null);
  return (
    <>
      <WorkbookFileBox
        errorId={errorText ? 'error' : undefined}
        file={file}
        id="box"
        isDisabled={isDisabled}
        isInvalid={Boolean(errorText)}
        placeholder="Chọn tệp .xlsx"
        onChoose={(chosen) => {
          setFile(chosen);
          onChoose?.(chosen);
        }}
      />
      <p id="error">{errorText}</p>
    </>
  );
};

/** The file input: what is written in the box is its label. */
const getBox = (text: string): HTMLElement => screen.getByLabelText(text);

describe('WorkbookFileBox (design 4.16)', () => {
  it('holds the name of the file chosen, and takes the same one again once it was corrected', async () => {
    const onChoose = vi.fn();
    const user = userEvent.setup();
    render(<FileField onChoose={onChoose} />);

    await user.upload(getBox('Chọn tệp .xlsx'), salaries);
    expect(screen.getByText('luong-07-2025.xlsx')).toHaveAttribute('title', 'luong-07-2025.xlsx');
    await user.upload(getBox('luong-07-2025.xlsx'), salaries);
    await user.upload(getBox('luong-07-2025.xlsx'), corrected);

    expect(onChoose.mock.calls).toEqual([[salaries], [salaries], [corrected]]);
    expect(getBox('luong-07-2025-sua.xlsx')).toBeInTheDocument();
  });

  it('asks the browser for .xlsx files only', () => {
    render(<FileField />);

    expect(getBox('Chọn tệp .xlsx')).toHaveAttribute('accept', expect.stringMatching(/^\.xlsx,/));
  });

  it('says what is wrong with the file, and takes none while one is sent', () => {
    render(<FileField isDisabled errorText="Tệp không hợp lệ" />);

    const box = getBox('Chọn tệp .xlsx');
    expect(box).toBeDisabled();
    expect(box).toBeInvalid();
    expect(box).toBeRequired();
    expect(box).toHaveAccessibleDescription('Tệp không hợp lệ');
  });
});

import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

/** MSG-CHUNG-16 in Vietnamese: the sentence under a date box that holds no real day. */
export const dayInvalidText = (label: string): string =>
  `${label} không hợp lệ. Hãy nhập ngày dạng dd/mm/yyyy`;

/** Types `text` over what a date box holds, then leaves the box; the box as it is afterwards. */
export const retypeDay = async (box: HTMLElement, text: string): Promise<void> => {
  await userEvent.clear(box);
  if (text !== '') await userEvent.type(box, text);
  await userEvent.tab();
};

/** The box is refused: red, still holding `text`, with its sentence once. */
export const expectDayRefused = async (
  box: HTMLElement,
  label: string,
  text: string,
): Promise<void> => {
  expect(await screen.findAllByText(dayInvalidText(label))).toHaveLength(1);
  expect(box).toHaveValue(text);
  expect(box).toHaveAttribute('aria-invalid', 'true');
};

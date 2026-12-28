import { screen } from '@testing-library/react';

/** The sentence `text` in the corner of the screen (QT-93 c): shown, and not a part of the page. */
export const findToast = async (text: string): Promise<HTMLElement> => {
  const sentence = await screen.findByText(text);
  expect(screen.getByRole('main')).not.toContainElement(sentence);
  return sentence;
};

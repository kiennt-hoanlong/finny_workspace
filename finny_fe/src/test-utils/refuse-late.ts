import { EApiErrorCode } from '@finny/shared';
import { waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';

/**
 * A write refused once the button that sent it is held. jsdom leaves the focus on a button that
 * gets disabled; a browser takes it away, and so does this.
 */
export const refuseLate = async () => {
  await waitFor(() => expect(document.activeElement).toBeDisabled());
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  expect(document.body).toHaveFocus();
  return HttpResponse.json({ code: EApiErrorCode.BadRequest, message: 'English' }, { status: 400 });
};

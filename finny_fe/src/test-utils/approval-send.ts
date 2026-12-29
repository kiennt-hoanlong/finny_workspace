import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { server } from './msw/server';

/**
 * TC-lien-story X1: "Gửi" with a file, no answer to the first press, `second` to the next one.
 * `write` is the method and the path of the change, after `/api/backend`. Answers the body of both
 * requests and how many times the file was stored.
 */
export const sendEvidenceTwice = async (
  [method, path]: ['post' | 'patch', string],
  second: () => Response,
) => {
  const bodies: unknown[] = [];
  let uploads = 0;
  server.use(
    http.post('*/api/backend/approvals/attachments/upload', () => {
      uploads += 1;
      return HttpResponse.json(
        { storedFileId: `f-${uploads}`, fileName: 'a.pdf', byteSize: 3, duplicateOf: null },
        { status: 201 },
      );
    }),
    http[method](`*/api/backend${path}`, async ({ request }) => {
      bodies.push(await request.json());
      return bodies.length === 1
        ? HttpResponse.json({ message: 'no answer' }, { status: 504 })
        : second();
    }),
  );
  const dialog = await screen.findByRole('dialog', { name: 'Gửi Tổng giám đốc xác nhận' });
  const send = within(dialog).getByRole('button', { name: 'Gửi' });
  await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Sửa sai sót');
  await userEvent.upload(within(dialog).getByLabelText('Tệp căn cứ'), new File(['pdf'], 'a.pdf'));
  await userEvent.click(send);
  await waitFor(() => expect(bodies).toHaveLength(1));
  await waitFor(() => expect(send).toBeEnabled());
  await userEvent.click(send);
  await waitFor(() => expect(bodies).toHaveLength(2));
  return { bodies, countUploads: () => uploads };
};

import { IMailMessage } from '../../../mail/mail-transport';
import { INoticeContent } from '../notice-content';

const escapeHtml = (text: string): string =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/** Each line of the text a line of the HTML too; the alert first, in red. */
const toHtml = (text: string): string => escapeHtml(text).replaceAll('\n', '<br>');

export const toMailMessage = (
  to: string,
  { subject, text, alert }: INoticeContent,
): IMailMessage => ({
  to,
  subject,
  text: alert === undefined ? text : `${alert}\n${text}`,
  html:
    (alert === undefined ? '' : `<p style="color:red;font-weight:bold">${toHtml(alert)}</p>`) +
    `<p>${toHtml(text)}</p>`,
});

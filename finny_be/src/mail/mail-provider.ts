/** The services Finny can send mail through, chosen by `MAIL_PROVIDER`. */
export const EMailProvider = {
  Smtp: 'smtp',
  Resend: 'resend',
} as const;

export type TMailProvider = (typeof EMailProvider)[keyof typeof EMailProvider];

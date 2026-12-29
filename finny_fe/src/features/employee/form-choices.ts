import type { IEmployeeDetail, IEmployeeFormOptions } from '@finny/shared';

/**
 * The accounts to link (QT-21 h k). The backend leaves out those a record of the company is linked
 * to: the one of the record edited is put back, or its box would read "Không nối tài khoản". A linked
 * record bears the name of its account (QT-21 l).
 */
export const composeUserChoices = (
  { users }: IEmployeeFormOptions,
  employee: IEmployeeDetail | undefined,
): IEmployeeFormOptions['users'] => {
  const own = employee?.user;
  if (!own || users.some(({ id }) => id === own.id)) return users;
  return [{ id: own.id, name: employee.fullName, email: own.email }, ...users];
};

/** Nobody is their own manager (5f, QT-22). */
export const composeManagerChoices = (
  { managers }: IEmployeeFormOptions,
  employee: IEmployeeDetail | undefined,
): IEmployeeFormOptions['managers'] => managers.filter(({ id }) => id !== employee?.id);

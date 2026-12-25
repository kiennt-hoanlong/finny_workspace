import {
  ELoginNotice,
  EMAIL_MAX_LENGTH,
  ILoginNotice,
  IWorkingCompany,
  normalizeEmail,
} from '@finny/shared';
import { EmployeeStatus } from '@prisma/client';
import { isEmail } from 'class-validator';
import { ENotificationKind } from '../notifications/notification-kinds';

/** What a login attempt stores in place of an input that is not an email (FIN-01 QT-06 b). */
export const INVALID_EMAIL_MARK = 'không hợp lệ';

/** The mails about wrong passwords share one quota (FIN-01 QT-05 b, QT-05b b)... */
export const WRONG_PASSWORD_NOTICES = [
  ENotificationKind.TemporaryLock,
  ENotificationKind.RepeatedWrongPasswords,
] as const;

/** ...an account gets at most one of them in this long. */
export const WRONG_PASSWORD_NOTICE_INTERVAL_MS = 60 * 60 * 1000;

export interface ILoginEmail {
  normalized: string;
  isValid: boolean;
  /** What the login attempt keeps: never free text that a screen would later render. */
  stored: string;
}

export const readLoginEmail = (typed: string): ILoginEmail => {
  const normalized = normalizeEmail(typed);
  const isValid = normalized.length <= EMAIL_MAX_LENGTH && isEmail(normalized);
  return { normalized, isValid, stored: isValid ? normalized : INVALID_EMAIL_MARK };
};

export interface IWorkingCompanyInput {
  employeeStatuses: EmployeeStatus[];
  /** Every company the user holds a role at, inactive ones too, ordered by code. */
  companies: IWorkingCompany[];
  defaultCompany: IWorkingCompany | null;
}

export interface IWorkingCompanyChoice {
  activeCompany: IWorkingCompany | null;
  notice: ILoginNotice | null;
}

const withoutCompany = (code: ELoginNotice): IWorkingCompanyChoice => ({
  activeCompany: null,
  notice: { code, defaultCompanyName: null },
});

/**
 * The company a login opens in (FIN-01 QT-08 b, UC 4.1 steps 5b to 5d). Someone who resigned
 * (QT-43.4: has employee records and all of them ended) gets none, even with roles left. With roles
 * at inactive companies only, the first of them by code opens, to view only (5b).
 */
export const chooseWorkingCompany = ({
  employeeStatuses,
  companies,
  defaultCompany,
}: IWorkingCompanyInput): IWorkingCompanyChoice => {
  const hasResigned =
    employeeStatuses.length > 0 &&
    employeeStatuses.every((status) => status === EmployeeStatus.RESIGNED);
  if (hasResigned) {
    return withoutCompany(ELoginNotice.Resigned);
  }
  const activeCompanies = companies.filter((company) => company.isActive);
  const [first] = activeCompanies;
  if (!first) {
    const [firstInactive] = companies;
    return firstInactive
      ? { activeCompany: firstInactive, notice: null }
      : withoutCompany(ELoginNotice.NoActiveRole);
  }
  if (!defaultCompany) {
    return { activeCompany: first, notice: null };
  }
  const usable = activeCompanies.find((company) => company.id === defaultCompany.id);
  if (usable) {
    return { activeCompany: usable, notice: null };
  }
  return {
    activeCompany: first,
    notice: {
      code: defaultCompany.isActive
        ? ELoginNotice.NoRoleAtDefaultCompany
        : ELoginNotice.DefaultCompanyInactive,
      defaultCompanyName: defaultCompany.name,
    },
  };
};

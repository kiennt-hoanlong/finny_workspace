import {
  ELoginNotice,
  EMAIL_MAX_LENGTH,
  ILoginNotice,
  IWorkingCompany,
  normalizeEmail,
} from '@finny/shared';
import { CompanyStatus, EmployeeStatus } from '@prisma/client';
import { isEmail } from 'class-validator';

/** What a login attempt stores in place of an input that is not an email (FIN-01 QT-06 b). */
export const INVALID_EMAIL_MARK = 'không hợp lệ';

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
  /** Ordered by code: the first one is the fallback. */
  activeCompanies: IWorkingCompany[];
  defaultCompany: (IWorkingCompany & { status: CompanyStatus }) | null;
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
 * (QT-43.4: has employee records and all of them ended) gets none, even with roles left.
 */
export const chooseWorkingCompany = ({
  employeeStatuses,
  activeCompanies,
  defaultCompany,
}: IWorkingCompanyInput): IWorkingCompanyChoice => {
  const hasResigned =
    employeeStatuses.length > 0 &&
    employeeStatuses.every((status) => status === EmployeeStatus.RESIGNED);
  if (hasResigned) {
    return withoutCompany(ELoginNotice.Resigned);
  }
  const [first] = activeCompanies;
  if (!first) {
    return withoutCompany(ELoginNotice.NoActiveRole);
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
      code:
        defaultCompany.status === CompanyStatus.INACTIVE
          ? ELoginNotice.DefaultCompanyInactive
          : ELoginNotice.NoRoleAtDefaultCompany,
      defaultCompanyName: defaultCompany.name,
    },
  };
};

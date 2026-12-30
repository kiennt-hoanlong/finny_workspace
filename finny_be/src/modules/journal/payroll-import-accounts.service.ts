import {
  EApiErrorCode,
  EPayrollImportAccount,
  IApiFieldError,
  PAYROLL_IMPORT_ACCOUNT_DEFAULTS,
  PAYROLL_IMPORT_ACCOUNTS,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { fieldError } from '../../common/exceptions/fields-rejected';
import { PrismaService } from '../../database/prisma.service';
import { visibleAt } from '../accounts/account.view';
import { IPostingAccount, LedgerCatalogService } from './ledger-catalog.service';
import { TPayrollAccount, TPayrollAccounts } from './payroll-import-entry.rules';

/**
 * What the form says of its eight boxes: an account id, or '' for one left empty. A box it does not
 * send is the account it starts with: the form of the release before has none of them.
 */
export type TChosenPayrollAccounts = Partial<Record<EPayrollImportAccount, string>>;

/** The account of each box, or what is wrong with each one that cannot be used. */
export type TPayrollAccountsReading =
  { accounts: TPayrollAccounts; errors: [] } | { accounts: null; errors: IApiFieldError[] };

const mapBoxes = (read: (box: EPayrollImportAccount) => TPayrollAccount): TPayrollAccounts => ({
  payableAccountId: read(EPayrollImportAccount.Payable),
  socialInsuranceAccountId: read(EPayrollImportAccount.SocialInsurance),
  healthInsuranceAccountId: read(EPayrollImportAccount.HealthInsurance),
  unemploymentInsuranceAccountId: read(EPayrollImportAccount.UnemploymentInsurance),
  unionFeeAccountId: read(EPayrollImportAccount.UnionFee),
  incomeTaxAccountId: read(EPayrollImportAccount.IncomeTax),
  advanceAccountId: read(EPayrollImportAccount.Advance),
  otherReceivableAccountId: read(EPayrollImportAccount.OtherReceivable),
});

/** "Tám ô tài khoản" of the form of an import (UC 4.16): the accounts its entries are written to. */
@Injectable()
export class PayrollImportAccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: LedgerCatalogService,
  ) {}

  async read(companyId: string, chosen: TChosenPayrollAccounts): Promise<TPayrollAccountsReading> {
    const defaultIds = await this.findDefaultIds(companyId);
    const idOf = (box: EPayrollImportAccount): string =>
      chosen[box] ?? defaultIds.get(PAYROLL_IMPORT_ACCOUNT_DEFAULTS[box]) ?? '';
    const found = await this.catalog.readAccounts(
      this.prisma,
      companyId,
      [...new Set(PAYROLL_IMPORT_ACCOUNTS.map(idOf))],
      { lock: false },
    );
    const errors = PAYROLL_IMPORT_ACCOUNTS.flatMap((box) =>
      this.findErrors(box, found.get(idOf(box)), { isChosen: chosen[box] !== undefined }),
    );
    if (errors.length > 0) {
      return { accounts: null, errors };
    }
    const accounts = mapBoxes((box) => {
      const account = found.get(idOf(box));
      if (account === undefined) {
        throw new Error(`The account of ${box} was not looked up`);
      }
      const { id, code, requiresEmployee, tracksPartner } = account;
      return { id, code, requiresEmployee, tracksPartner };
    });
    return { accounts, errors: [] };
  }

  /**
   * A box left empty, or one that starts with an account out of use: it is to be chosen (1b). One
   * chosen that was stopped or divided since the form was opened is named.
   */
  private findErrors(
    box: EPayrollImportAccount,
    account: IPostingAccount | undefined,
    { isChosen }: { isChosen: boolean },
  ): IApiFieldError[] {
    if (account?.block === null) {
      return [];
    }
    if (account === undefined || !isChosen) {
      return [fieldError(box, EApiErrorCode.FieldRequired)];
    }
    const { code, substituteCode } = account;
    const mentions = substituteCode === null ? [code] : [code, substituteCode];
    return [fieldError(box, EApiErrorCode.PayrollImportAccountUnusable, mentions)];
  }

  /** By code. */
  private async findDefaultIds(companyId: string): Promise<ReadonlyMap<string, string>> {
    const rows = await this.prisma.account.findMany({
      where: {
        AND: [
          visibleAt(companyId),
          { code: { in: Object.values(PAYROLL_IMPORT_ACCOUNT_DEFAULTS) } },
        ],
      },
      select: { id: true, code: true },
    });
    return new Map(rows.map(({ code, id }) => [code, id]));
  }
}

import { EApiErrorCode, IAccountBalanceRefusal, IAccountCatalogueUse } from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';

const conflict = (code: EApiErrorCode, message: string, mentions: string[] = []): AppException =>
  new AppException(HttpStatus.CONFLICT, code, message, { mentions });

/** 4b: the code is taken in the scope the account is added to (QT-05). */
export const accountCodeTakenError = (code: string): AppException =>
  conflict(EApiErrorCode.AccountCodeTaken, 'Account code already in use', [code]);

/** 4b1: a new shared account would have the code of a company's own account. */
export const accountCodeOwnedByCompanyError = (code: string, companyName: string): AppException =>
  conflict(EApiErrorCode.AccountCodeOwnedByCompany, 'The code is an own account of a company', [
    code,
    companyName,
  ]);

/** 4d (QT-09 b): asked first; nothing saved until "Thêm" sends it again. */
export const accountParentHasEntriesError = (parentCode: string, code: string): AppException =>
  conflict(EApiErrorCode.AccountParentHasEntries, 'The parent account has journal entries', [
    parentCode,
    code,
  ]);

/** 4e (QT-12): no regulation on accounts yet; nothing saved until a button is chosen. */
export const accountRegulationMissingError = (): AppException =>
  conflict(EApiErrorCode.AccountRegulationMissing, 'The company has no regulation on accounts');

/** 4c (QT-06). */
export const accountParentRequiredError = (): AppException =>
  conflict(EApiErrorCode.AccountParentRequired, 'An own account needs a parent account');

/** 4f (QT-05 d). */
export const accountCodePrefixError = (parentCode: string): AppException =>
  conflict(EApiErrorCode.AccountCodePrefixMismatch, 'A child code starts with its parent code', [
    parentCode,
  ]);

/** 4g (QT-06). */
export const accountSharedUnderOwnError = (parentCode: string, companyName: string): AppException =>
  conflict(EApiErrorCode.AccountSharedUnderOwn, 'A shared account cannot be under an own account', [
    parentCode,
    companyName,
  ]);

/** 3b (QT-81). */
export const accountControlLooserError = (): AppException =>
  conflict(
    EApiErrorCode.AccountControlLooserThanParent,
    'A child account cannot be looser than its parent',
  );

/** 3c (QT-81). */
export const accountPolicyChangeDeniedError = (companyName: string): AppException =>
  new AppException(
    HttpStatus.FORBIDDEN,
    EApiErrorCode.AccountPolicyChangeDenied,
    'Changing the manual control level needs the change policy permission',
    { mentions: [companyName] },
  );

/** 1a (QT-10): the books leave something on it. */
export const accountHasBalanceError = (refusal: IAccountBalanceRefusal): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.AccountHasBalance,
    'The account still has a balance',
    { details: [refusal] },
  );

/** 1c: every entry in use of the other catalogues that uses it, at once. */
export const accountUsedByCataloguesError = (
  accountCode: string,
  uses: IAccountCatalogueUse[],
): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.AccountUsedByCatalogues,
    'Entries in use of other catalogues use the account',
    { mentions: [accountCode], details: uses },
  );

/** 1b. */
export const accountHasActiveChildrenError = (): AppException =>
  conflict(EApiErrorCode.AccountHasActiveChildren, 'The account has active child accounts');

/** 2a, and UC 4.2 bước 1: an inactive account has no "Thêm tài khoản con" (issue #7 câu 5). */
export const accountParentNotActiveError = (parentCode: string): AppException =>
  conflict(EApiErrorCode.AccountParentNotActive, 'The parent account is inactive', [parentCode]);

/** The status was changed by someone else first, or the request asks for the status it has. */
export const accountStatusChangedError = (): AppException =>
  conflict(EApiErrorCode.AccountStatusChanged, 'The account is not in the expected status');

/** MSG-CHUNG-02; `change`: who, their role, when. */
export const accountChangedError = (code: string, change: string[]): AppException =>
  conflict(EApiErrorCode.AccountChanged, 'Someone else changed the account', [code, ...change]);

/** MSG-CHUNG-03; `change`: when. */
export const accountChangedByYouError = (code: string, change: string[]): AppException =>
  conflict(EApiErrorCode.AccountChangedByYou, 'You changed the account since', [code, ...change]);

/** MSG-CHUNG-10; `removal`: who, their role, when. */
export const accountRemovedError = (code: string, removal: string[]): AppException =>
  conflict(EApiErrorCode.AccountRemoved, 'The account was deleted', [code, ...removal]);

/** 3a of the deletion (QT-02). */
export const accountInUseError = (): AppException =>
  conflict(EApiErrorCode.AccountInUse, 'The account is used and cannot be deleted');

/** 6a. */
export const accountExportEmptyError = (): AppException =>
  conflict(EApiErrorCode.AccountExportEmpty, 'No account to export');

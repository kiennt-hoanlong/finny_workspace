import enAccessReview from './locales/en/access-review.json';
import enAccount from './locales/en/account.json';
import enAccountingPolicy from './locales/en/accounting-policy.json';
import enApproval from './locales/en/approval.json';
import enCashFlowMapping from './locales/en/cash-flow-mapping.json';
import enCashFlow from './locales/en/cash-flow.json';
import enCashSource from './locales/en/cash-source.json';
import enCommon from './locales/en/common.json';
import enCompany from './locales/en/company.json';
import enCurrency from './locales/en/currency.json';
import enDefaultAccount from './locales/en/default-account.json';
import enDepartment from './locales/en/department.json';
import enEmployee from './locales/en/employee.json';
import enEntryImport from './locales/en/entry-import.json';
import enExpenseItem from './locales/en/expense-item.json';
import enFiscalYear from './locales/en/fiscal-year.json';
import enJournalAmend from './locales/en/journal-amend.json';
import enJournalBook from './locales/en/journal-book.json';
import enJournal from './locales/en/journal.json';
import enLedger from './locales/en/ledger.json';
import enMisaAccount from './locales/en/misa-account.json';
import enMisaVersion from './locales/en/misa-version.json';
import enNumberingRule from './locales/en/numbering-rule.json';
import enPartner from './locales/en/partner.json';
import enPayrollImport from './locales/en/payroll-import.json';
import enPayrollRequest from './locales/en/payroll-request.json';
import enPendingApproval from './locales/en/pending-approval.json';
import enProfile from './locales/en/profile.json';
import enProject from './locales/en/project.json';
import enReconciliation from './locales/en/reconciliation.json';
import enReportLine from './locales/en/report-line.json';
import enRole from './locales/en/role.json';
import enSampleEntry from './locales/en/sample-entry.json';
import enUser from './locales/en/user.json';
import enVoucherType from './locales/en/voucher-type.json';
import viAccessReview from './locales/vi/access-review.json';
import viAccount from './locales/vi/account.json';
import viAccountingPolicy from './locales/vi/accounting-policy.json';
import viApproval from './locales/vi/approval.json';
import viCashFlowMapping from './locales/vi/cash-flow-mapping.json';
import viCashFlow from './locales/vi/cash-flow.json';
import viCashSource from './locales/vi/cash-source.json';
import viCommon from './locales/vi/common.json';
import viCompany from './locales/vi/company.json';
import viCurrency from './locales/vi/currency.json';
import viDefaultAccount from './locales/vi/default-account.json';
import viDepartment from './locales/vi/department.json';
import viEmployee from './locales/vi/employee.json';
import viEntryImport from './locales/vi/entry-import.json';
import viExpenseItem from './locales/vi/expense-item.json';
import viFiscalYear from './locales/vi/fiscal-year.json';
import viJournalAmend from './locales/vi/journal-amend.json';
import viJournalBook from './locales/vi/journal-book.json';
import viJournal from './locales/vi/journal.json';
import viLedger from './locales/vi/ledger.json';
import viMisaAccount from './locales/vi/misa-account.json';
import viMisaVersion from './locales/vi/misa-version.json';
import viNumberingRule from './locales/vi/numbering-rule.json';
import viPartner from './locales/vi/partner.json';
import viPayrollImport from './locales/vi/payroll-import.json';
import viPayrollRequest from './locales/vi/payroll-request.json';
import viPendingApproval from './locales/vi/pending-approval.json';
import viProfile from './locales/vi/profile.json';
import viProject from './locales/vi/project.json';
import viReconciliation from './locales/vi/reconciliation.json';
import viReportLine from './locales/vi/report-line.json';
import viRole from './locales/vi/role.json';
import viSampleEntry from './locales/vi/sample-entry.json';
import viUser from './locales/vi/user.json';
import viVoucherType from './locales/vi/voucher-type.json';

import type { TLocale, TLocaleResources } from './config';

export const RESOURCES: Record<TLocale, TLocaleResources> = {
  vi: {
    common: viCommon,
    partner: viPartner,
    profile: viProfile,
    user: viUser,
    company: viCompany,
    department: viDepartment,
    employee: viEmployee,
    role: viRole,
    accessReview: viAccessReview,
    account: viAccount,
    journal: viJournal,
    journalBook: viJournalBook,
    ledger: viLedger,
    reconciliation: viReconciliation,
    payrollImport: viPayrollImport,
    entryImport: viEntryImport,
    journalAmend: viJournalAmend,
    misaVersion: viMisaVersion,
    cashFlow: viCashFlow,
    fiscalYear: viFiscalYear,
    currency: viCurrency,
    cashSource: viCashSource,
    expenseItem: viExpenseItem,
    project: viProject,
    misaAccount: viMisaAccount,
    approval: viApproval,
    accountingPolicy: viAccountingPolicy,
    voucherType: viVoucherType,
    numberingRule: viNumberingRule,
    sampleEntry: viSampleEntry,
    defaultAccount: viDefaultAccount,
    reportLine: viReportLine,
    cashFlowMapping: viCashFlowMapping,
    pendingApproval: viPendingApproval,
    payrollRequest: viPayrollRequest,
  },
  en: {
    common: enCommon,
    partner: enPartner,
    profile: enProfile,
    user: enUser,
    company: enCompany,
    department: enDepartment,
    employee: enEmployee,
    role: enRole,
    accessReview: enAccessReview,
    account: enAccount,
    journal: enJournal,
    journalBook: enJournalBook,
    ledger: enLedger,
    reconciliation: enReconciliation,
    payrollImport: enPayrollImport,
    entryImport: enEntryImport,
    journalAmend: enJournalAmend,
    misaVersion: enMisaVersion,
    cashFlow: enCashFlow,
    fiscalYear: enFiscalYear,
    currency: enCurrency,
    cashSource: enCashSource,
    expenseItem: enExpenseItem,
    project: enProject,
    misaAccount: enMisaAccount,
    approval: enApproval,
    accountingPolicy: enAccountingPolicy,
    voucherType: enVoucherType,
    numberingRule: enNumberingRule,
    sampleEntry: enSampleEntry,
    defaultAccount: enDefaultAccount,
    reportLine: enReportLine,
    cashFlowMapping: enCashFlowMapping,
    pendingApproval: enPendingApproval,
    payrollRequest: enPayrollRequest,
  },
};

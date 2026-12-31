import { ITestApp } from './app';

/** The tables whose writes name the version they were made on. */
const READERS = {
  project: (app: ITestApp, id: string) =>
    app.prisma.project.findUnique({ where: { id }, select: { updatedAt: true } }),
  projectSubItem: (app: ITestApp, id: string) =>
    app.prisma.projectSubItem.findUnique({ where: { id }, select: { updatedAt: true } }),
  voucherType: (app: ITestApp, id: string) =>
    app.prisma.voucherType.findUnique({ where: { id }, select: { updatedAt: true } }),
  voucherAttachmentRule: (app: ITestApp, id: string) =>
    app.prisma.voucherAttachmentRule.findUnique({ where: { id }, select: { updatedAt: true } }),
  defaultAccount: (app: ITestApp, id: string) =>
    app.prisma.defaultAccount.findUnique({ where: { id }, select: { updatedAt: true } }),
  currency: (app: ITestApp, code: string) =>
    app.prisma.currency.findUnique({ where: { code }, select: { updatedAt: true } }),
  accountingRegulation: (app: ITestApp, id: string) =>
    app.prisma.accountingRegulation.findUnique({ where: { id }, select: { updatedAt: true } }),
  cashSource: (app: ITestApp, id: string) =>
    app.prisma.cashSource.findUnique({ where: { id }, select: { updatedAt: true } }),
  employee: (app: ITestApp, id: string) =>
    app.prisma.employee.findUnique({ where: { id }, select: { updatedAt: true } }),
} as const;

/** The version whoever reads the record now would send; any instant for a record that is gone. */
export const versionOf = async (
  app: ITestApp,
  table: keyof typeof READERS,
  id: string,
): Promise<string> => ((await READERS[table](app, id))?.updatedAt ?? new Date()).toISOString();

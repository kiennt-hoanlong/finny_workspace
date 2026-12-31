import { ITestApp } from './app';

/** Makes every write of an audit line fail, the way a broken log would (FIN-21 UC 4.1, E1). */
export const breakAuditLog = async (app: ITestApp): Promise<void> => {
  await app.prisma.$executeRaw`
    CREATE OR REPLACE FUNCTION e2e_refuse_audit_line() RETURNS trigger AS $$
    BEGIN RAISE EXCEPTION 'audit log unavailable'; END $$ LANGUAGE plpgsql`;
  await app.prisma.$executeRaw`
    CREATE TRIGGER e2e_refuse_audit_line BEFORE INSERT ON audit_logs
    FOR EACH ROW EXECUTE FUNCTION e2e_refuse_audit_line()`;
};

/** Undoes `breakAuditLog`. Safe to call when the log was not broken. */
export const repairAuditLog = async (app: ITestApp): Promise<void> => {
  await app.prisma.$executeRaw`DROP TRIGGER IF EXISTS e2e_refuse_audit_line ON audit_logs`;
  await app.prisma.$executeRaw`DROP FUNCTION IF EXISTS e2e_refuse_audit_line()`;
};

-- FIN-01 QT-10a e: an account a CEO locked in an emergency is only opened again by a signed document,
-- so the account now says which kind of lock holds it. The default is a constant, so the table is
-- not rewritten, and it stays: the previous backend, which does not know the column, keeps writing.

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "isEmergencyLocked" BOOLEAN NOT NULL DEFAULT false;

-- The accounts locked in an emergency right now. The audit line of a lock carries the very moment
-- stored on the account, and every later unlock or lock replaces that moment: equal moments mean the
-- present lock is that emergency lock. The moment is compared as the text the audit log holds (UTC,
-- to the millisecond), so neither the time zone of the connection nor a cast plays a part.
-- "updatedAt" stays: nobody edited the account, and a form open on it must still be able to save.
UPDATE "users" AS u
SET "isEmergencyLocked" = true
WHERE u."status" = 'LOCKED'
  AND EXISTS (
    SELECT 1 FROM "audit_logs" AS a
    WHERE a."objectType" = 'USER'
      AND a."objectId" = u."id"
      AND a."action" = 'EMERGENCY_LOCK'
      AND a."after" ->> 'lockedAt' = to_char(u."lockedAt", 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  );

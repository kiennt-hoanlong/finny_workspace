-- FIN-13 UC 4.17 (TASK-1426): the entries made of a catch-up file, and the file itself. Adding
-- values only, and in a migration of their own: Postgres refuses a new value in the transaction that
-- adds it, and the next one has a CHECK on it.
ALTER TYPE "JournalEntryOrigin" ADD VALUE 'ENTRY_IMPORT';
ALTER TYPE "StoredFilePurpose" ADD VALUE 'ENTRY_IMPORT';

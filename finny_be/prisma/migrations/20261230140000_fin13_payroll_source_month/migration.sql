-- FIN-13 QT-59 d (TASK-1306): what is made from the entry of a payroll import, its reversal, "Lập lại
-- bút toán đúng" or "Nhân bản", says whose pay it is as that entry does, and so does what is made
-- from it in its turn. Each keeps the salary month of the import: who may not see pay reads it as
-- "Lương tháng 07/2025", with the lines of an account in one. It is kept on the entry itself, since
-- the draft it was copied from may be deleted.
--
-- The backend before this one keeps working: it does not know the new column, which the database fills
-- in by itself (the trigger below).

-- AlterTable
ALTER TABLE "journal_entries" ADD COLUMN "payrollSourceMonth" DATE;

-- The entries made so far, from one to the next.
WITH RECURSIVE "made" ("id", "sourceId") AS (
    SELECT "id", "reversesEntryId" FROM "journal_entries" WHERE "reversesEntryId" IS NOT NULL
    UNION ALL
    SELECT "id", "copiedFromEntryId" FROM "journal_entries" WHERE "copiedFromEntryId" IS NOT NULL
), "about_pay" ("id", "month") AS (
    SELECT "entry"."id", "import"."salaryMonth"
    FROM "journal_entries" AS "entry"
    JOIN "payroll_imports" AS "import" ON "import"."id" = "entry"."payrollImportId"
    UNION
    SELECT "made"."id", "about_pay"."month"
    FROM "about_pay"
    JOIN "made" ON "made"."sourceId" = "about_pay"."id"
)
UPDATE "journal_entries" AS "entry"
SET "payrollSourceMonth" = "about_pay"."month"
FROM "about_pay"
WHERE "about_pay"."id" = "entry"."id" AND "entry"."payrollImportId" IS NULL;


-- ---------------------------------------------------------------------------------------------
-- Not expressible in schema.prisma.
-- ---------------------------------------------------------------------------------------------

-- Only what is made from another entry: the entries of an import have the month of the import.
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_payroll_source_check"
    CHECK ("payrollSourceMonth" IS NULL
        OR "reversesEntryId" IS NOT NULL
        OR "copiedFromEntryId" IS NOT NULL);

-- What is made from an entry about pay is about that pay, whether or not what writes it says so. The
-- backend of now does; the one before it, running again after a rollback, does not, and neither
-- may a way of making entries that comes later.
CREATE FUNCTION "journal_entries_pay_source"() RETURNS trigger AS $$
BEGIN
    IF NEW."payrollSourceMonth" IS NULL AND NEW."payrollImportId" IS NULL THEN
        NEW."payrollSourceMonth" := (
            SELECT max(COALESCE("source"."payrollSourceMonth", "import"."salaryMonth"))
            FROM "journal_entries" AS "source"
            LEFT JOIN "payroll_imports" AS "import" ON "import"."id" = "source"."payrollImportId"
            WHERE "source"."id" IN (NEW."reversesEntryId", NEW."copiedFromEntryId")
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "journal_entries_pay_source"
    BEFORE INSERT ON "journal_entries"
    FOR EACH ROW
    WHEN (NEW."reversesEntryId" IS NOT NULL OR NEW."copiedFromEntryId" IS NOT NULL)
    EXECUTE FUNCTION "journal_entries_pay_source"();

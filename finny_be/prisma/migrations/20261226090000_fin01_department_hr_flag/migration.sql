-- FIN-01 QT-17 h (TASK-1353): the department whose head confirms payroll account requests carries
-- a mark. The column only: no department is marked here. Hoàn Long's "Bộ phận Nhân sự" is marked
-- by the initial setup on a new database (QT-47.2 a), and by `node dist/seed-update.js` on one
-- already set up (docs/operations.md, section 13).
ALTER TABLE "departments" ADD COLUMN "isHrDepartment" BOOLEAN NOT NULL DEFAULT false;

-- At most one marked department a company: two saves at once cannot both mark one (UC 4.7, 3f).
CREATE UNIQUE INDEX "departments_one_hr_per_company_key"
  ON "departments" ("companyId") WHERE "isHrDepartment";

-- FIN-02 UC 4.15: every sub item of a project names its cost type, an expense item of level 2
-- (QT-39 d). No feature has written this table yet, so the column is required at once.
ALTER TABLE "project_sub_items" ADD COLUMN "costTypeId" TEXT NOT NULL;

CREATE INDEX "project_sub_items_costTypeId_idx" ON "project_sub_items"("costTypeId");

ALTER TABLE "project_sub_items" ADD CONSTRAINT "project_sub_items_costTypeId_fkey" FOREIGN KEY ("costTypeId") REFERENCES "expense_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

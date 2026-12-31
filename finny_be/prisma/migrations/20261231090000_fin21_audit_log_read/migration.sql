-- FIN-21 UC-02, the screen "Nhật ký truy cập": the label of the record a line is about, and one
-- index for every filter and every sorted column of the list (decided by the owner, 30/12/2026).
--
-- `objectLabel` holds the code and the name the record had when the line was written. It is
-- nullable and nothing reads it yet, so the release before this one keeps writing lines; those,
-- like every line written before, have no label. The append-only trigger is about rows, not
-- about the shape of the table, and the hash of a line does not cover this column.
ALTER TABLE "audit_logs" ADD COLUMN "objectLabel" VARCHAR(300);

-- "Từ ngày, đến ngày", and the list in the order of time.
CREATE INDEX "audit_logs_occurredAt_seq_idx" ON "audit_logs"("occurredAt", "seq");

-- "Phân hệ", "Thao tác", "Loại đối tượng", "Nguồn".
CREATE INDEX "audit_logs_module_occurredAt_idx" ON "audit_logs"("module", "occurredAt");
CREATE INDEX "audit_logs_action_occurredAt_idx" ON "audit_logs"("action", "occurredAt");
CREATE INDEX "audit_logs_objectType_occurredAt_idx" ON "audit_logs"("objectType", "occurredAt");
CREATE INDEX "audit_logs_source_occurredAt_idx" ON "audit_logs"("source", "occurredAt");

-- The list in the order of "Bản ghi bị tác động".
CREATE INDEX "audit_logs_objectLabel_seq_idx" ON "audit_logs"("objectLabel", "seq");

-- "Pháp nhân" also finds the lines about a user account that held a role there (QT-10 d).
CREATE INDEX "audit_logs_relatedCompanyIds_idx" ON "audit_logs" USING GIN ("relatedCompanyIds");

-- "Bản ghi bị tác động": part of the code or the name, whatever its case and Vietnamese marks.
-- An index on an expression is not expressible in schema.prisma, which leaves it alone.
CREATE INDEX "audit_logs_object_label_search_idx"
    ON "audit_logs" USING gin (fold_search_text("objectLabel") gin_trgm_ops);

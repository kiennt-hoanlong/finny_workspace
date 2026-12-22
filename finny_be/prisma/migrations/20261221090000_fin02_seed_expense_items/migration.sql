-- FIN-02 QT-38 d, e1 and issue #41: the two groups and two items Finny loads itself, all in use
-- from the start. CP-DUAN suggests 154 (QT-39 d). Rows already there are left as they are.
INSERT INTO "expense_items" ("id", "code", "name", "nameFold", "parentId", "level", "nature", "isSystem", "status", "updatedAt")
VALUES
  (gen_random_uuid(), 'CP', 'Chi phí dự án', 'chi phi du an', NULL, 1, 'DIRECT_SERVICE'::"ExpenseNature", true, 'ACTIVE'::"ExpenseItemStatus", CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'NS', 'Chi phí nhân sự', 'chi phi nhan su', NULL, 1, 'ADMIN'::"ExpenseNature", true, 'ACTIVE'::"ExpenseItemStatus", CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

INSERT INTO "expense_items" ("id", "code", "name", "nameFold", "parentId", "level", "nature", "suggestedAccountId", "isSystem", "status", "updatedAt")
SELECT gen_random_uuid(), 'CP-DUAN', 'Chi phí cho dự án', 'chi phi cho du an', parent."id", 2,
       'DIRECT_SERVICE'::"ExpenseNature",
       (SELECT "id" FROM "accounts" WHERE "code" = '154' AND "companyId" IS NULL),
       true, 'ACTIVE'::"ExpenseItemStatus", CURRENT_TIMESTAMP
FROM "expense_items" parent WHERE parent."code" = 'CP'
ON CONFLICT DO NOTHING;

INSERT INTO "expense_items" ("id", "code", "name", "nameFold", "parentId", "level", "nature", "isSystem", "status", "updatedAt")
SELECT gen_random_uuid(), 'LUONG', 'Lương và các khoản trích theo lương', 'luong va cac khoan trich theo luong',
       parent."id", 2, 'ADMIN'::"ExpenseNature", true, 'ACTIVE'::"ExpenseItemStatus", CURRENT_TIMESTAMP
FROM "expense_items" parent WHERE parent."code" = 'NS'
ON CONFLICT DO NOTHING;

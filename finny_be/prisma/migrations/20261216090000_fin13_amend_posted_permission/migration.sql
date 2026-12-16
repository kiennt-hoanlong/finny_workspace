-- FIN-13 QT-61: the cell "Sửa, hủy bút toán đã ghi sổ" takes the place of "Bỏ ghi sổ". Whoever holds
-- the old cell holds the new one.
--
-- First of two releases. The rows of "FIN-13.unpost" and "FIN-13.reopen" stay: the backend before
-- this one still reads them. The next release deletes them, with `EPermissionAction.Unpost`.
--
-- An empty database has no cell yet: the backend adds the catalogue when it starts.
INSERT INTO "permissions" ("code", "module", "action", "sortOrder")
SELECT 'FIN-13.amend_posted', "module", 'amend_posted', "sortOrder"
FROM "permissions"
WHERE "code" = 'FIN-13.unpost'
ON CONFLICT DO NOTHING;

INSERT INTO "role_permissions" ("role", "permissionCode", "updatedAt")
SELECT "role", 'FIN-13.amend_posted', CURRENT_TIMESTAMP
FROM "role_permissions"
WHERE "permissionCode" = 'FIN-13.unpost'
ON CONFLICT DO NOTHING;

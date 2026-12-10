-- The description of each of the nine roles, from the "Dành cho" column of FIN-01 Bảng 4.11.
-- Only roles still without one are filled: a description an administrator wrote is kept.
UPDATE "roles" AS r
SET "description" = d."description", "updatedAt" = CURRENT_TIMESTAMP
FROM (VALUES
    ('REQUESTER', 'Người lập phiếu đề nghị thu, chi'),
    ('ACCOUNTANT', 'Người làm kế toán'),
    ('CHIEF_ACCOUNTANT', 'Người đứng đầu bộ phận kế toán'),
    ('MANAGER', 'Quản lý cấp phòng ban'),
    ('CEO', 'Người điều hành pháp nhân'),
    ('COMPANY_ADMIN', 'Người quản lý tài khoản người dùng và phân quyền'),
    ('REPORT_VIEWER', 'Người chỉ xem số liệu'),
    ('CASHIER', 'Người giữ quỹ tiền mặt'),
    ('HR', 'Người lo hồ sơ nhân viên')
) AS d("code", "description")
WHERE r."code"::text = d."code" AND r."description" IS NULL;

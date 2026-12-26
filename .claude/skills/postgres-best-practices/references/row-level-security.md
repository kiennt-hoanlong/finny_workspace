# Row-level security: những chỗ hay sai

## Hiện trạng của Finny

Finny kiểm tra quyền và quyền sở hữu trong service (quy tắc ở `.claude/rules/security-backend.md`). RLS **chưa
dùng được ngay** vì:

- Backend kết nối bằng role `finny`, là **superuser**. Superuser (và role có `BYPASSRLS`) bỏ qua mọi policy,
  kể cả khi bật `FORCE ROW LEVEL SECURITY`.
- `finny` cũng là owner của mọi bảng. Owner bỏ qua policy trừ khi bảng bật `FORCE ROW LEVEL SECURITY`.

Muốn dùng RLS phải tách role trước: một role chạy migration (owner), một role ứng dụng không phải superuser,
không phải owner, không có `BYPASSRLS`, và `DATABASE_URL` của backend dùng role ứng dụng. Đây là thay đổi hạ tầng
và quyết định kiến trúc: đề xuất cho người dùng, không tự làm. RLS là lớp phòng thủ thêm, không thay việc kiểm tra
quyền trong service.

Kiểm tra role: `SELECT rolname, rolsuper, rolbypassrls FROM pg_roles;`

## Ngữ cảnh tenant với pool của Prisma

- Pool của Prisma dùng lại kết nối giữa các request. **`SET` hay `set_config(..., false)` ở mức session sẽ rò sang
  request khác** dùng lại kết nối đó.
- Đặt ngữ cảnh trong cùng transaction với query, bằng `set_config(..., true)` (tương đương `SET LOCAL`):
  ```ts
  const [, orders] = await this.prisma.$transaction([
    this.prisma.$queryRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`,
    this.prisma.order.findMany({ select: ORDER_SELECT }),
  ]);
  ```
- Trong policy dùng `current_setting('app.tenant_id', true)`: tham số `true` trả NULL khi chưa đặt thay vì báo lỗi,
  nên query quên đặt ngữ cảnh sẽ thấy 0 dòng thay vì lỗi.

## Policy

- **`USING` lọc dòng đọc được; `WITH CHECK` kiểm tra dòng được ghi.** Policy `FOR ALL` chỉ có `USING` thì dùng nó
  cho cả `WITH CHECK`, nhưng policy chỉ `FOR SELECT` không cho phép `INSERT`.
- **Các policy permissive cùng lệnh kết hợp bằng OR.** Muốn AND thì dùng `AS RESTRICTIVE`.
- **Bật RLS trước khi có policy thì role khác owner bị chặn hết** (mặc định từ chối). Tạo policy trong cùng migration.
- **Hàm `SECURITY DEFINER` chạy bằng quyền của owner**, có thể làm lộ dữ liệu tenant khác.
- **View chạy bằng quyền của owner** trừ khi tạo với `WITH (security_invoker = true)`.
- **Index cột dùng trong policy** (`tenantId`), nếu không mọi query thành Seq Scan có lọc.

```sql
ALTER TABLE "orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "orders" FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON "orders"
  USING ("tenantId" = current_setting('app.tenant_id', true))
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
```

## Kiểm thử

Test e2e chạy bằng `finny` (superuser) sẽ luôn thấy hết dữ liệu, nên test RLS phải chạy bằng role ứng dụng
(`SET ROLE app_user` trong transaction của test, hoặc kết nối riêng). Test qua bằng superuser không chứng minh gì.

## Không được nói

- Owner tuân theo RLS khi chưa bật `FORCE ROW LEVEL SECURITY`.
- `FORCE ROW LEVEL SECURITY` áp dụng cho superuser.
- `USING` một mình kiểm soát `INSERT`/`UPDATE`.
- `SET` ở mức session an toàn khi dùng pool.

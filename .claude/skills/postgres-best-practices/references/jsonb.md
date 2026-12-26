# JSONB: những chỗ hay sai

Prisma `Json` trên PostgreSQL là cột `jsonb`.

## Khi nào dùng

- Dữ liệu có cấu trúc ổn định, hay lọc hoặc sắp theo nó → **cột thật**, không phải JSON. Cột thật có kiểu, có
  ràng buộc, có thống kê cho planner, và Prisma sinh kiểu TypeScript cho nó.
- JSON hợp với dữ liệu ít khi lọc, thay đổi hình dạng (metadata, payload từ dịch vụ ngoài). Dữ liệu từ ngoài vẫn
  phải qua zod trước khi dùng.

## Toán tử và index

- **`->>` trả về TEXT.** So sánh số hay ngày phải ép kiểu: `(data->>'amount')::numeric`. So text thì `'10' < '9'`.
- **GIN không giúp `->>` so sánh bằng.** Hay lọc theo một khoá thì tạo B-tree trên biểu thức
  `((data->>'status'))` (SQL tay trong migration), hoặc tốt hơn là tách thành cột thật.
- **`jsonb_path_ops` nhỏ và nhanh hơn GIN mặc định nhưng chỉ hỗ trợ `@>`.** Toán tử kiểm tra khoá (`?`, `?|`, `?&`)
  cần opclass mặc định `jsonb_ops`.
- **Lọc theo path của Prisma** (`where: { data: { path: ['status'], equals: 'X' } }`) sinh toán tử trích xuất
  theo path, không dùng được GIN. Hay lọc như vậy thì tách cột.
- **Mảng `@>` không quan tâm thứ tự**, và chỉ số mảng trong path bắt đầu từ 0 (`'{items,1}'` là phần tử thứ hai).

## Ghi

- **`jsonb_set` không sửa tại chỗ**: Postgres ghi một phiên bản dòng mới cho cả document. Cập nhật thường xuyên
  document lớn gây bloat. Đó là dấu hiệu nên tách phần hay đổi ra cột hoặc bảng riêng.
- `jsonb_set` chỉ tạo được phần tử cuối của path; các khoá trung gian phải có sẵn.
- `Json` trong Prisma ghi đè cả giá trị; không có cập nhật một phần trừ khi dùng `$executeRaw`.

## Null

- `data->>'k'` trả SQL NULL cho cả "không có khoá" và "khoá có giá trị JSON null". Phân biệt bằng `data ? 'k'`
  rồi `data->'k' = 'null'::jsonb`.
- Prisma phân biệt hai loại null: `Prisma.DbNull` (cột NULL) và `Prisma.JsonNull` (giá trị JSON `null`). Dùng
  nhầm thì `where` không khớp dòng nào.

## PG17

Có `JSON_TABLE`, các hàm SQL/JSON (`JSON_EXISTS`, `JSON_QUERY`, `JSON_VALUE`), subscripting `data['key']`.
Không nhầm `JSON_TABLE` với `jsonb_to_recordset()` hay `jsonb_array_elements()`.

## Không được nói

- GIN tăng tốc mọi điều kiện `->>`.
- `jsonb_set` tự tạo các khoá trung gian còn thiếu.
- Path mảng đánh số từ 1.

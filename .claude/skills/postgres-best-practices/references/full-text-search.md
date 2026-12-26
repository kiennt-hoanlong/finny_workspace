# Full-text search: những chỗ hay sai

## Tiếng Việt

- **Postgres không có cấu hình text search cho tiếng Việt.** Dùng `simple` (tách từ, viết thường, không stem,
  không bỏ stop word). Cấu hình `english` sẽ stem sai và cắt mất từ.
- **Tìm không dấu** ("ha noi" ra "Hà Nội") cần chuẩn hoá cả dữ liệu lẫn từ khoá. Hai cách:
  1. Chuẩn hoá trong ứng dụng: `normalize('NFD')`, bỏ dấu kết hợp, đổi `đ/Đ` thành `d/D` (NFD không tách `đ`).
     Ghi kết quả vào một cột riêng, chuẩn hoá từ khoá theo đúng cách đó. Không cần extension. Đặt hàm chuẩn hoá
     ở `@finny/shared` để hai phía dùng chung.
  2. Extension `unaccent`. Cần migration `CREATE EXTENSION`, và `unaccent()` không phải `IMMUTABLE` nên không dùng
     thẳng được trong generated column hay index: phải bọc trong một hàm `IMMUTABLE` tự viết. Thêm extension
     cần người dùng đồng ý.
- **Gõ sai chính tả** không xử lý được bằng full-text search: cần `pg_trgm` (extension) hoặc dịch vụ tìm kiếm riêng.

## Với Prisma

- Prisma không có kiểu `tsvector`. Khai cột bằng `Unsupported("tsvector")?` để Prisma biết cột tồn tại, tạo
  generated column và GIN index bằng SQL tay trong migration, rồi kiểm tra lần `prisma migrate dev` sau không
  định xoá chúng.
- Query bằng `$queryRaw` tagged template, từ khoá truyền qua tham số, không nối chuỗi.
- Với bảng nhỏ và tìm theo tiền tố, `contains` / `startsWith` của Prisma (`ILIKE`) là đủ; đừng dựng full-text
  search khi chưa cần.

## Cách làm đúng

- **Cột `tsvector` dạng generated stored**, không tính lại `to_tsvector(...)` trong `WHERE` (làm vậy không dùng
  index). Generated column tốt hơn trigger: không có chi phí trigger, luôn khớp dữ liệu.
  ```sql
  ALTER TABLE "products" ADD COLUMN "searchVector" tsvector
    GENERATED ALWAYS AS (to_tsvector('simple', coalesce("nameNormalized", ''))) STORED;
  CREATE INDEX "products_searchVector_idx" ON "products" USING GIN ("searchVector");
  ```
- **Luôn ghi rõ cấu hình** (`'simple'`) trong DDL và query. Đừng dựa vào `default_text_search_config`, nó khác
  nhau giữa các môi trường.
- **Từ khoá người dùng gõ vào dùng `websearch_to_tsquery`**, không dùng `to_tsquery` (báo lỗi cú pháp với dấu ngoặc,
  dấu câu).
- **Tìm theo tiền tố** (autocomplete) cần `to_tsquery('simple', 'tu:*')` với từ khoá đã làm sạch; `websearch_to_tsquery`
  không hỗ trợ `:*`.
- **`phraseto_tsquery` yêu cầu các từ đứng liền nhau**; muốn "gần nhau" thì dùng toán tử `<N>`.
- **Mã, SKU, email** để ở cột riêng, so khớp chính xác hoặc tiền tố bằng B-tree, đừng đưa vào `tsvector`.

## Xếp hạng

- `ts_rank(v, q, 2)` chia cho độ dài document (sửa lệch về document dài). Cờ `32` chỉ co giãn điểm
  `rank/(rank+1)`, không chuẩn hoá theo độ dài.
- `ts_rank_cd` xét độ gần giữa các từ; không phải lúc nào cũng tốt hơn `ts_rank`.
- GIN chỉ lọc dòng khớp; `ORDER BY rank` vẫn tính trên mọi dòng khớp. Giới hạn số dòng trước khi gọi `ts_headline`
  (hàm này quét lại văn bản).

## Chẩn đoán

| Triệu chứng | Chạy | Sửa |
| --- | --- | --- |
| Không ra kết quả | `SELECT * FROM ts_debug('simple', 'Hà Nội ACME-123');` | Xem cách tách từ; chuẩn hoá dấu; tách mã ra cột riêng |
| Lỗi `syntax error in tsquery` | | Dùng `websearch_to_tsquery` cho input thô |
| `operator does not exist: tsvector @@ text` | | Bọc từ khoá bằng `websearch_to_tsquery(...)` |
| Không dùng index | `EXPLAIN ANALYZE ... WHERE "searchVector" @@ ...` | Query cột đã lưu, không gọi `to_tsvector` trong `WHERE` |

## Không được nói

- Postgres có cấu hình `vietnamese`.
- Full-text search chịu được lỗi chính tả.
- Dùng `unaccent()` trực tiếp trong index hay generated column.
- Bỏ tham số cấu hình trong ví dụ.

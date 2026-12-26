# Index: những chỗ hay sai

## Chọn loại index

- **B-tree cho `=`, `<`, `>`, `BETWEEN`, `ORDER BY`, `LIKE 'abc%'`** trên cột thường. GIN không dùng cho
  so sánh bằng trên giá trị đơn.
- **GIN** cho giá trị chứa nhiều phần tử: `jsonb` với `@>`/`?`, mảng, `tsvector`.
- **BRIN** chỉ khi thứ tự vật lý của dòng khớp với cột (bảng chỉ thêm, theo thời gian). Kiểm tra trước:
  `SELECT correlation FROM pg_stats WHERE tablename = 'x' AND attname = 'y';` gần 1 hoặc -1 mới hợp.
  `UPDATE` rải rác phá thứ tự này mà không báo gì.
- **Hash** hầu như không có lợi hơn B-tree; đừng đề xuất nếu không có số đo.

## Thiết kế

- **Index nhiều cột: cột so sánh bằng đứng trước, cột lọc khoảng hoặc sắp xếp đứng sau** (quy tắc tiền tố bên trái).
  `@@index([userId, createdAt])` phục vụ `WHERE userId = ? ORDER BY createdAt`, không phục vụ `WHERE createdAt > ?` một mình.
- **Biểu thức phải khớp đúng**: index trên `lower(email)` không giúp `email = ?` hay `upper(email)`.
- **Partial index** chỉ được dùng khi planner chứng minh được điều kiện của query bao hàm điều kiện của index.
  Viết `WHERE` của query giống hệt điều kiện của index (cùng hằng số, không qua tham số).
- **`INCLUDE` (covering index)** giúp index-only scan nhưng làm ghi chậm hơn, và vẫn phải đọc heap nếu visibility
  map chưa đánh dấu trang. Không nói `INCLUDE` loại bỏ hoàn toàn việc đọc bảng.
- **Collation/opclass phải khớp** giữa index và query, nếu không index không dùng được.
- **Bảng partition không có index toàn cục**: index nằm trên từng partition, unique phải chứa khoá partition.
- **Index thừa có giá**: mỗi index làm chậm mọi `INSERT/UPDATE`. Tìm index không ai dùng:
  `SELECT indexrelname, idx_scan FROM pg_stat_user_indexes WHERE idx_scan = 0;` (số đếm tính từ lần reset thống kê).
- Unique index là cách repo chặn trùng lặp (bắt lỗi `P2002` bằng `isUniqueViolation`), không kiểm tra trước rồi ghi.

## Index trong migration Prisma

`schema.prisma` diễn đạt được:

```prisma
@@index([userId, createdAt])
@@index([createdAt(sort: Desc)])
@@index([tags], type: Gin)          // cột mảng hoặc Json
@@unique([userId, name])
```

Không diễn đạt được trong Prisma 6 (kiểm tra lại khi nâng Prisma): partial index, expression index như
`lower(email)`. Những index này viết SQL tay trong migration (`prisma migrate dev --create-only`, sửa file rồi
mới apply). Sau đó chạy lại `prisma migrate dev --create-only` một lần nữa: nếu Prisma sinh `DROP INDEX` cho
index tay thì xoá migration rỗng/sai đó và báo cho người dùng, đừng merge.

**`CREATE INDEX` thường chặn mọi lệnh ghi vào bảng tới khi xong.** Bảng nhỏ thì không sao. Bảng lớn:

- Đổi thành `CREATE INDEX CONCURRENTLY` **trước khi merge** migration (không sửa migration đã merge).
- `CONCURRENTLY` không chạy được trong transaction block, nên để câu lệnh đó **một mình trong một file
  migration**. Kiểm tra trên stack test (`pnpm --filter finny-be test:e2e` tự áp migration) trước khi tin là chạy được.
- Giữ đúng tên Prisma đặt (`<bảng>_<cột>_idx`, như `products_createdAt_idx`) hoặc khai `map:` trong
  `@@index`, nếu không job `integration` sẽ báo lệch schema.
- Nếu `CONCURRENTLY` thất bại giữa chừng, nó để lại index `INVALID` và Prisma đánh dấu migration lỗi: các lần
  deploy sau dừng ở lỗi `P3009` cho tới khi xoá index hỏng và chạy `prisma migrate resolve`. Báo người dùng,
  không tự xử lý trên prod.
- Dựng lại index trên prod dùng `REINDEX CONCURRENTLY`, cũng không chạy trong transaction.

## Không được nói

- GIN cho so sánh bằng trên cột thường.
- `CREATE/REINDEX ... CONCURRENTLY` bên trong transaction.
- `INCLUDE` loại bỏ mọi lần đọc heap.
- Dùng BRIN mà chưa kiểm tra `correlation`.
- Bảng partition có index toàn cục.

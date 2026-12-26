# Partition bảng: những chỗ hay sai

## Có nên partition không

Thường là **chưa**. Partition chỉ đáng khi cả hai điều sau đúng:

- Bảng rất lớn (hàng chục triệu dòng trở lên) hoặc cần xoá dữ liệu cũ theo khối (retention).
- Gần như mọi query đều lọc theo khoá partition (thường là thời gian).

Query không lọc theo khoá partition thì phải quét mọi partition, chậm hơn bảng thường. Trước khi partition, thử
index đúng và xoá dữ liệu cũ theo lô.

## Với Prisma

- Prisma không mô hình hoá partition. Bảng cha và partition phải tạo bằng SQL tay trong migration, và phải kiểm
  tra `prisma migrate dev` sau đó không định tạo lại bảng (job `integration` so schema sẽ bắt lệch).
- **Unique và primary key phải chứa khoá partition**: partition theo `createdAt` thì không có `PRIMARY KEY (id)`,
  phải là `@@id([id, createdAt])`. Kéo theo: mọi `findUnique` theo `id` phải đổi, FK trỏ vào bảng này cũng phải
  chứa `createdAt`. Đây là thay đổi lớn, cần người dùng quyết định.
- Chuyển một bảng đang có dữ liệu sang partition là migration nhiều bước (tạo bảng mới, chép dữ liệu, đổi tên),
  phải theo quy tắc hai release.
- **Kiểu của điều kiện phải khớp kiểu khoá.** Prisma `DateTime` là `timestamp(3)` không múi giờ; so với literal
  `timestamptz` hay `date` có thể làm planner không loại được partition.

## Thiết kế và vận hành

- **Dữ liệu theo thời gian dùng RANGE.** HASH chia đều nhưng không bao giờ loại partition theo khoảng.
- **Không có cú pháp `DROP PARTITION`.** Dùng `ALTER TABLE ... DETACH PARTITION ... CONCURRENTLY` rồi `DROP TABLE`.
  `DETACH ... CONCURRENTLY` không chạy trong transaction block.
- **Partition DEFAULT là cái bẫy**: nó giữ cho lệnh insert không lỗi, nhưng nếu đã chứa dòng thuộc khoảng mới thì
  không tạo được partition mới cho khoảng đó. Chuyển dòng ra trước:
  ```sql
  WITH moved AS (
    DELETE FROM ONLY events_default
    WHERE "createdAt" >= '2027-01-01' AND "createdAt" < '2027-02-01'
    RETURNING *
  )
  INSERT INTO events SELECT * FROM moved;
  ```
  Thao tác trên DEFAULT dùng `ONLY` để không đụng vào partition con.
- **Gắn partition có sẵn**: thêm `CHECK` khớp khoảng (đã validate) trước khi `ATTACH PARTITION`, để Postgres không
  phải quét cả bảng khi gắn.
- **Hàng trăm partition làm chậm việc lập plan.** Giữ số partition có chủ đích, tạo trước partition cho kỳ tới
  bằng job hoặc migration.
- Index tạo trên bảng cha được tạo trên từng partition; không có index toàn cục, không có unique xuyên partition.

## Không được nói

- Có `DROP PARTITION` hay `MERGE PARTITIONS`.
- Unique toàn bảng mà không chứa khoá partition.
- Partition khi query không lọc theo một khoá ổn định.

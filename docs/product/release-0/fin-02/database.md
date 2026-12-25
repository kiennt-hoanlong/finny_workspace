# FIN-02: kế hoạch tạo database

> File này viết tay, dựng từ đặc tả FIN-02 v1.68 (các bảng dữ liệu 4.x và quy tắc QT trong thư mục này) và `finny_be/prisma/schema.prisma`. Không phải bản chép: khi chép lại đặc tả, giữ file này và soát lại theo bản mới.

Mục đích: chốt các bảng, ràng buộc và thứ tự migration của FIN-02 trước khi viết `schema.prisma`. Tên cột ở đây là tên dự kiến; tên chính thức là tên trong migration.

Mỗi bảng có mục "Dùng để làm gì" và "Dữ liệu minh họa". Dữ liệu minh họa là ví dụ đặt ra để dễ hình dung, không phải dữ liệu thật; cột khóa ngoại ghi bằng mã hoặc tên cho dễ đọc thay vì id, và chỉ hiện các cột chính.

## 1. Phạm vi

- Làm: 17 use case của Release 0 (4.1 đến 4.13, 4.15, 4.16, 4.17, 4.19).
- Không làm: 4.14 tham số thuế, bảo hiểm (Release 2, BA xác nhận 14/12/2026); 4.18 xuất Sổ Nhật ký chung (đã chuyển sang FIN-13); phần tỷ giá và ngân hàng lấy tỷ giá của 4.13 (quyết định 9: tỷ giá tính từ số tiền Việt chia số tiền ngoại tệ trên bút toán, không có danh mục tỷ giá). Use case 4.6 nối tài khoản sang MISA đã đưa trở lại Release 0 (quyết định 8, đợt 11).
- Dùng lại bảng đã có, không tạo mới:

| Bảng đã có | Dùng cho |
| --- | --- |
| `companies`, `users`, `departments`, `partners` | công ty, người khóa kỳ, người giữ quỹ, phòng ban và đối tác trong điều kiện |
| `banks` | ngân hàng của nguồn tiền |
| `stored_files` | mọi tệp đính kèm |
| `audit_logs` | nhật ký (QT-62) |
| `notification_outbox` | thông báo kiểm soát, tin Lark và email (QT-84) |
| `scheduled_jobs` | nhắc quá hạn khóa kỳ, nhắc ngày phát hành, nhắc đề nghị đang chờ |

## 2. Quy ước

Theo schema hiện có:

- Id là `String @default(uuid())`. Tên model PascalCase, tên bảng snake_case số nhiều qua `@@map`.
- Tiền: `Decimal(18,2)`. Ngày không có giờ: `@db.Date`.
- Khóa ngoại `onDelete: Restrict`. Nhờ vậy luật "đã dùng thì không xóa" (QT-02) được database chặn, kể cả khi phân hệ sau trỏ tới. Riêng dòng con của một bản ghi cha (dòng hồ sơ, dòng định khoản, hạng mục con) dùng `Cascade`.
- Mọi bảng có `createdAt`, `updatedAt`. Bảng danh mục có `status`.
- Phạm vi dùng chung hay riêng (QT-01): bảng có cả hai loại dòng dùng cột `companyId` cho phép trống; trống là dùng chung cả nhóm.
- Enum khai trong `@finny/shared` (object `as const`, tiền tố `E`) và trong Prisma, giá trị viết HOA. Trong bảng cột, phần Ghi chú nêu nghĩa tiếng Việt của từng giá trị; trong dữ liệu minh họa, cột enum ghi mã lưu trong database (ví dụ `ACTIVE`, `LOCKED`, `PENDING`) và cột có hoặc không ghi `true`, `false`. Mã là tên dự kiến, chốt khi thêm vào `@finny/shared`.
- Ràng buộc Prisma không diễn đạt được viết SQL tay trong migration: partial unique, unique coi `NULL` là trùng (`NULLS NOT DISTINCT`), `CHECK`. Sau mỗi migration có SQL tay, chạy lại `prisma migrate dev` để chắc Prisma không sinh lệnh xóa chúng.
- Repo đã có extension `unaccent` (màn hình người dùng và nhân viên dùng để tìm không phân biệt dấu); các màn hình tìm của FIN-02 dùng lại, không thêm cột tìm kiếm. Các luật "khoảng ngày không chồng nhau" kiểm trong `prisma.serializable`, không dùng exclusion constraint.

Mỗi bảng có mục "Giá trị enum" liệt kê đủ mã của từng cột enum, nghĩa tiếng Việt và giải thích.

Cách duyệt thiết kế (từ 15/12/2026): đi theo từng chức năng trong [use-cases.md](use-cases.md), lần lượt từng nhóm A, B, C… Mỗi bảng trình bày hai bước: trường cơ bản của thực thể, rồi trường thêm vì từng chức năng (ghi số chức năng). Nhóm nào duyệt xong mới ghi lại theo dạng hai bước ở mục 4.

| Nhóm chức năng | Bảng | Trạng thái |
| --- | --- | --- |
| A. Hệ thống tài khoản | `accounts` | đã duyệt 15/12/2026 |
| B. Năm tài chính và kỳ kế toán | `fiscal_years`, `accounting_periods`, `period_lock_events`, cột `companies.firstPeriodStart` | đã duyệt 15/12/2026 |
| C. Báo cáo | `report_lines`, `report_line_accounts`, `cash_flow_mappings` (bỏ bảng `report_templates`, mẫu báo cáo là enum) | đã duyệt 15/12/2026 |
| D. Chính sách kế toán | `accounting_regulations`, `replaced_files`, `accounting_policy_choices`, `company_control_settings` | đã duyệt 15/12/2026 |
| E. Chi phí, chứng từ, định khoản, lượt 1 | `expense_items`, `expense_item_documents`, `projects`, `project_sub_items` | đã duyệt 16/12/2026; còn chờ câu trả lời của BA về hạng mục con |
| E, lượt 2 | `voucher_types`, `voucher_attachment_rules`, `numbering_rules`, `sample_entries`, `sample_entry_lines`, `default_accounts` (bảng `number_sequences` chuyển sang FIN-13) | đã duyệt 16/12/2026; ô Phân hệ của loại chứng từ chờ BA |
| F. Tiền | `currencies`, `cash_sources` (bỏ `exchange_rate_banks`, `exchange_rates`, `exchange_rate_imports` theo quyết định 9) | đã trình 16/12/2026; còn chờ xác nhận hai điểm (giữ `minBalance`, `currencies` dùng mã làm khóa chính); mục 4 của hai bảng còn ở dạng cũ |
| G. Bảng tra tài khoản MISA cũ | `misa_accounts` (`misa_mapping_rules` không còn dùng ở FIN-02) | duyệt lại 23/12/2026 theo đặc tả bản `d246e9e` |
| H. Xác nhận của Tổng giám đốc | `approval_requests` | đã duyệt 16/12/2026 |

Đã tạo bảng ngày 16/12/2026: `finny_be/prisma/schema.prisma` và 11 migration `20261216090100_fin02_accounts` đến `20261216091100_fin02_misa_mapping`, mỗi đợt một migration. Các ràng buộc Prisma không diễn đạt được (unique một phần, unique coi `NULL` là trùng, `CHECK`) viết tay ở cuối từng migration. Dữ liệu nạp sẵn chưa có: làm cùng story của từng đợt. Nhóm F tạo theo đề xuất: giữ `minBalance`, `currencies` dùng mã làm khóa chính.

Thay đổi sau khi đã tạo bảng, theo câu trả lời của BA ngày 16/12/2026 (chưa có migration, làm bằng migration mới trong story của đợt đó, không sửa migration đã merge):

| Bảng | Thay đổi | Lý do | Làm ở |
| --- | --- | --- | --- |
| `project_sub_items` | thêm `expenseItemId` (FK `expense_items`, bắt buộc): loại chi phí, một hạng mục cấp 2 đang dùng; hạng mục con lấy hồ sơ bắt buộc và dấu được trừ từ đây, tính chất và tài khoản gợi ý vẫn lấy từ CP-DUAN | BA chọn cách 2 có điều chỉnh; BA sẽ sửa QT-39 d và Bảng 4.15b | story 7 |
| `voucher_types` | thêm `module` (trống được): phân hệ của Finny lấy từ danh mục phân hệ của FIN-01 (QT-29 b); loại nạp sẵn do hệ thống điền, loại tự thêm kế toán chọn | BA trả lời làm ngay ở Release 0, cả ô và bộ lọc | story 8 |
| `report_lines` | không đổi: `parentId` nạp từ cột "Chỉ tiêu cấp trên" của tệp mẫu báo cáo 8 cột; B02, B03 để trống | BA chọn cách 1 | story 10 |

## 2a. Tác nhân và bảng

Mỗi bảng có mặt vì có một tác nhân cần ghi hoặc cần đọc dữ liệu đó. Phần này đi từ tác nhân tới bảng: tác nhân nào làm việc gì thì sinh ra dữ liệu ở bảng nào. Tác nhân là người dùng gọi theo quyền trên hàng FIN-02 (QT-63), Tổng giám đốc, hệ thống, và các phân hệ khác đọc danh mục. Vai trò nạp sẵn đứng sau mỗi quyền: Kế toán có Xem, Tạo, Sửa, Xóa, Khóa kỳ, Xuất dữ liệu; Kế toán trưởng có thêm Mở lại kỳ và Đổi chính sách; Tổng giám đốc có Xem và Mở lại kỳ.

**Từ tác nhân tới bảng**

| Tác nhân | Việc làm (use case) | Dữ liệu sinh ra ở bảng |
| --- | --- | --- |
| Người có quyền Tạo, Sửa, Xóa | Khai báo danh mục: thêm; sửa, kích hoạt; ngừng dùng, dùng lại, xóa (4.2, 4.3, 4.5 đến 4.13, 4.15 đến 4.17, 4.19) | `accounts`, `fiscal_years`, `currencies`, `cash_sources`, `accounting_regulations`, `expense_items`, `expense_item_documents`, `projects`, `project_sub_items`, `voucher_types`, `voucher_attachment_rules`, `numbering_rules`, `sample_entries`, `sample_entry_lines`, `default_accounts`, `report_line_accounts`, `cash_flow_mappings`, `misa_accounts`, `misa_mapping_rules` |
| Người có quyền Đổi chính sách | Đổi lựa chọn chính sách kế toán, tham số kiểm soát, mức kiểm soát lập tay của tài khoản (4.7, 4.2) | `accounting_policy_choices`, `company_control_settings`, cột `accounts.manualControlLevel` |
| Người có quyền Khóa kỳ | Khóa kỳ (4.4) | `accounting_periods` (trạng thái, mã kiểm tra sổ), `period_lock_events` |
| Người có quyền Mở lại kỳ | Mở lại kỳ (4.4) | `accounting_periods`, `period_lock_events`; kỳ của năm đã phát hành báo cáo thì thêm `approval_requests` |
| Kế toán trưởng | Chọn kỳ đầu tiên dùng Finny (4.3) | cột `companies.firstPeriodStart` |
| Người đề nghị | Gửi và rút thay đổi phải chờ xác nhận (4.3, 4.4, 4.7, 4.16) | `approval_requests` |
| Tổng giám đốc | Xác nhận hoặc từ chối đề nghị; đổi lựa chọn của Tổng giám đốc (4.7, QT-83, QT-88) | `approval_requests` (quyết định), `company_control_settings` |
| Hệ thống | Sinh kỳ khi mở năm; ghi lịch sử khóa kỳ; giữ tệp cũ khi tệp bị thay; nhắc và cho hết hạn đề nghị | `accounting_periods`, `period_lock_events`, `replaced_files`, `approval_requests` |
| Đội phát triển | Nạp dữ liệu sẵn một lần lúc cài đặt | `accounts`, `sample_entries`, `sample_entry_lines`, `report_lines`, `report_line_accounts`, `cash_flow_mappings`, `misa_accounts`, `misa_mapping_rules`, `voucher_types` (Phiếu kế toán), `expense_items` (CP-DUAN, LUONG), `company_control_settings` |
| Người có quyền Xem, Xuất dữ liệu | Xem, tìm, xuất ra Excel (4.1 và màn hình danh sách của mọi use case) | không ghi bảng nào của FIN-02; chỉ đọc |

Mọi thay đổi ở trên còn được hệ thống ghi vào các bảng đã có: `audit_logs` (nhật ký), `notification_outbox` (thông báo kiểm soát), `scheduled_jobs` (việc chạy theo lịch).

**Từ bảng ngược về tác nhân**

Cột "Người dùng ghi" nêu quyền cần cho từng thao tác: T là Tạo, S là Sửa, X là Xóa (gồm ngừng dùng, dùng lại, xóa).

| Bảng | Người dùng ghi | Tác nhân khác ghi | Ai đọc ngoài màn hình FIN-02 |
| --- | --- | --- | --- |
| `accounts` | T thêm, S sửa, X ngừng dùng và xóa; Đổi chính sách đổi mức kiểm soát lập tay | Đội phát triển nạp sẵn | FIN-13 (bút toán), báo cáo |
| `fiscal_years` | T mở năm; S sửa, điền ngày phát hành báo cáo; X xóa | Tổng giám đốc xác nhận sửa ngày phát hành | FIN-13 |
| `accounting_periods` | Khóa kỳ; Mở lại kỳ | Hệ thống sinh kỳ khi mở năm | FIN-13 (chặn ghi sổ vào kỳ đã khóa) |
| `period_lock_events` | không ghi trực tiếp | Hệ thống ghi mỗi lần khóa, mở lại | Tổng giám đốc (thông báo kiểm soát) |
| `currencies` | T, S, X | | FIN-13, các phân hệ phiếu |
| `approval_requests` | Người đề nghị gửi, rút | Tổng giám đốc xác nhận, từ chối; hệ thống cho hết hạn | FIN-21 (màn hình xác nhận) |
| `cash_sources` | T, S, X; có hiệu lực sau khi Tổng giám đốc xác nhận | | FIN-13, các phân hệ thu chi |
| `accounting_regulations` | T, S, X | | 4.2 (căn cứ bỏ khóa ghi sổ), 4.7 |
| `replaced_files` | không ghi trực tiếp | Hệ thống ghi khi người có quyền Sửa thay tệp | báo cáo ngoại lệ |
| `accounting_policy_choices` | Đổi chính sách (bấm Áp dụng cho năm, rồi sửa từng lựa chọn) | không nạp sẵn: giá trị theo luật là hằng số, dòng chỉ có sau khi áp dụng cho năm | FIN-13 và các phân hệ tính toán |
| `company_control_settings` | Đổi chính sách (tham số kiểm soát) | Tổng giám đốc (lựa chọn của Tổng giám đốc); nạp sẵn | FIN-13, việc chạy theo lịch |
| `expense_items` | T thêm; S sửa, kích hoạt; X ngừng dùng, xóa | Hệ thống nạp CP-DUAN, LUONG | FIN-05, FIN-13 |
| `expense_item_documents` | T, S, X cùng hạng mục | | FIN-05 (từ Release 1) |
| `projects` | T, S, X (đóng dự án) | | FIN-13, các phân hệ phiếu |
| `project_sub_items` | T, S, X | | FIN-13, các phân hệ phiếu |
| `voucher_types` | T, S, X | Nạp sẵn Phiếu kế toán | FIN-13, các phân hệ phiếu |
| `voucher_attachment_rules` | T, S, X | | các phân hệ phiếu |
| `numbering_rules` | S thiết lập, đổi từ ngày; X xóa quy tắc chưa dùng | | FIN-13 |
| `sample_entries`, `sample_entry_lines` | T, S, X | Nạp sẵn 56 nghiệp vụ | FIN-13 (gợi ý định khoản) |
| `default_accounts` | T, S, X | | các phân hệ phiếu |
| `report_lines` | không ai ghi | Đội phát triển nạp sẵn | báo cáo tài chính |
| `report_line_accounts` | T, S, X | Nạp sẵn | báo cáo tài chính |
| `cash_flow_mappings` | T thêm dòng; S đổi chỉ tiêu; X xóa dòng tự thêm | Nạp sẵn 84 dòng | FIN-13 (gắn chỉ tiêu cho dòng tiền) |
| `misa_accounts` | S đổi tài khoản Finny của dòng; không thêm, không xóa (QT-27 b) | Nạp sẵn 118 dòng; FIN-13 lưu lựa chọn khi nhập (QT-30 g) | FIN-13 (nhập bút toán nhập bù) |
| `misa_mapping_rules` | không ai ghi, để trống | | code xuất MISA cũ của FIN-13 |

Cột "Ai đọc" ghi theo các quy tắc FIN-02 có nhắc tới phân hệ đọc; chưa đối chiếu với đặc tả của từng phân hệ đó.

## 3. Sơ đồ quan hệ

Chỉ vẽ quan hệ giữa các bảng. Cột của từng bảng ở mục 4. Để hình đỡ rối, không vẽ khóa ngoại tới `users` (người làm, người giữ quỹ, người xác nhận) và `stored_files` (tệp đính kèm), vì gần như bảng nào cũng có.

```mermaid
erDiagram
    companies ||--o{ accounts : "tài khoản riêng"
    accounts ||--o{ accounts : "cấp trên"
    companies ||--o{ fiscal_years : ""
    fiscal_years ||--|{ accounting_periods : ""
    accounting_periods ||--o{ period_lock_events : ""

    companies ||--o{ accounting_regulations : ""
    fiscal_years ||--o{ accounting_policy_choices : ""
    accounting_regulations ||--o{ accounting_policy_choices : "dẫn chiếu"
    accounting_regulations ||--o{ accounts : "căn cứ bỏ khóa ghi sổ"
    companies ||--o{ company_control_settings : ""
    companies ||--o{ approval_requests : ""

    accounting_regulations ||--o{ replaced_files : "tệp cũ"
    fiscal_years ||--o{ replaced_files : "tệp cũ"

    companies ||--o{ cash_sources : ""
    accounts ||--o{ cash_sources : ""
    currencies ||--o{ cash_sources : ""
    banks ||--o{ cash_sources : ""

    voucher_types ||--o{ voucher_attachment_rules : ""
    companies ||--o{ voucher_attachment_rules : "quy định riêng"
    voucher_types ||--o{ numbering_rules : ""
    companies ||--o{ numbering_rules : ""

    expense_items ||--o{ expense_items : "nhóm cha"
    expense_items ||--o{ expense_item_documents : ""
    accounts ||--o{ expense_items : "tài khoản gợi ý"
    companies ||--o{ projects : ""
    partners ||--o{ projects : "khách hàng"
    projects ||--o{ project_sub_items : ""

    voucher_types ||--o{ sample_entries : ""
    expense_items ||--o{ sample_entries : ""
    sample_entries ||--|{ sample_entry_lines : ""
    accounts ||--o{ sample_entry_lines : "Nợ, Có"
    accounts ||--o{ default_accounts : ""
    voucher_types ||--o{ default_accounts : ""
    companies ||--o{ default_accounts : "dòng riêng"

    report_lines ||--o{ report_lines : "cấp trên"
    report_lines ||--o{ report_line_accounts : ""
    accounts ||--o{ report_line_accounts : ""
    report_lines ||--o{ cash_flow_mappings : "chỉ tiêu B03"
    accounts ||--o{ cash_flow_mappings : "đối ứng"
    sample_entries ||--o{ cash_flow_mappings : ""

    accounts |o--o{ misa_accounts : "tài khoản Finny"
    users |o--o{ misa_accounts : "người sửa"
    misa_accounts ||--o{ misa_accounts : "cấp trên"
    misa_accounts ||--o{ misa_mapping_rules : "tài khoản MISA"
    accounts ||--o{ misa_mapping_rules : "tài khoản Finny"
    companies ||--o{ misa_mapping_rules : "quy tắc riêng"
    expense_items ||--o{ misa_mapping_rules : "điều kiện"
    departments ||--o{ misa_mapping_rules : "điều kiện"
    partners ||--o{ misa_mapping_rules : "điều kiện"
    currencies ||--o{ misa_mapping_rules : "điều kiện"

```

Đầu có chân chim là bảng giữ khóa ngoại. `approval_requests` trỏ tới đối tượng bị đổi qua cặp cột `targetType`, `targetKey`, và `replaced_files` qua `ownerType`, `ownerId`: đó không phải khóa ngoại thật, nên hai đường nối của `replaced_files` trong hình là quan hệ logic.

### Sơ đồ chi tiết có cột

Năm sơ đồ dưới vẽ từng bảng kèm cột, kiểu và khóa (PK là khóa chính, FK là khóa ngoại); nhãn trên đường nối là tên cột khóa ngoại. Tách theo nhóm bảng để đọc được; bảng của nhóm khác chỉ hiện `id` và `code`. Không vẽ `createdAt`, `updatedAt` và các bảng `users`, `stored_files`.

**Tài khoản, năm và kỳ, xác nhận, chính sách (đợt 1, 2, 4, 5 và bảng xác nhận của đợt 3)**

```mermaid
erDiagram
    accounts {
        text id PK
        text companyId FK
        text code
        text name
        text nameEn
        text parentId FK
        int level
        enum type
        enum balanceNature
        boolean tracksPartner
        boolean tracksForeignCurrency
        boolean requiresEmployee
        boolean requiresDepartment
        boolean requiresProject
        boolean requiresExpenseItem
        boolean requiresCashSource
        boolean isForeignMonetaryItem
        boolean postingLocked
        text unlockRegulationId FK
        enum manualControlLevel
        boolean isStandard
        enum status
        enum termSplit
        boolean balanceBySubAccount
        enum dueDateSource
    }
    fiscal_years {
        text id PK
        text companyId FK
        int year
        date startDate
        date endDate
        text taxNoticeNo
        date taxNoticeDate
        text taxNoticeFileId FK
        date fsIssuedOn
        text fsFileId FK
        enum status
    }
    accounting_periods {
        text id PK
        text fiscalYearId FK
        text companyId FK
        int number
        date startDate
        date endDate
        enum status
        boolean isPreLocked
        text lockedById FK
        timestamp lockedAt
        char(64) ledgerHash
    }
    period_lock_events {
        text id PK
        text periodId FK
        enum action
        text actorId FK
        timestamp occurredAt
        text reason
        char(64) ledgerHash
        int unclassifiedCashCount
        decimal unclassifiedCashTotal
    }
    approval_requests {
        text id PK
        text companyId FK
        enum kind
        text targetType
        text targetKey
        text reason
        text summary
        json changes
        text requesterId FK
        enum status
        text decidedById FK
        timestamp decidedAt
        text decisionNote
        timestamp lastRemindedAt
    }
    accounting_regulations {
        text id PK
        text companyId FK
        text documentNo
        date issuedOn
        date appliesFrom
        enum topic
        text content
        text signedFileId FK
    }
    replaced_files {
        text id PK
        enum ownerType
        text ownerId
        text fileId FK
        timestamp replacedAt
        text replacedById FK
    }
    accounting_policy_choices {
        text id PK
        text fiscalYearId FK
        enum policyKey
        text value
        text legalBasis
        text regulationId FK
        text reason
    }
    company_control_settings {
        text id PK
        text companyId FK
        enum key
        text value
        text updatedById FK
    }
    companies {
        text id PK
        date firstPeriodStart
    }
    companies ||--o{ accounts : "companyId"
    accounts ||--o{ accounts : "parentId"
    accounting_regulations ||--o{ accounts : "unlockRegulationId"
    companies ||--o{ fiscal_years : "companyId"
    fiscal_years ||--|{ accounting_periods : "fiscalYearId"
    accounting_periods ||--o{ period_lock_events : "periodId"
    companies ||--o{ approval_requests : "companyId"
    companies ||--o{ accounting_regulations : "companyId"
    fiscal_years ||--o{ accounting_policy_choices : "fiscalYearId"
    accounting_regulations ||--o{ accounting_policy_choices : "regulationId"
    companies ||--o{ company_control_settings : "companyId"
    accounting_regulations ||--o{ replaced_files : "ownerId"
    fiscal_years ||--o{ replaced_files : "ownerId"
```

**Tiền (loại tiền và nguồn tiền của đợt 3)**

```mermaid
erDiagram
    currencies {
        char(3) code PK
        text name
        int decimals
        boolean isBase
        enum status
    }
    cash_sources {
        text id PK
        text companyId FK
        text code
        text name
        enum kind
        text bankId FK
        text walletProvider
        text accountNumber
        text branch
        char(3) currencyCode FK
        text accountId FK
        text custodianUserId FK
        decimal minBalance
        decimal maxCashBalance
        text confirmationFileId FK
        enum status
    }
    companies {
        text id PK
        text code
    }
    banks {
        text id PK
        text code
    }
    accounts {
        text id PK
        text code
    }
    companies ||--o{ cash_sources : "companyId"
    banks ||--o{ cash_sources : "bankId"
    currencies ||--o{ cash_sources : "currencyCode"
    accounts ||--o{ cash_sources : "accountId"
```

**Chi phí, dự án, chứng từ, đánh số (đợt 6 đến 8)**

```mermaid
erDiagram
    expense_items {
        text id PK
        text code
        text name
        text nameFold
        text parentId FK
        int level
        enum nature
        enum costElement
        text suggestedAccountId FK
        text legalBasis
        text deductionCondition
        boolean isDeductible
        boolean isSystem
        enum status
    }
    expense_item_documents {
        text id PK
        text expenseItemId FK
        text name
        boolean isRequired
        int sortOrder
        enum requiredAt
    }
    projects {
        text id PK
        text companyId FK
        text code
        text name
        text customerPartnerId FK
        text managerUserId FK
        date startDate
        date endDate
        enum status
    }
    project_sub_items {
        text id PK
        text projectId FK
        text code
        text name
        text nameFold
        enum status
    }
    voucher_types {
        text id PK
        text code
        text name
        text defaultPrefix
        text tt99FormNo
        boolean isCustomForm
        enum retention
        enum defaultResetCycle
        text suggestedPattern
        int suggestedSeqLength
        boolean isDirectPosting
        boolean isSystem
        enum status
    }
    voucher_attachment_rules {
        text id PK
        text voucherTypeId FK
        text companyId FK
        boolean attachmentRequired
        text note
    }
    numbering_rules {
        text id PK
        text companyId FK
        text voucherTypeId FK
        text prefix
        text pattern
        int seqLength
        enum resetCycle
        int startNumber
        date effectiveFrom
        date effectiveTo
        enum choiceStatus
        timestamp lockedAt
    }
    companies {
        text id PK
        text code
    }
    partners {
        text id PK
        text code
    }
    accounts {
        text id PK
        text code
    }
    expense_items ||--o{ expense_items : "parentId"
    accounts ||--o{ expense_items : "suggestedAccountId"
    expense_items ||--o{ expense_item_documents : "expenseItemId"
    companies ||--o{ projects : "companyId"
    partners ||--o{ projects : "customerPartnerId"
    projects ||--o{ project_sub_items : "projectId"
    voucher_types ||--o{ voucher_attachment_rules : "voucherTypeId"
    companies ||--o{ voucher_attachment_rules : "companyId"
    voucher_types ||--o{ numbering_rules : "voucherTypeId"
    companies ||--o{ numbering_rules : "companyId"
```

**Định khoản, báo cáo (đợt 9 và 10)**

```mermaid
erDiagram
    sample_entries {
        text id PK
        text code
        text name
        text voucherTypeId FK
        text expenseItemId FK
        text description
        text keywords
        boolean isSeeded
        enum status
    }
    sample_entry_lines {
        text id PK
        text sampleEntryId FK
        int lineNo
        text debitAccountId FK
        text creditAccountId FK
        enum amountMethod
        text description
    }
    default_accounts {
        text id PK
        text companyId FK
        text voucherTypeId FK
        enum transactionKind
        enum lineRole
        enum side
        text accountId FK
        enum status
    }
    report_lines {
        text id PK
        enum template
        text code
        text name
        text parentId FK
        int sortOrder
        boolean isTotal
        text formula
        boolean isNegative
    }
    report_line_accounts {
        text id PK
        text reportLineId FK
        text accountId FK
        enum method
        text contraAccountId FK
        enum sign
        enum term
        boolean isSeeded
    }
    cash_flow_mappings {
        text id PK
        enum direction
        text contraAccountId FK
        text sampleEntryId FK
        text reportLineId FK
        boolean isExcluded
        boolean isSeeded
        text updatedById FK
    }
    companies {
        text id PK
        text code
    }
    accounts {
        text id PK
        text code
    }
    voucher_types {
        text id PK
        text code
    }
    expense_items {
        text id PK
        text code
    }
    voucher_types ||--o{ sample_entries : "voucherTypeId"
    expense_items ||--o{ sample_entries : "expenseItemId"
    sample_entries ||--|{ sample_entry_lines : "sampleEntryId"
    accounts ||--o{ sample_entry_lines : "debitAccountId, creditAccountId"
    companies ||--o{ default_accounts : "companyId"
    voucher_types ||--o{ default_accounts : "voucherTypeId"
    accounts ||--o{ default_accounts : "accountId"
    report_lines ||--o{ report_lines : "parentId"
    report_lines ||--o{ report_line_accounts : "reportLineId"
    accounts ||--o{ report_line_accounts : "accountId, contraAccountId"
    accounts ||--o{ cash_flow_mappings : "contraAccountId"
    sample_entries ||--o{ cash_flow_mappings : "sampleEntryId"
    report_lines ||--o{ cash_flow_mappings : "reportLineId"
```

**Bảng tra tài khoản MISA cũ (đợt 11)**

`misa_mapping_rules` là bảng của đặc tả cũ, để trống, chờ FIN-13 thôi đọc.

```mermaid
erDiagram
    misa_accounts {
        text id PK
        text code
        text name
        text finnyAccountId FK
        text editedById FK
        timestamp editedAt
        text parentId FK
        enum status
    }
    users {
        text id PK
        text name
    }
    misa_mapping_rules {
        text id PK
        text companyId FK
        text accountId FK
        enum transferMode
        text misaAccountId FK
        text suggestedMisaCode
        enum suggestedTransferMode
        boolean isDefault
        int priority
        text expenseItemId FK
        text departmentId FK
        text partnerId FK
        text currencyCode FK
        text conditionNote
        date effectiveFrom
        date effectiveTo
        enum choiceStatus
        text chosenById FK
        timestamp chosenAt
        timestamp firstUsedAt
    }
    companies {
        text id PK
        text code
    }
    accounts {
        text id PK
        text code
    }
    expense_items {
        text id PK
        text code
    }
    departments {
        text id PK
        text code
    }
    partners {
        text id PK
        text code
    }
    currencies {
        text code PK
    }
    accounts |o--o{ misa_accounts : "finnyAccountId"
    users |o--o{ misa_accounts : "editedById"
    misa_accounts ||--o{ misa_accounts : "parentId"
    misa_accounts ||--o{ misa_mapping_rules : "misaAccountId"
    accounts ||--o{ misa_mapping_rules : "accountId"
    companies ||--o{ misa_mapping_rules : "companyId"
    expense_items ||--o{ misa_mapping_rules : "expenseItemId"
    departments ||--o{ misa_mapping_rules : "departmentId"
    partners ||--o{ misa_mapping_rules : "partnerId"
    currencies ||--o{ misa_mapping_rules : "currencyCode"
```

## 4. Bảng theo từng đợt migration

Thiết kế cả sơ đồ một lần, nhưng tạo migration theo từng đợt: repo không cho sửa migration đã merge, và CI so schema với `schema.prisma` ở mỗi PR. Mọi bảng đều là bảng mới, nên bản backend trước đó vẫn chạy được.

Mỗi đợt là một story, đánh số theo thứ tự làm. Đợt sau chỉ phụ thuộc đợt trước, không có đợt nào chờ đợt đứng sau.

| Đợt | Story | Bảng | Phụ thuộc đợt |
| --- | --- | --- | --- |
| 1 | Hệ thống tài khoản (4.1, 4.2) | `accounts` | FIN-01 |
| 2 | Năm tài chính và kỳ (4.3) | `fiscal_years`, `companies.firstPeriodStart`, `accounting_periods` | FIN-01 |
| 3 | Loại tiền, nguồn tiền và xác nhận của Tổng giám đốc (4.13 phần loại tiền, 4.16, QT-83) | `currencies`, `approval_requests`, `cash_sources` | 1 |
| 4 | Quy chế và chính sách kế toán (4.7) | `accounting_regulations`, `replaced_files`, `accounting_policy_choices`, `company_control_settings` | 2, 3 |
| 5 | Khóa và mở lại kỳ (4.4) | `period_lock_events` | 2, 3, 4 |
| 6 | Hạng mục chi phí (4.8, 4.9) | `expense_items`, `expense_item_documents` | 1 |
| 7 | Dự án và hạng mục con (4.15) | `projects`, `project_sub_items` | 6 |
| 8 | Loại chứng từ và đánh số chứng từ (4.10, 4.17) | `voucher_types`, `voucher_attachment_rules`, `numbering_rules` | 4, 5 |
| 9 | Nghiệp vụ mẫu và tài khoản ngầm định (4.11, 4.12) | `sample_entries`, `sample_entry_lines`, `default_accounts` | 1, 6, 8 |
| 10 | Chỉ tiêu báo cáo và bảng nối lưu chuyển tiền (4.5, 4.19) | `report_lines`, `report_line_accounts`, `cash_flow_mappings` | 1, 9 |
| 11 | Bảng tra tài khoản MISA cũ (4.6) | `misa_accounts` | 1 |

### Đợt 1: hệ thống tài khoản (4.1, 4.2)

Phần nền để sổ cái bắt đầu (mốc 14/12 của BA-02).

**`accounts`** (Bảng 4.2)

Dùng để làm gì: Cây hệ thống tài khoản kế toán. Mỗi dòng là một tài khoản: tài khoản chuẩn theo Thông tư 99 (dùng chung cả nhóm) hoặc tài khoản chi tiết công ty tự mở thêm. Mọi bút toán, nguồn tiền, hạng mục chi phí, nghiệp vụ mẫu và chỉ tiêu báo cáo đều chọn tài khoản từ bảng này.

Bước 1, trường cơ bản của một tài khoản:

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `code` | text, tối đa 20, chỉ chữ số | số hiệu (QT-05) |
| `name` | text 255 | tên |
| `nameEn` | text 255, trống được | tên tiếng Anh |
| `parentId` | FK `accounts`, trống được | tài khoản cấp trên, tạo nên cây; bắt buộc với tài khoản riêng (QT-06) |
| `level` | int | cấp, hệ thống tính theo cấp trên |
| `type` | enum, 8 giá trị | `ASSET`, `LIABILITY`, `EQUITY`, `REVENUE`, `EXPENSE`, `OTHER_INCOME`, `OTHER_EXPENSE`, `RESULT` (loại tài khoản theo Thông tư 99) |
| `balanceNature` | enum | `DEBIT` (số dư bên Nợ), `CREDIT` (số dư bên Có), `BOTH` (lưỡng tính: dư Nợ hoặc dư Có theo từng đối tượng) |
| `status` | enum | `ACTIVE` (đang dùng), `INACTIVE` (ngừng dùng) |

Bước 2, trường thêm vì chức năng (số là số chức năng trong use-cases.md):

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `companyId` | FK `companies`, trống được | 1. Xem và tìm | trống: tài khoản dùng chung; có: tài khoản riêng của pháp nhân |
| `tracksPartner`, `tracksForeignCurrency`, `requiresEmployee`, `requiresDepartment`, `requiresProject`, `requiresExpenseItem`, `requiresCashSource` | boolean | 3. Thêm tài khoản con | bảy chiều theo dõi, tài khoản con thừa hưởng của cấp trên (QT-08) |
| `isForeignMonetaryItem` | boolean | 3. Thêm tài khoản con | khoản mục tiền tệ có gốc ngoại tệ |
| `isStandard` | boolean | 3. Thêm tài khoản con | tài khoản chuẩn Thông tư 99 nạp sẵn, phân biệt với tài khoản tự mở |
| `postingLocked` | boolean | 4. Sửa | khóa ghi sổ (QT-11) |
| `unlockRegulationId` | FK `accounting_regulations`, trống được | 4. Sửa | căn cứ khi bỏ khóa ghi sổ; khóa ngoại thêm ở đợt 4 |
| `manualControlLevel` | enum | 5. Đổi mức kiểm soát lập tay | `FREE` (lập tay bình thường), `SENSITIVE` (lập tay cần đính kèm tệp), `BLOCKED` (không lập tay được) (QT-81) |
| `termSplit` | enum | 14. Gắn tài khoản vào chỉ tiêu | cột Kỳ hạn của tệp: quyết định các kỳ hạn dòng gắn được chọn (Bảng 4.5 trường 6). Mặc định `NONE` |
| `balanceBySubAccount` | boolean | 14 | cột Lấy số từng tài khoản chi tiết: tài khoản lưỡng tính được chọn thêm hai cách từng tài khoản chi tiết (QT-26 b). Mặc định Không |
| `dueDateSource` | enum, trống được | FIN-13, FIN-14 | cột Nguồn ngày đến hạn; FIN-02 chỉ lưu. Trống: tài khoản không tách kỳ hạn |

Ba cột cuối thêm 25/12/2026 (US-13) bằng migration `20261225090000_fin02_account_report_attributes`. Không màn hình nào của Release 0 hiện hay sửa được; API tài khoản có trả. Tài khoản con mới thêm chép cả ba của tài khoản cấp trên. Tính chất số dư quyết định tài khoản có phải lưỡng tính không (QT-26 a), không còn danh sách số hiệu trong code.

Chức năng không cần cột riêng: 1 tìm không phân biệt dấu (dùng `unaccent`) và cột "Được hạch toán" (tính lúc đọc); 2 xuất Excel; 6 ngừng dùng, dùng lại (đổi `status`); 7 xóa (khóa ngoại `Restrict` chặn).

Ràng buộc:

- Unique `code` trong tài khoản dùng chung (partial unique, `companyId IS NULL`), và unique `(companyId, code)` trong từng công ty.
- Tài khoản dùng chung không trùng số hiệu tài khoản riêng của công ty nào (4b1): hai index trên không bắt được, kiểm trong `prisma.serializable` và có test e2e.
- `CHECK`: `code` chỉ gồm chữ số.
- Index `(parentId, companyId)`, `(companyId, status)`.
- "Được hạch toán" không lưu cột (quyết định 2). Tài khoản X được hạch toán tại công ty C khi X không có tài khoản con nào là dùng chung hoặc là riêng của C (QT-07). Tài khoản con Ngừng dùng vẫn tính: tài khoản cấp trên chỉ hạch toán lại được khi đã xóa hết tài khoản con (BA trả lời 14/12/2026). Ngoại lệ: 4111 luôn hạch toán được (QT-64). Luật này viết ở một chỗ trong service tài khoản; màn hình cây tài khoản và mọi ô chọn tài khoản gọi lại.

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `type` | `ASSET` | Tài sản | Ví dụ 111, 131 |
| `type` | `LIABILITY` | Nợ phải trả | Ví dụ 331 |
| `type` | `EQUITY` | Vốn chủ sở hữu | Ví dụ 411, 413 |
| `type` | `REVENUE` | Doanh thu | Ví dụ 511 |
| `type` | `EXPENSE` | Chi phí | Ví dụ 641, 642 |
| `type` | `OTHER_INCOME` | Thu nhập khác | Ví dụ 711 |
| `type` | `OTHER_EXPENSE` | Chi phí khác | Ví dụ 811 |
| `type` | `RESULT` | Xác định kết quả kinh doanh | Tài khoản 911 |
| `balanceNature` | `DEBIT` | Dư Nợ | Số dư bình thường nằm bên Nợ |
| `balanceNature` | `CREDIT` | Dư Có | Số dư bình thường nằm bên Có |
| `balanceNature` | `BOTH` | Lưỡng tính | Có thể dư Nợ hoặc dư Có theo từng đối tượng (131, 331, 138, 338, 333, 334, 141 và tài khoản con, trừ 1381, 1383, 3381, 3387); báo cáo phải lấy số chi tiết theo đối tượng, không bù trừ (QT-26) |
| `manualControlLevel` | `FREE` | Tự do | Bút toán lập tay ghi vào bình thường |
| `manualControlLevel` | `SENSITIVE` | Nhạy cảm | Bút toán lập tay cần đính kèm tệp; thiếu tệp vẫn ghi sổ, bút toán hiện nhãn Thiếu tệp (QT-81 d) |
| `manualControlLevel` | `BLOCKED` | Chặn | Không nhận dòng của bút toán lập tay; phải lập bằng chứng từ của phân hệ tương ứng |
| `status` | `ACTIVE` | Đang dùng | Chọn được trên chứng từ và khai báo mới |
| `status` | `INACTIVE` | Ngừng dùng | Không chọn được trên chứng từ và khai báo mới; sổ và báo cáo cũ vẫn hiện (QT-02) |
| `termSplit` | `NONE` | Không tách | Dòng gắn chỉ chọn được Không tách |
| `termSplit` | `SPLIT` | Tách | Thêm Ngắn hạn, Dài hạn. Ví dụ 131, 1282 |
| `termSplit` | `SPLIT_WITH_CASH_EQUIVALENT` | Tách, có Tương đương tiền | Thêm cả Tương đương tiền: 1281, 1288 |
| `dueDateSource` | `PAYMENT_TERM_RECEIVABLE` | Hạn thanh toán, tự tính theo số ngày Phải thu | 131 |
| `dueDateSource` | `PAYMENT_TERM_PAYABLE` | Hạn thanh toán, tự tính theo số ngày Phải trả | 331 |
| `dueDateSource` | `PAYMENT_TERM_MANUAL` | Hạn thanh toán, nhập tay | 1282, 1288, 1388, 244, 3388, 344 |
| `dueDateSource` | `ALLOCATION_SCHEDULE` | Lịch phân bổ | 242, 3387 |
| `dueDateSource` | `LOAN_REPAYMENT_SCHEDULE` | Lịch trả nợ khoản vay | 1283, 341, 3411, 3412 |
| `dueDateSource` | `TERM_DEPOSIT_LIST` | Danh sách tiền gửi có kỳ hạn | 1281 |

Dữ liệu minh họa:

| code | name | companyId | parentId | type | postingLocked | status |
| --- | --- | --- | --- | --- | --- | --- |
| 642 | Chi phí quản lý doanh nghiệp | trống | trống | EXPENSE | false | ACTIVE |
| 6421 | Chi phí nhân viên quản lý | trống | 642 | EXPENSE | false | ACTIVE |
| 13881 | Phải thu khác, chi tiết riêng | Hoàn Long | 1388 | ASSET | false | ACTIVE |
| 136 | Phải thu nội bộ | trống | trống | ASSET | true | ACTIVE |

Dữ liệu nạp: 195 tài khoản theo `finny_be/prisma/seed-data/nap-san-tai-khoan-tt99.csv` (16 cột đầu), `isStandard` bật. 1111 và 1121 được bật thêm Theo dõi nguyên tệ theo QT-08 vì cấp trên 111, 112 có bật mà tệp để Không. Sau khi chạy lệnh cập nhật dữ liệu nạp sẵn (mục 6) là 199 tài khoản.

### Đợt 2: năm tài chính và kỳ (4.3)

Bảng `accounting_periods` có sẵn các cột khóa kỳ từ đợt này; luồng khóa và mở lại kỳ làm ở đợt 5.

**`fiscal_years`** (Bảng 4.3)

Dùng để làm gì: Năm tài chính của từng công ty. Mở năm thì hệ thống sinh các kỳ tháng; mọi bút toán phải rơi vào một kỳ của một năm đã mở. Bảng cũng giữ ngày phát hành báo cáo tài chính năm, là căn cứ để biết mở lại kỳ có cần Tổng giám đốc xác nhận không.

Bước 1, trường cơ bản của một năm tài chính:

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `companyId` | FK `companies` | năm của công ty nào |
| `year` | int | năm của ngày kết thúc |
| `startDate`, `endDate` | date | ngày đầu và ngày cuối năm tài chính |
| `status` | enum | `OPEN` (đang mở), `LOCKED` (đã khóa) (QT-23) |

Bước 2, trường thêm vì chức năng:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `taxNoticeNo`, `taxNoticeDate`, `taxNoticeFileId` | text 50, date, FK `stored_files` | 8. Mở năm và sinh kỳ | thông báo cơ quan thuế |
| `fsIssuedOn`, `fsFileId` | date, FK `stored_files` | 10. Ngày phát hành báo cáo tài chính | ngày phát hành và tệp báo cáo tài chính năm (QT-87). Tệp cũ khi bị thay ghi vào `replaced_files` |

Chức năng không cần cột ở bảng này: 8 chọn kỳ đầu tiên dùng Finny (cột `companies.firstPeriodStart`); 9 sửa, xóa năm; 10 sửa ngày đã điền chờ Tổng giám đốc xác nhận (`approval_requests`, nhóm H).

Ràng buộc: unique `(companyId, year)`; `CHECK endDate > startDate`. Năm nối liền nhau, không chồng nhau: kiểm trong `prisma.serializable`. Hai ô chế độ kế toán (Thông tư 99, Thông tư 133) là hằng số, không lưu.

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `status` | `OPEN` | Đang mở | Còn ít nhất một kỳ chưa khóa |
| `status` | `LOCKED` | Đã khóa | Mọi kỳ của năm đã khóa; mở lại một kỳ thì năm về Đang mở (QT-23) |

Dữ liệu minh họa:

| companyId | year | startDate | endDate | fsIssuedOn | status |
| --- | --- | --- | --- | --- | --- |
| Hoàn Long | 2025 | 01/01/2025 | 31/12/2025 | 20/03/2026 | LOCKED |
| Hoàn Long | 2027 | 01/01/2027 | 31/12/2027 | trống | OPEN |

**`companies`** (bảng của FIN-01, thêm một cột). Quyết định 5.

Dùng để làm gì: Cho biết công ty bắt đầu có số liệu trên Finny từ kỳ nào. Các kỳ trước ngày này được tạo sẵn ở trạng thái Đã khóa và không ghi sổ được.

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `firstPeriodStart` | date, trống được | ngày đầu của kỳ đầu tiên dùng Finny (QT-14.1) |

Cột cho phép trống nên bản backend trước đó vẫn chạy được. Giá trị được ghi một lần khi mở năm tài chính đầu tiên, trong cùng transaction với việc tạo năm và sinh kỳ. Hai chỗ phải giữ cho khớp, cũng trong cùng transaction: sửa năm đầu tiên khi còn được phép đổi kỳ đầu tiên (4.3 luồng sửa) thì ghi lại cột này; xóa năm đầu tiên thì xóa trắng cột. Sau lần ghi sổ đầu tiên của công ty thì không đổi được (QT-14.1 e).

Dữ liệu minh họa:

| code | firstPeriodStart |
| --- | --- |
| Hoàn Long | 01/07/2025 |
| Mindra | 01/07/2025 |

**`accounting_periods`**

Dùng để làm gì: Kỳ kế toán theo tháng của một năm tài chính. Trạng thái của kỳ quyết định có ghi sổ được vào ngày thuộc kỳ đó không. Khi khóa, kỳ lưu mã kiểm tra sổ để phát hiện sổ bị sửa sau khi khóa.

Bước 1, trường cơ bản của một kỳ kế toán:

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `fiscalYearId` | FK `fiscal_years` | kỳ thuộc năm nào |
| `number` | int | số thứ tự từ 1 |
| `startDate`, `endDate` | date | một tháng dương lịch |
| `status` | enum | `OPEN` (đang mở), `LOCKED` (đã khóa) |

Bước 2, trường thêm vì chức năng:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `companyId` | FK `companies` | 8. Mở năm và sinh kỳ | lặp lại từ năm tài chính để tra kỳ theo công ty và ngày hạch toán |
| `isPreLocked` | boolean | 8. Mở năm và sinh kỳ | kỳ trước kỳ đầu tiên dùng Finny: khóa sẵn, không mở lại (QT-14.1 c) |
| `lockedById`, `lockedAt` | FK `users`, timestamp | 11. Khóa kỳ | xóa trắng khi mở lại (chức năng 12) |
| `ledgerHash` | char(64), trống được | 11. Khóa kỳ; 13. Kiểm tra sổ | mã kiểm tra sổ của lần khóa hiện tại (QT-22) |

Ràng buộc: unique `(fiscalYearId, number)`; unique `(companyId, startDate)`. Khóa và mở lại dùng `updateMany` có điều kiện trên `status`, để hai lệnh cùng lúc chỉ một lệnh thành công.

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `status` | `OPEN` | Đang mở | Ghi sổ được vào ngày thuộc kỳ |
| `status` | `LOCKED` | Đã khóa | Chặn lập, ghi sổ, sửa, hủy và đảo bút toán có ngày hạch toán thuộc kỳ |

Dữ liệu minh họa:

| companyId | năm | number | startDate | status | isPreLocked | lockedAt | ledgerHash |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Hoàn Long | 2025 | 6 | 01/06/2025 | LOCKED | true | trống | trống |
| Hoàn Long | 2025 | 7 | 01/07/2025 | OPEN | false | trống | trống |
| Hoàn Long | 2027 | 12 | 01/12/2027 | LOCKED | false | 15/01/2028 | 9f2c…a41e |

### Đợt 3: loại tiền, nguồn tiền và xác nhận của Tổng giám đốc (4.13 phần loại tiền, 4.16, QT-83)

Ba phần ghép một đợt (chốt 16/12/2026): sau khi bỏ phần tỷ giá, loại tiền chỉ còn một bảng nên đi cùng nơi dùng nó đầu tiên là nguồn tiền. Phần tỷ giá và ngân hàng lấy tỷ giá của use case 4.13 không làm (quyết định 9).

**`currencies`** (Bảng 4.13a). Dùng chung cả nhóm.

Dùng để làm gì: Danh mục loại tiền công ty giao dịch. Nguồn tiền và dòng bút toán ngoại tệ chọn loại tiền từ đây; số chữ số thập phân quyết định cách làm tròn.

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `code` | char(3), khóa chính | 3 chữ in hoa (QT-52) |
| `name` | text 100 |  |
| `decimals` | int, 0 đến 4 | khóa khi loại tiền đã được dùng |
| `isBase` | boolean | đồng tiền hạch toán, chỉ VND |
| `status` | enum | `ACTIVE` (đang dùng), `INACTIVE` (ngừng dùng) |

Ràng buộc: partial unique để chỉ một dòng `isBase`. `CHECK` mã gồm 3 chữ in hoa. Dữ liệu nạp: VND.

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `status` | `ACTIVE` | Đang dùng | Chọn được trên chứng từ và khai báo mới |
| `status` | `INACTIVE` | Ngừng dùng | Không chọn được trên chứng từ và khai báo mới; sổ và báo cáo cũ vẫn hiện (QT-02) |

Dữ liệu minh họa:

| code | name | decimals | isBase | status |
| --- | --- | --- | --- | --- |
| VND | Đồng Việt Nam | 0 | true | ACTIVE |
| USD | Đô la Mỹ | 2 | false | ACTIVE |

Bảng xác nhận đi cùng nguồn tiền vì nguồn tiền là nơi đầu tiên dùng nó. Các đợt 4 và 5 dùng lại bảng này.

**`approval_requests`** (QT-83): yêu cầu chờ Tổng giám đốc xác nhận. Quyết định 1.

Dùng để làm gì: Hàng đợi các thay đổi phải chờ Tổng giám đốc xác nhận mới có hiệu lực. Màn hình "Xác nhận của Tổng giám đốc" ở FIN-21 đọc bảng này; job nhắc lại cũng dựa vào nó. Trong lúc chờ, giá trị cũ vẫn được dùng.

Bước 1, trường cơ bản của một yêu cầu xác nhận (FIN-21 Bảng 4.9b):

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `companyId` | FK `companies`, trống được | trống: việc dùng chung cả nhóm |
| `kind` | enum | loại đề nghị, 7 giá trị: `CASH_SOURCE_CREATE`, `CASH_SOURCE_CUSTODIAN_CHANGE`, `CASH_SOURCE_DEACTIVATE`, `CASH_SOURCE_REACTIVATE`, `CONTROL_SETTING_CHANGE`, `PERIOD_REOPEN`, `FS_ISSUE_DATE_CHANGE` |
| `summary` | text | một dòng mô tả đổi gì, từ giá trị nào sang giá trị nào; hiện trong danh sách và tin Lark |
| `requesterId` | FK `users` | người đề nghị; thời điểm đề nghị là `createdAt` |
| `status` | enum | `PENDING` (đang chờ), `APPROVED` (đã xác nhận), `REJECTED` (bị từ chối), `WITHDRAWN` (người đề nghị rút), `EXPIRED` (hết hiệu lực) |
| `decidedById`, `decidedAt` | FK `users`, timestamp, trống được | người quyết định, luôn khác người đề nghị (QT-83 d) |
| `decisionNote` | text, trống được | ý kiến của người quyết định; bắt buộc khi từ chối |

Bước 2, trường thêm vì chức năng:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `targetType`, `targetKey` | text | 41. Xác nhận, từ chối, rút | đối tượng bị đổi và khóa của nó; để mở bản ghi đích và khóa nó trong lúc chờ |
| `changes` | Json | 41 | danh sách trường, giá trị cũ, giá trị mới; áp vào bản ghi đích khi xác nhận. Giữ Json, không tách bảng con (chốt 16/12/2026) |
| `reason` | text | 19. Đổi tham số kiểm soát; 12. Mở lại kỳ | lý do của người đề nghị |
| `evidenceFileIds` | mảng text | 41 | id các tệp căn cứ người đề nghị đính khi gửi (FIN-21 Bảng 4.9b trường 9); cột mảng, không có bảng con (chốt 16/12/2026) |
| `lastRemindedAt` | timestamp, trống được | 41, hệ thống nhắc | nhắc lại theo "Số ngày nhắc lại" |

Người quyết định (Tổng giám đốc của công ty, của Hoàn Long với việc dùng chung, hoặc của công ty kia khi người đề nghị là Tổng giám đốc) tính lúc đọc theo FIN-21 QT-36.1, QT-36.3. Story 4 làm cả gửi, rút, xác nhận, từ chối và nhắc lại cho bảy loại yêu cầu của FIN-02, theo use case 4.9 của FIN-21.

Ràng buộc: partial unique `(kind, targetType, targetKey)` khi `status` là Chờ xác nhận, để một đối tượng chỉ có một đề nghị đang chờ. `CHECK decidedById <> requesterId`. Index `(status, createdAt)`, `(companyId, status)`.

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `kind` | `CASH_SOURCE_CREATE` | Thêm nguồn tiền | Nguồn tiền mới chỉ dùng được sau khi xác nhận (QT-59) |
| `kind` | `CASH_SOURCE_CUSTODIAN_CHANGE` | Đổi người giữ quỹ | Người giữ quỹ mới có hiệu lực sau khi xác nhận (QT-80) |
| `kind` | `CASH_SOURCE_DEACTIVATE` | Ngừng dùng nguồn tiền | Chỉ gửi được khi số dư trên sổ bằng 0 |
| `kind` | `CASH_SOURCE_REACTIVATE` | Dùng lại nguồn tiền |  |
| `kind` | `CONTROL_SETTING_CHANGE` | Đổi tham số kiểm soát | Chỉ phát sinh khi đang bật "Tổng giám đốc xác nhận khi đổi ngưỡng" (QT-88) |
| `kind` | `PERIOD_REOPEN` | Mở lại kỳ | Chỉ phát sinh khi năm đã phát hành báo cáo tài chính và người mở không phải Tổng giám đốc (QT-20.2) |
| `kind` | `FS_ISSUE_DATE_CHANGE` | Sửa ngày phát hành báo cáo tài chính | Sửa ngày đã điền hoặc thay tệp đã nộp (QT-87) |
| `status` | `PENDING` | Chờ xác nhận | Đang chờ; giá trị cũ vẫn được dùng, mục đang chờ không sửa được |
| `status` | `APPROVED` | Đã xác nhận | Giá trị mới có hiệu lực từ lúc xác nhận |
| `status` | `REJECTED` | Từ chối | Giá trị mới không bao giờ có hiệu lực |
| `status` | `WITHDRAWN` | Đã rút | Người đề nghị rút trước khi có quyết định |
| `status` | `EXPIRED` | Hết hiệu lực | Đề nghị mở lại kỳ bị vô hiệu vì kỳ sau đó đã được khóa (QT-20.3); đề nghị đổi người giữ quỹ bị vô hiệu vì đề nghị ngừng dùng của cùng nguồn tiền vừa được xác nhận (QT-59 n) |

Dữ liệu minh họa:

| companyId | kind | targetKey | summary | requesterId | status |
| --- | --- | --- | --- | --- | --- |
| Hoàn Long | CASH_SOURCE_CREATE | VCB-HL | Thêm nguồn tiền VCB-HL | Kế toán trưởng | PENDING |
| Hoàn Long | CONTROL_SETTING_CHANGE | PERIOD_LOCK_DEADLINE_DAY | Đổi Hạn khóa kỳ từ 20 thành 15 | Kế toán trưởng | APPROVED |
| Mindra | PERIOD_REOPEN | kỳ 12/2027 | Mở lại kỳ 12/2027 | Kế toán trưởng | WITHDRAWN |

**`cash_sources`** (Bảng 4.16)

Dùng để làm gì: Quỹ tiền mặt, tài khoản ngân hàng và ví điện tử của từng công ty. Dòng bút toán vào tài khoản 111, 112 phải chọn một nguồn tiền, nhờ đó biết tiền nằm ở quỹ hay tài khoản nào và ai giữ quỹ.

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `companyId`, `code`, `name` | FK, text 30, text 200 | |
| `kind` | enum | `CASH` (quỹ tiền mặt), `BANK` (tài khoản ngân hàng), `E_WALLET` (ví điện tử) |
| `bankId`, `walletProvider`, `accountNumber`, `branch` | | theo loại nguồn. Quyết định 3 về mã hóa số tài khoản |
| `currencyCode`, `accountId` | FK | tài khoản kế toán thuộc nhóm 111, 112 (QT-60) |
| `custodianUserId` | FK `users` | người giữ quỹ (QT-80) |
| `minBalance`, `maxCashBalance` | Decimal(18,2) | |
| `confirmationFileId` | FK `stored_files` | |
| `status` | enum | `PENDING` (chờ Tổng giám đốc xác nhận), `ACTIVE` (đang dùng), `INACTIVE` (ngừng dùng) |

Ràng buộc: unique `(companyId, code)`; partial unique `(companyId, accountNumber)` khi có số tài khoản (3k). Việc tạo, đổi người giữ quỹ, ngừng dùng, dùng lại đi qua `approval_requests`.

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `kind` | `CASH` | Tiền mặt | Quỹ tiền mặt; bắt buộc có mức tồn quỹ tối đa |
| `kind` | `BANK` | Ngân hàng | Tài khoản ngân hàng; cần ngân hàng và số tài khoản |
| `kind` | `E_WALLET` | Ví điện tử | Cần nhà cung cấp ví |
| `status` | `PENDING` | Chờ xác nhận | Mới tạo, chờ Tổng giám đốc; chưa chọn được trên bút toán |
| `status` | `ACTIVE` | Đang dùng | Chọn được trên dòng bút toán vào 111, 112 |
| `status` | `INACTIVE` | Ngừng dùng | Không chọn được trên chứng từ mới |

Dữ liệu minh họa:

| companyId | code | name | kind | bankId | accountNumber | currencyCode | accountId | custodianUserId | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hoàn Long | TM-HL | Quỹ tiền mặt Hoàn Long | CASH | trống | trống | VND | 1111 | Kế toán trưởng | ACTIVE |
| Hoàn Long | VCB-HL | Vietcombank Hoàn Long | BANK | Vietcombank | 0011004123456 | VND | 1121 | Kế toán trưởng | PENDING |

### Đợt 4: quy chế và chính sách kế toán (4.7)

Đợt này cũng thêm khóa ngoại `accounts.unlockRegulationId` trỏ tới `accounting_regulations`.

**`accounting_regulations`** (Bảng 4.7a)

Dùng để làm gì: Các quy chế hạch toán kế toán công ty đã ban hành. Là căn cứ bắt buộc khi chọn chính sách khác giá trị theo luật, khi bỏ khóa ghi sổ một tài khoản, khi mở tài khoản ngoài Thông tư 99 hoặc dùng mẫu chứng từ tự thiết kế.

Bước 1, trường cơ bản của một quy chế:

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `companyId` | FK `companies` | quy chế của công ty nào |
| `documentNo` | text 50 | số văn bản |
| `issuedOn` | date | ngày ban hành, không sau hôm nay |
| `appliesFrom` | date | áp dụng từ |
| `topic` | enum | chủ đề: `VOUCHER` (chứng từ), `ACCOUNT` (tài khoản), `LEDGER` (sổ kế toán), `EXCHANGE_RATE` (tỷ giá), `PROVISION` (dự phòng), `OTHER` (khác) |
| `content` | text | nội dung lựa chọn và lý do |

Bước 2, trường thêm vì chức năng:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `signedFileId` | FK `stored_files`, trống được | 17. Khai báo quy chế | tệp văn bản đã ký; thiếu thì hiện nhãn Thiếu tệp |

Chức năng không cần cột riêng: 17 khóa số văn bản, chủ đề, ngày áp dụng khi quy chế đang được dẫn chiếu (xem có lựa chọn chính sách nào trỏ tới); 17 danh sách lựa chọn và tài khoản đang dẫn chiếu (đọc ngược từ `accounting_policy_choices`, `accounts.unlockRegulationId`); chức năng 3, 4 của nhóm A chỉ đọc bảng này theo `topic`.

Ràng buộc: unique `(companyId, documentNo)` (QT-34). `CHECK appliesFrom >= issuedOn`.

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `topic` | `VOUCHER` | Chứng từ | Căn cứ cho loại chứng từ dùng mẫu tự thiết kế (QT-45) |
| `topic` | `ACCOUNT` | Tài khoản | Căn cứ mở tài khoản ngoài Thông tư 99 và bỏ khóa ghi sổ (QT-12, QT-11) |
| `topic` | `LEDGER` | Sổ kế toán |  |
| `topic` | `EXCHANGE_RATE` | Tỷ giá |  |
| `topic` | `PROVISION` | Dự phòng |  |
| `topic` | `OTHER` | Khác |  |

Dữ liệu minh họa:

| companyId | documentNo | issuedOn | appliesFrom | topic | signedFileId |
| --- | --- | --- | --- | --- | --- |
| Hoàn Long | 01/2027/QC-HL | 02/01/2027 | 02/01/2027 | ACCOUNT | tệp bản đã ký |
| Hoàn Long | 02/2027/QC-HL | 05/01/2027 | 05/01/2027 | VOUCHER | trống (hiện nhãn Thiếu tệp) |

**`replaced_files`**: tệp cũ đã bị thay, giữ nhãn Đã thay và vẫn tải được. Dùng chung cho mọi nơi đặc tả yêu cầu giữ tệp cũ: tệp bản đã ký của quy chế (4.7) và tệp báo cáo tài chính năm đã nộp (QT-87 c).

Dùng để làm gì: Giữ lại tệp cũ mỗi khi một tệp quan trọng bị thay, để người kiểm tra xem lại được đúng bản đã dùng làm căn cứ trước đó.

Bước 1, trường cơ bản của một tệp cũ:

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `fileId` | FK `stored_files` | tệp đã bị thay |
| `replacedAt` | timestamp | lúc bị thay |
| `replacedById` | FK `users` | người thay |

Bước 2, trường thêm vì chức năng:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `ownerType` | enum | 17. Khai báo quy chế; 10. Ngày phát hành báo cáo tài chính | tệp cũ thuộc loại bản ghi nào: `REGULATION` (tệp của quy chế), `FISCAL_YEAR` (tệp báo cáo tài chính năm) |
| `ownerId` | text | 17; 10 | id của bản ghi chủ; không có khóa ngoại, kiểm trong service (chốt 15/12/2026) |

Yêu cầu của đặc tả: tệp cũ giữ lại với nhãn Đã thay (4.7 bước 3, QT-87 c). Đã cân nhắc bỏ bảng này bằng một cột `replacesFileId` trên `stored_files` hoặc đọc từ `audit_logs`; giữ bảng riêng.

Ràng buộc: index `(ownerType, ownerId, replacedAt)`. Chỉ ghi thêm.

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `ownerType` | `REGULATION` | Quy chế | Tệp bản đã ký của một quy chế đang được dẫn chiếu |
| `ownerType` | `FISCAL_YEAR` | Năm tài chính | Tệp báo cáo tài chính năm đã nộp (QT-87 c) |

Dữ liệu minh họa:

| ownerType | ownerId | fileId | replacedAt | replacedById |
| --- | --- | --- | --- | --- |
| REGULATION | 01/2027/QC-HL | bản ký ngày 02/01/2027 | 10/06/2027 | Kế toán trưởng |
| FISCAL_YEAR | Hoàn Long, 2026 | báo cáo tài chính bản nộp lần đầu | 05/04/2027 | Kế toán trưởng |

**`accounting_policy_choices`** (Bảng 4.7b)

Dùng để làm gì: Giá trị công ty đã chọn cho từng điểm chính sách kế toán mà pháp luật cho tự chọn, theo từng năm tài chính. Các phân hệ tài sản, công cụ dụng cụ, chi phí và tỷ giá đọc bảng này để biết cách tính trong năm của chứng từ.

Bước 1, trường cơ bản của một lựa chọn chính sách:

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `fiscalYearId` | FK `fiscal_years` | lựa chọn của năm nào; năm đã thuộc một công ty nên không lặp `companyId` (chốt 15/12/2026) |
| `policyKey` | enum | mã ngắn của lựa chọn, ví dụ `FIXED_ASSET_THRESHOLD`; danh sách mã, tên hiển thị và giá trị theo luật là hằng số trong `@finny/shared`, không phải bảng |
| `value` | text | giá trị đang chọn |

Bước 2, trường thêm vì chức năng:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `legalBasis` | text | 18. Đổi lựa chọn chính sách | căn cứ pháp lý, bắt buộc (QT-35 b) |
| `regulationId` | FK `accounting_regulations`, trống được | 18 | quy chế dẫn chiếu; bắt buộc khi giá trị khác giá trị theo luật |
| `reason` | text, trống được | 18 | lý do khi khác giá trị theo luật (QT-35 e) |

Chức năng không cần cột riêng: 18 giá trị đề xuất khi năm chưa áp dụng (lấy của năm trước hoặc theo luật, tính lúc đọc); 18 đánh dấu đã khóa khi năm có bút toán ghi sổ (hỏi FIN-13). Bảng không nạp sẵn: dòng chỉ có sau khi bấm "Áp dụng cho năm".

Ràng buộc: unique `(fiscalYearId, policyKey)`. Lấy công ty qua năm tài chính.

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `policyKey` | `ACTUAL_EXCHANGE_RATE` | Tỷ giá giao dịch thực tế | Nạp sẵn: tỷ giá do hệ thống tính từ nguyên tệ và tiền Việt trên dòng bút toán (QT-54 j); không đổi được (issue #26) |
| `policyKey` | `SETTLEMENT_RATE` | Tỷ giá ghi sổ khi thu nợ, trả nợ | Nạp sẵn: đích danh từng khoản |
| `policyKey` | `CASH_CREDIT_RATE` | Tỷ giá ghi sổ bên Có tài khoản tiền | Nạp sẵn: bình quân gia quyền di động |
| `policyKey` | `GOODS_WITHOUT_INVOICE` | Hàng về chưa có hóa đơn | Nạp sẵn: hàng đã nhận chưa có hóa đơn ghi Có 335, áp cho mọi chi phí, công cụ, tài sản, theo giá chưa thuế; đặc tả bản 31d385b không có dòng này, BA giữ lại ở issue #28; kiểu chữ |
| `policyKey` | `FIXED_ASSET_THRESHOLD` | Ngưỡng ghi nhận tài sản cố định | Nạp sẵn: 30000000; chỉ lưu số tiền, số nguyên lớn hơn 0 (issue #26) |
| `policyKey` | `TOOL_ALLOCATION_MAX_MONTHS` | Số tháng phân bổ công cụ dụng cụ tối đa | Nạp sẵn: 36; số nguyên từ 1 đến 36 (issue #26) |
| `policyKey` | `TOOL_EXPENSE_AT_ONCE` | Công cụ dụng cụ ghi một lần | Nạp sẵn: khi thời gian sử dụng không quá 12 tháng |
| `policyKey` | `PREPAID_ALLOCATION_METHOD` | Cách phân bổ chi phí chờ phân bổ (242) | Nạp sẵn: đường thẳng theo thời gian sử dụng |
| `policyKey` | `TOOL_SALE_UNALLOCATED` | Bán công cụ dụng cụ chưa phân bổ hết | Nạp sẵn: chuyển phần chưa phân bổ về 153 rồi ghi giá vốn 632 |
| `policyKey` | `SERVICE_COST_FLOW` | Luồng chi phí dịch vụ | Nạp sẵn: 621, 622, 627 về 154 rồi 632 |
| `policyKey` | `CASH_FLOW_METHOD` | Phương pháp lập báo cáo lưu chuyển tiền tệ | Trực tiếp; không đổi được (QT-91 f) |

Dữ liệu minh họa:

| companyId | năm | policyKey | value | regulationId | reason |
| --- | --- | --- | --- | --- | --- |
| Hoàn Long | 2027 | FIXED_ASSET_THRESHOLD | 30000000 | trống | trống |
| Mindra | 2027 | TOOL_ALLOCATION_MAX_MONTHS | 24 | 03/2027/QC-MDR | Công cụ của Mindra dùng không quá 2 năm |

**`company_control_settings`** (Bảng 4.7d, 4.7e)

Dùng để làm gì: Các con số và công tắc kiểm soát của từng công ty: tham số kiểm soát do Kế toán trưởng phụ trách và lựa chọn của Tổng giám đốc. Job nhắc hạn khóa kỳ, nhắc ngày phát hành và luồng xác nhận đọc bảng này.

Bước 1, trường cơ bản của một tham số:

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `companyId` | FK `companies` | mỗi công ty một giá trị, dùng cho mọi năm |
| `key` | enum | tham số kiểm soát (`PERIOD_LOCK_DEADLINE_DAY`, `FS_ISSUE_DEADLINE_DAYS`) hoặc lựa chọn của Tổng giám đốc (`CEO_CONFIRMS_THRESHOLD_CHANGE`, `REMINDER_INTERVAL_DAYS`) |
| `value` | text | giá trị đang dùng |

Bước 2, trường thêm vì chức năng:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `updatedById` | FK `users` | 19. Đổi tham số kiểm soát; 20. Đổi lựa chọn của Tổng giám đốc | người đổi gần nhất |

Chức năng không cần cột riêng: 19 giá trị chờ xác nhận (`approval_requests`); 19 lý do đổi (ghi vào `audit_logs` cùng giá trị cũ và mới, và vào đề nghị khi phải chờ xác nhận); cột người phụ trách và việc chỉ Tổng giám đốc đổi được (cố định theo mã, kiểm trong code). Công ty chưa có dòng thì code trả giá trị nạp sẵn.

Ràng buộc: unique `(companyId, key)`. Giá trị đang chờ xác nhận nằm trong `approval_requests`, không nằm ở bảng này.

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `key` | `PERIOD_LOCK_DEADLINE_DAY` | Hạn khóa kỳ | Ngày của tháng sau, từ 1 đến 28, nạp sẵn 20. Kế toán trưởng phụ trách |
| `key` | `FS_ISSUE_DEADLINE_DAYS` | Hạn điền ngày phát hành báo cáo tài chính năm | Số ngày sau ngày kết thúc năm, nạp sẵn 90. Kế toán trưởng phụ trách |
| `key` | `CEO_CONFIRMS_THRESHOLD_CHANGE` | Tổng giám đốc xác nhận khi đổi ngưỡng | Bật hoặc Tắt, nạp sẵn Bật. Chỉ Tổng giám đốc đổi (QT-88) |
| `key` | `REMINDER_INTERVAL_DAYS` | Số ngày nhắc lại | Từ 1 đến 30, nạp sẵn 5. Chỉ Tổng giám đốc đổi |

Dữ liệu minh họa:

| companyId | key | value | updatedById |
| --- | --- | --- | --- |
| Hoàn Long | PERIOD_LOCK_DEADLINE_DAY | 20 | Kế toán trưởng |
| Hoàn Long | FS_ISSUE_DEADLINE_DAYS | 90 | Kế toán trưởng |
| Hoàn Long | CEO_CONFIRMS_THRESHOLD_CHANGE | true | Tổng giám đốc |
| Hoàn Long | REMINDER_INTERVAL_DAYS | 5 | Tổng giám đốc |

Dữ liệu nạp: hai lựa chọn của Tổng giám đốc cho mỗi công ty (Bật, 5 ngày).

### Đợt 5: khóa và mở lại kỳ (4.4)

Dùng các cột khóa kỳ của `accounting_periods` (đợt 2), tham số hạn khóa kỳ (đợt 4) và bảng xác nhận (đợt 3).

**`period_lock_events`** (lịch sử khóa kỳ, QT-21)

Dùng để làm gì: Lịch sử khóa và mở lại của từng kỳ, chỉ ghi thêm. Màn hình "Lịch sử" đọc bảng này; so mã kiểm tra sổ giữa hai lần khóa cho biết sổ có thay đổi ở giữa không.

Bước 1, trường cơ bản của một sự kiện khóa hoặc mở lại kỳ:

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `periodId` | FK `accounting_periods` | sự kiện của kỳ nào |
| `action` | enum | `LOCK` (khóa kỳ), `REOPEN` (mở lại kỳ), `REBASELINE` (lấy mốc mã kiểm tra sổ mới sau sự cố; dùng từ khi có FIN-13, FIN-21) |
| `actorId` | FK `users` | người làm |
| `occurredAt` | timestamp | lúc nào |

Bước 2, trường thêm vì chức năng:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `ledgerHash` | char(64), trống được | 11. Khóa kỳ | mã kiểm tra sổ của từng lần khóa, để so giữa hai lần khóa |
| `unclassifiedCashCount`, `unclassifiedCashTotal` | int, Decimal(18,2) | 11. Khóa kỳ | số dòng tiền Chưa phân loại lúc khóa và tổng tiền (QT-92 d); bằng 0 cho tới khi FIN-13 có dòng tiền |
| `reason` | text, tối đa 1.000 | 12. Mở lại kỳ | bắt buộc khi mở lại kỳ |

Ràng buộc: chỉ ghi thêm, không sửa, không xóa. Index `(periodId, occurredAt)`.

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `action` | `LOCK` | Khóa kỳ | Một lần khóa, kèm mã kiểm tra sổ tính lúc khóa |
| `action` | `REOPEN` | Mở lại kỳ | Một lần mở lại, kèm lý do |
| `action` | `REBASELINE` | Lấy mốc mới sau sự cố | Ghi mã kiểm tra sổ mới sau khi sự cố sửa dữ liệu được giải quyết (QT-22 i); không gắn nhãn "Sổ đã thay đổi" |

Dữ liệu minh họa:

| kỳ | action | actorId | occurredAt | reason | ledgerHash |
| --- | --- | --- | --- | --- | --- |
| 12/2027 | LOCK | Kế toán trưởng | 15/01/2028 | trống | 9f2c…a41e |
| 12/2027 | REOPEN | Kế toán trưởng | 18/01/2028 | Sửa bút toán BT-2027-00412 | trống |
| 12/2027 | LOCK | Kế toán trưởng | 21/01/2028 | trống | 5d07…c9b2 |

### Đợt 6: hạng mục chi phí (4.8, 4.9)

**`expense_items`** (Bảng 4.8a). Dùng chung cả nhóm.

Dùng để làm gì: Danh mục nhóm và hạng mục chi phí dùng chung cả nhóm. Khoản chi trên chứng từ chọn một hạng mục; hạng mục cho biết tính chất chi phí, tài khoản gợi ý, có được trừ khi tính thuế không và cần những hồ sơ nào.

Bước 1, trường cơ bản của một hạng mục chi phí:

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `code` | text 30 | mã hạng mục; khóa khi hạng mục đã được dùng |
| `name` | text 255 | tên hạng mục |
| `parentId` | FK `expense_items`, trống được | nhóm cha; trống nếu là nhóm cấp 1 |
| `level` | int | 1 hoặc 2, hệ thống tính |
| `nature` | enum | `DIRECT_SERVICE` (trực tiếp dịch vụ), `SELLING` (bán hàng), `ADMIN` (quản lý), `OTHER` (chi phí khác) (QT-39) |
| `status` | enum | `NOT_ACTIVATED` (mới tạo, chưa chọn được trên chứng từ), `ACTIVE` (đang dùng), `INACTIVE` (ngừng dùng) |

Bước 2, trường thêm vì chức năng:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `nameFold` | text | 21. Thêm, sửa, xóa hạng mục | tên bỏ dấu, viết thường, để chặn tên gần trùng bằng unique (QT-38 c) |
| `costElement` | enum, trống được | 21 | `DIRECT_MATERIAL` (621), `DIRECT_LABOR` (622), `OVERHEAD` (627); bắt buộc khi nature là `DIRECT_SERVICE` |
| `suggestedAccountId` | FK `accounts`, trống được | 21 | tài khoản chi phí gợi ý, chỉ tài khoản dùng chung |
| `isDeductible` | boolean | 21 | được trừ khi tính thuế thu nhập doanh nghiệp |
| `isSystem` | boolean | 21 | hạng mục do hệ thống nạp (`CP`, `CP-DUAN`, `NS`, `LUONG`): không sửa mã, không xóa; chặt hơn `isSeeded` của các bảng khác (chốt 16/12/2026, nhóm `CP`, `NS` thêm 21/12/2026) |
| `legalBasis` | text, trống được | 22. Kích hoạt hạng mục | căn cứ pháp lý; cần có để kích hoạt (QT-41) |
| `deductionCondition` | text, trống được | 22 | điều kiện để chi phí được trừ; khi `isDeductible` là `false` thì cột này chứa lý do không được trừ (QT-41 b). Một cột cho hai nghĩa, màn hình đổi tên ô theo `isDeductible` (chốt 16/12/2026) |

Chức năng không cần cột riêng: 22 kiểm có hồ sơ bắt buộc (đếm trong `expense_item_documents`); 23 ngừng dùng, dùng lại (đổi `status`); 21 xuất Excel và xóa (khóa ngoại `Restrict` chặn xóa hạng mục đã dùng).

Ràng buộc: unique `code`, unique `nameFold`.

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `nature` | `DIRECT_SERVICE` | Trực tiếp dịch vụ | Phải chọn thêm yếu tố chi phí (QT-39 b) |
| `nature` | `SELLING` | Bán hàng | Không chọn tài khoản gợi ý 154, 632 |
| `nature` | `ADMIN` | Quản lý | Không chọn tài khoản gợi ý 154, 632 |
| `nature` | `OTHER` | Chi phí khác | Tài khoản gợi ý chỉ thuộc 811 (QT-39 c) |
| `costElement` | `DIRECT_MATERIAL` | Nguyên vật liệu trực tiếp | Tài khoản 621 |
| `costElement` | `DIRECT_LABOR` | Nhân công trực tiếp | Tài khoản 622 |
| `costElement` | `OVERHEAD` | Chi phí sản xuất chung | Tài khoản 627 |
| `status` | `NOT_ACTIVATED` | Chưa kích hoạt | Mới tạo; chưa chọn được trên chứng từ cho tới khi kích hoạt (QT-41) |
| `status` | `ACTIVE` | Đang dùng | Chọn được trên chứng từ |
| `status` | `INACTIVE` | Ngừng dùng | Không chọn được trên chứng từ mới; chứng từ cũ giữ nguyên |

Dữ liệu minh họa:

| code | name | parentId | level | nature | suggestedAccountId | isSystem | status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| VP | Văn phòng | trống | 1 | ADMIN | trống | false | ACTIVE |
| VP-THUE | Thuê văn phòng | VP | 2 | ADMIN | 6427 | false | NOT_ACTIVATED |
| CP | Chi phí dự án | trống | 1 | DIRECT_SERVICE | trống | true | ACTIVE |
| CP-DUAN | Chi phí cho dự án | CP | 2 | DIRECT_SERVICE | 154 | true | ACTIVE |
| NS | Chi phí nhân sự | trống | 1 | ADMIN | trống | true | ACTIVE |
| LUONG | Lương và các khoản trích theo lương | NS | 2 | ADMIN | trống | true | ACTIVE |

Bốn dòng CP, CP-DUAN, NS, LUONG nạp bằng migration `20261221090000_fin02_seed_expense_items` (QT-38 d, e1; issue #41 ở finny-tai-lieu-ba chốt nhóm NS ngày 21/12/2026). `isSystem` khóa mã và chặn xóa cả bốn dòng; riêng CP-DUAN không sửa, không ngừng dùng.

**`expense_item_documents`** (Bảng 4.8b)

Dùng để làm gì: Danh sách hồ sơ phải có của từng hạng mục chi phí. Hạng mục chỉ kích hoạt được khi có ít nhất một hồ sơ bắt buộc; khi lập phiếu chi, hệ thống nhắc theo danh sách này.

Bước 1, trường cơ bản của một dòng hồ sơ:

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `expenseItemId` | FK `expense_items`, Cascade | hồ sơ của hạng mục nào |
| `name` | text 255 | tên hồ sơ |
| `sortOrder` | int | thứ tự hiển thị |

Bước 2, trường thêm vì chức năng:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `isRequired` | boolean | 21; 22. Kích hoạt hạng mục | hồ sơ bắt buộc; kích hoạt cần ít nhất một dòng bắt buộc |
| `requiredAt` | enum, trống được | 21 | `ON_SUBMIT` (nhắc lúc nộp phiếu), `ON_POSTING` (nhắc lúc ghi sổ); chỉ dùng khi bắt buộc |

Ràng buộc: unique `(expenseItemId, name)` (QT-42).

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `requiredAt` | `ON_SUBMIT` | Lúc nộp phiếu | Nhắc hồ sơ khi người lập nộp phiếu |
| `requiredAt` | `ON_POSTING` | Lúc ghi sổ | Nhắc hồ sơ khi bấm Đã chi hoặc ghi sổ phiếu |

Dữ liệu minh họa:

| hạng mục | name | isRequired | sortOrder | requiredAt |
| --- | --- | --- | --- | --- |
| VP-THUE | Hợp đồng thuê | true | 1 | ON_SUBMIT |
| VP-THUE | Hóa đơn | true | 2 | ON_POSTING |
| VP-THUE | Biên bản bàn giao | false | 3 | trống |

### Đợt 7: dự án và hạng mục con (4.15)

**`projects`** (Bảng 4.15)

Dùng để làm gì: Danh mục dự án của từng công ty, để gắn chi phí và doanh thu theo dự án trên dòng bút toán. Dự án không có khách hàng là dự án nội bộ, không chọn được trên chứng từ.

Bước 1, trường cơ bản của một dự án:

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `companyId` | FK `companies` | dự án của công ty nào |
| `code` | text 30 | khóa khi dự án đã có bút toán |
| `name` | text 255 | tên dự án |
| `status` | enum | `IN_PROGRESS` (đang thực hiện), `CLOSED` (đã đóng) |

Bước 2, trường thêm vì chức năng:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `customerPartnerId` | FK `partners`, trống được | 24. Khai báo dự án | khách hàng; trống: dự án nội bộ, không chọn được trên chứng từ (QT-40) |
| `managerUserId` | FK `users`, trống được | 24 | người quản lý dự án |
| `startDate`, `endDate` | date, trống được | 24 | danh sách sắp theo ngày bắt đầu |

Ràng buộc: unique `(companyId, code)` (QT-57). `CHECK endDate >= startDate`.

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `status` | `IN_PROGRESS` | Đang thực hiện | Chọn được trên chứng từ; thêm được hạng mục con |
| `status` | `CLOSED` | Đã đóng | Không chọn được trên chứng từ mới; chứng từ cũ giữ nguyên |

Dữ liệu minh họa:

| companyId | code | name | customerPartnerId | managerUserId | status |
| --- | --- | --- | --- | --- | --- |
| Hoàn Long | DA-2027-01 | Xây dựng cổng thông tin khách hàng | DT00125 | Trưởng dự án | IN_PROGRESS |
| Hoàn Long | DA-2027-03 | Nâng cấp hệ thống nội bộ | trống | Trưởng dự án | IN_PROGRESS |

**`project_sub_items`** (Bảng 4.15b)

Dùng để làm gì: Hạng mục con của một dự án, là tầng thứ ba của hạng mục chi phí. Khi chứng từ chọn hạng mục "Chi phí cho dự án" và một dự án, người lập chọn tiếp hạng mục con ở đây.

Bước 1, trường cơ bản của một hạng mục con:

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `projectId` | FK `projects` | thuộc dự án nào |
| `code` | text 30 | khóa khi hạng mục con đã được dùng |
| `name` | text 255 | tên hạng mục con |
| `status` | enum | `ACTIVE` (đang dùng), `INACTIVE` (ngừng dùng) |

Bước 2, trường thêm vì chức năng:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `nameFold` | text | 25. Khai báo hạng mục con | tên bỏ dấu, để chặn tên gần trùng trong cùng dự án |

Theo đặc tả, tính chất, tài khoản gợi ý, hồ sơ và dấu được trừ của hạng mục con lấy chung từ `CP-DUAN` (QT-39 d). Đã hỏi BA ngày 16/12/2026 việc cho hạng mục con trỏ tới một hạng mục chi phí thường (thêm cột `expenseItemId`); chờ trả lời.

Ràng buộc: unique `(projectId, code)`, unique `(projectId, nameFold)`.

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `status` | `ACTIVE` | Đang dùng | Chọn được trên chứng từ và khai báo mới |
| `status` | `INACTIVE` | Ngừng dùng | Không chọn được trên chứng từ và khai báo mới; sổ và báo cáo cũ vẫn hiện (QT-02) |

Dữ liệu minh họa:

| dự án | code | name | status |
| --- | --- | --- | --- |
| DA-2027-01 | TK-GD | Thiết kế giao diện | ACTIVE |
| DA-2027-01 | LT-BE | Lập trình máy chủ | ACTIVE |

### Đợt 8: loại chứng từ và đánh số chứng từ (4.10, 4.17)

Hai use case ghép một đợt (chốt 15/12/2026). Loại chứng từ tự thiết kế cần quy chế (đợt 4), và khóa kỳ (đợt 5) đóng dãy số, nên đợt này đi sau đợt 4 và 5.

**`voucher_types`** (Bảng 4.10a). Dùng chung cả nhóm.

Dùng để làm gì: Danh mục loại chứng từ kế toán. Mỗi chứng từ thuộc một loại; loại quyết định gợi ý đánh số mặc định, thời hạn lưu trữ và có phải mẫu tự thiết kế không.

Bước 1, trường cơ bản của một loại chứng từ:

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `code` | text 30 | khóa khi loại chứng từ đã được dùng |
| `name` | text 200 | tên loại chứng từ |
| `status` | enum | `ACTIVE` (đang dùng), `INACTIVE` (ngừng dùng) |

Bước 2, trường thêm vì chức năng:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `tt99FormNo` | text 20, trống được | 26. Khai báo loại chứng từ | số hiệu mẫu theo Thông tư 99 |
| `isCustomForm` | boolean | 26 | mẫu tự thiết kế (QT-45) |
| `retention` | enum | 26 | `FIVE_YEARS`, `TEN_YEARS`, `PERMANENT` (thời hạn lưu trữ) (QT-44) |
| `isDirectPosting` | boolean | 26 | dùng trực tiếp để ghi sổ |
| `isSystem` | boolean | 26 | Phiếu kế toán: không ngừng dùng, không xóa (QT-76) |
| `defaultPrefix` | text 10, trống được | 26; 28. Thiết lập quy tắc đánh số | tiền tố mặc định |
| `defaultResetCycle` | enum | 26; 28 | `YEARLY` (đánh lại mỗi năm), `MONTHLY` (đánh lại mỗi tháng), `NEVER` (không đánh lại) |
| `suggestedPattern` | text 60, trống được | 26; 28 | mẫu số gợi ý (QT-71) |
| `suggestedSeqLength` | int 3 đến 10, trống được | 26; 28 | độ dài phần số gợi ý |

Ô "Phân hệ" của Bảng 4.10a chưa có cột: đặc tả không liệt kê giá trị, đã hỏi BA ngày 16/12/2026, tạm thời chưa làm.

Ràng buộc: unique `code` (QT-43). Dữ liệu nạp: Phiếu kế toán.

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `retention` | `FIVE_YEARS` | 5 năm | Không chọn được cho loại dùng trực tiếp để ghi sổ |
| `retention` | `TEN_YEARS` | 10 năm |  |
| `retention` | `PERMANENT` | Vĩnh viễn |  |
| `defaultResetCycle` | `YEARLY` | Theo năm | Số thứ tự về số bắt đầu mỗi năm |
| `defaultResetCycle` | `MONTHLY` | Theo tháng | Số thứ tự về số bắt đầu mỗi tháng |
| `defaultResetCycle` | `NEVER` | Không đánh lại | Số nối tiếp mãi |
| `status` | `ACTIVE` | Đang dùng | Chọn được trên chứng từ và khai báo mới |
| `status` | `INACTIVE` | Ngừng dùng | Không chọn được trên chứng từ và khai báo mới; sổ và báo cáo cũ vẫn hiện (QT-02) |

Dữ liệu minh họa:

| code | name | defaultPrefix | retention | defaultResetCycle | isDirectPosting | isSystem | status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| phieu_ke_toan | Phiếu kế toán | PKT | TEN_YEARS | YEARLY | true | true | ACTIVE |

**`voucher_attachment_rules`** (Bảng 4.10b)

Dùng để làm gì: Quy định một loại chứng từ có cần tệp gốc đính kèm không. Có một dòng chung cho mọi công ty và tùy chọn một dòng riêng cho từng công ty; khi ghi sổ, dòng riêng được dùng trước. Quy định chỉ quyết định nhãn "Thiếu tệp", không chặn ghi sổ.

Bước 1, trường cơ bản của một quy định:

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `voucherTypeId` | FK `voucher_types`, Cascade | quy định của loại chứng từ nào |
| `attachmentRequired` | boolean | Cần đính kèm (QT-46) |

Bước 2, trường thêm vì chức năng:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `companyId` | FK `companies`, trống được | 27. Khai báo quy định đính kèm | trống: quy định chung cho mọi pháp nhân; có: quy định riêng, xét trước |
| `note` | text, trống được | 27 | ghi chú |

Ràng buộc: unique `(voucherTypeId, companyId)` coi `NULL` là trùng.

Dữ liệu minh họa:

| loại chứng từ | companyId | attachmentRequired | note |
| --- | --- | --- | --- |
| Phiếu kế toán | trống (quy định chung) | true | trống |
| Phiếu kế toán | Mindra | false | Mindra lưu chứng từ giấy tại văn phòng |

**`numbering_rules`** (Bảng 4.17a)

Dùng để làm gì: Cách đánh số chứng từ của từng công ty cho từng loại chứng từ, và cách đánh số bút toán. Bộ đếm số và việc cấp số thuộc FIN-13. Quy tắc bị khóa sau lần cấp số đầu tiên; muốn đổi thì thêm quy tắc mới có ngày hiệu lực sau.

Bước 1, trường cơ bản của một quy tắc đánh số:

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `companyId` | FK `companies` | quy tắc của công ty nào |
| `pattern` | text 60 | mẫu số |
| `seqLength` | int, 3 đến 10 | độ dài phần số |
| `resetCycle` | enum | `YEARLY` (đánh lại mỗi năm), `MONTHLY` (đánh lại mỗi tháng), `NEVER` (không đánh lại) |
| `effectiveFrom` | date | hiệu lực từ ngày |

Bước 2, trường thêm vì chức năng:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `voucherTypeId` | FK `voucher_types`, trống được | 28. Thiết lập quy tắc đánh số | trống: dòng Số bút toán (QT-75) |
| `prefix` | text 10, trống được | 28 | bắt buộc khi mẫu số có phần tiền tố |
| `startNumber` | int | 28 | số bắt đầu; chỉ quy tắc đầu tiên được khác 1 |
| `effectiveTo` | date, trống được | 28, đổi từ ngày | hệ thống điền khi có quy tắc mới |
| `choiceStatus` | enum | 28 | `SUGGESTED` (đang dùng gợi ý mặc định), `CUSTOM` (kế toán đã tự thiết lập) (QT-72). Loại chứng từ chưa thiết lập thì không có dòng: màn hình đọc gợi ý mặc định từ `voucher_types`; dòng `SUGGESTED` chỉ được tạo ở lần cấp số đầu tiên, do FIN-13 (chốt 16/12/2026) |
| `lockedAt` | timestamp, trống được | 28, đổi từ ngày | lần cấp số đầu tiên, do FIN-13 ghi; có giá trị thì chỉ đổi bằng Đổi từ ngày (QT-73). Giữ cột ở FIN-02 (chốt 16/12/2026) |

Ô "Số chứng từ gần nhất" của Bảng 4.17a không lưu: chỉ dùng lúc nhập để hệ thống đọc ra tiền tố, mẫu số và số tiếp theo (chốt 16/12/2026).

Ràng buộc: unique `(companyId, voucherTypeId, effectiveFrom)` coi `NULL` là trùng.

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `resetCycle` | `YEARLY` | Theo năm | Mẫu số phải có năm |
| `resetCycle` | `MONTHLY` | Theo tháng | Mẫu số phải có năm và tháng |
| `resetCycle` | `NEVER` | Không đánh lại | Số nối tiếp mãi |
| `choiceStatus` | `SUGGESTED` | Đang dùng gợi ý | Công ty chưa tự thiết lập; đang dùng gợi ý mặc định của loại chứng từ |
| `choiceStatus` | `CUSTOM` | Đã tự chọn | Kế toán đã thiết lập cách đánh số riêng |

Dữ liệu minh họa:

| companyId | loại chứng từ | prefix | seqLength | resetCycle | startNumber | effectiveFrom | choiceStatus | số ví dụ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Hoàn Long | Phiếu kế toán | PKT | 5 | YEARLY | 1 | 01/01/2027 | SUGGESTED | PKT-2027-00001 |
| Hoàn Long | trống (Số bút toán) | BT | 5 | YEARLY | 1 | 01/01/2027 | CUSTOM | BT-2027-00001 |

### Đợt 9: nghiệp vụ mẫu và tài khoản ngầm định (4.11, 4.12)

**`sample_entries`** (Bảng 4.11a). Dùng chung cả nhóm.

Dùng để làm gì: Thư viện nghiệp vụ mẫu, 56 nghiệp vụ nạp sẵn và các nghiệp vụ kế toán tự thêm. Khi lập bút toán, FIN-13 dùng từ khóa để gợi ý định khoản từ nghiệp vụ mẫu khớp với diễn giải.

Bước 1, trường cơ bản của một nghiệp vụ mẫu:

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `code` | text 30 | mã nghiệp vụ, dạng NVxxx |
| `name` | text 255 | tên nghiệp vụ |
| `status` | enum | `ACTIVE` (đang dùng), `INACTIVE` (ngừng dùng) |

Bước 2, trường thêm vì chức năng:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `voucherTypeId` | FK `voucher_types`, trống được | 29. Khai báo nghiệp vụ mẫu | loại chứng từ |
| `expenseItemId` | FK `expense_items`, trống được | 29 | hạng mục chi phí |
| `description`, `keywords` | text, trống được | 29 | diễn giải và từ khóa để khớp khi gợi ý định khoản |
| `isSeeded` | boolean | 29 | nghiệp vụ nạp sẵn: không xóa (QT-48) |

Ràng buộc: unique `code`. Các trường nộp thuế (Sắc thuế, Tiểu mục) thuộc Release 2, chưa tạo.

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `status` | `ACTIVE` | Đang dùng | Được đưa vào gợi ý định khoản |
| `status` | `INACTIVE` | Ngừng dùng | Không còn đưa vào gợi ý định khoản |

Dữ liệu minh họa:

| code | name | voucherTypeId | keywords | isSeeded | status |
| --- | --- | --- | --- | --- | --- |
| NV001 | Tính lương phải trả (HCNS, TCKT) | Phiếu kế toán | tính lương phải trả, hcns, tckt | true | ACTIVE |
| NV002 | Trích BHXH, BHYT, BHTN phần công ty chịu | Phiếu kế toán | trích bhxh, bhyt, bhtn phần công ty chịu | true | ACTIVE |

**`sample_entry_lines`** (Bảng 4.11b)

Dùng để làm gì: Các cặp tài khoản Nợ, Có của một nghiệp vụ mẫu. Mỗi dòng là một dòng định khoản sẽ được điền sẵn khi kế toán chọn nghiệp vụ đó.

Bước 1, trường cơ bản của một dòng định khoản mẫu:

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `sampleEntryId` | FK `sample_entries`, Cascade | dòng của nghiệp vụ nào |
| `lineNo` | int | số thứ tự dòng |
| `debitAccountId`, `creditAccountId` | FK `accounts` | tài khoản Nợ, Có; chỉ tài khoản dùng chung (QT-04) |

Bước 2, trường thêm vì chức năng:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `amountMethod` | enum, trống được | 29. Khai báo nghiệp vụ mẫu | `GOODS_AMOUNT` (tiền hàng), `VAT_AMOUNT` (tiền thuế GTGT), `TOTAL_PAYMENT` (tổng tiền thanh toán), `PRINCIPAL` (vốn gốc), `GAIN` (phần lãi), `LOSS` (phần lỗ), `MANUAL` (tự nhập) |
| `description` | text, trống được | 29 | diễn giải dòng |

Ràng buộc: unique `(sampleEntryId, lineNo)`.

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `amountMethod` | `GOODS_AMOUNT` | Tiền hàng | Lấy phần tiền hàng của chứng từ |
| `amountMethod` | `VAT_AMOUNT` | Tiền thuế GTGT | Lấy phần thuế giá trị gia tăng |
| `amountMethod` | `TOTAL_PAYMENT` | Tổng tiền thanh toán | Lấy tổng tiền của chứng từ |
| `amountMethod` | `PRINCIPAL` | Vốn gốc |  |
| `amountMethod` | `GAIN` | Phần lãi |  |
| `amountMethod` | `LOSS` | Phần lỗ |  |
| `amountMethod` | `MANUAL` | Tự nhập | Người lập gõ số tiền; để trống cũng hiểu là Tự nhập |

Dữ liệu minh họa:

| nghiệp vụ | lineNo | debitAccountId | creditAccountId | amountMethod | description |
| --- | --- | --- | --- | --- | --- |
| NV001 | 1 | 6421 | 334 | trống | trống |
| NV002 | 1 | 6421 | 3383 | trống | BHXH 17,5% |
| NV002 | 2 | 6421 | 3384 | trống | BHYT 3% |

**`default_accounts`** (Bảng 4.12)

Dùng để làm gì: Tài khoản hệ thống tự điền khi lập chứng từ, theo loại chứng từ, loại nghiệp vụ và vai trò của dòng. Có dòng dùng chung và dòng riêng của công ty; dòng riêng và dòng cụ thể hơn được xét trước.

Bước 1, trường cơ bản của một tài khoản ngầm định:

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `lineRole` | enum | vai trò dòng, 11 giá trị, ví dụ `CASH` (tiền), `RECEIVABLE` (phải thu), `PAYABLE` (phải trả) |
| `side` | enum | `DEBIT` (điền vào bên Nợ), `CREDIT` (điền vào bên Có) |
| `accountId` | FK `accounts` | dòng dùng chung chỉ chọn tài khoản dùng chung |
| `status` | enum | `ACTIVE` (đang dùng), `INACTIVE` (ngừng dùng) |

Bước 2, trường thêm vì chức năng:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `companyId` | FK `companies`, trống được | 30. Khai báo tài khoản ngầm định | trống: dòng dùng chung; có: dòng riêng, xét trước |
| `voucherTypeId` | FK `voucher_types`, trống được | 30 | trống: mọi loại chứng từ |
| `transactionKind` | enum, trống được | 30 | trống: mọi loại nghiệp vụ; 8 giá trị, ví dụ `CUSTOMER_RECEIPT` (thu tiền khách hàng), `SUPPLIER_PAYMENT` (trả nhà cung cấp) |

Ràng buộc: unique `(companyId, voucherTypeId, transactionKind, lineRole)` coi `NULL` là trùng (QT-50).

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `transactionKind` | `CUSTOMER_RECEIPT` | Thu tiền khách hàng |  |
| `transactionKind` | `SUPPLIER_PAYMENT` | Trả nhà cung cấp |  |
| `transactionKind` | `ADVANCE` | Tạm ứng |  |
| `transactionKind` | `ADVANCE_SETTLEMENT` | Hoàn ứng |  |
| `transactionKind` | `TAX_PAYMENT` | Nộp thuế |  |
| `transactionKind` | `INTERNAL_TRANSFER` | Chuyển tiền nội bộ |  |
| `transactionKind` | `OTHER_RECEIPT` | Thu khác |  |
| `transactionKind` | `OTHER_PAYMENT` | Chi khác |  |
| `lineRole` | `CASH` | Tiền | Dòng tiền của chứng từ |
| `lineRole` | `PAYABLE` | Phải trả |  |
| `lineRole` | `RECEIVABLE` | Phải thu |  |
| `lineRole` | `ADVANCE` | Tạm ứng |  |
| `lineRole` | `INPUT_VAT` | Thuế giá trị gia tăng đầu vào |  |
| `lineRole` | `OUTPUT_VAT` | Thuế giá trị gia tăng đầu ra |  |
| `lineRole` | `REVENUE` | Doanh thu |  |
| `lineRole` | `REVENUE_DEDUCTION` | Giảm trừ doanh thu |  |
| `lineRole` | `EXPENSE` | Chi phí |  |
| `lineRole` | `FX_GAIN` | Lãi chênh lệch tỷ giá |  |
| `lineRole` | `FX_LOSS` | Lỗ chênh lệch tỷ giá |  |
| `side` | `DEBIT` | Nợ | Tài khoản được điền vào bên Nợ của dòng |
| `side` | `CREDIT` | Có | Tài khoản được điền vào bên Có của dòng |
| `status` | `ACTIVE` | Đang dùng | Được dùng để điền sẵn tài khoản |
| `status` | `INACTIVE` | Ngừng dùng | Không còn dùng để điền sẵn |

Dữ liệu minh họa:

| companyId | voucherTypeId | transactionKind | lineRole | side | accountId | status |
| --- | --- | --- | --- | --- | --- | --- |
| trống (dùng chung) | trống | CUSTOMER_RECEIPT | RECEIVABLE | CREDIT | 131 | ACTIVE |
| trống (dùng chung) | trống | CUSTOMER_RECEIPT | CASH | DEBIT | 1121 | ACTIVE |
| Hoàn Long | trống | SUPPLIER_PAYMENT | PAYABLE | DEBIT | 331 | ACTIVE |

### Đợt 10: chỉ tiêu báo cáo và bảng nối lưu chuyển tiền (4.5, 4.19)

**`report_lines`** (QT-24). Nạp sẵn, chỉ xem.

Dùng để làm gì: Các chỉ tiêu của ba mẫu báo cáo tài chính theo Thông tư 99. Dòng thường lấy số từ tài khoản qua `report_line_accounts`; dòng tổng cộng từ các dòng khác theo công thức. Không có bảng riêng cho mẫu báo cáo: ba mẫu cố định nên là enum (chốt 15/12/2026).

Bước 1, trường cơ bản của một chỉ tiêu:

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `template` | enum | mẫu báo cáo: `B01` (Báo cáo tình hình tài chính), `B02` (Báo cáo kết quả hoạt động kinh doanh), `B03` (Báo cáo lưu chuyển tiền tệ) |
| `code` | text | mã số chỉ tiêu |
| `name` | text | tên chỉ tiêu |
| `sortOrder` | int | thứ tự trên mẫu |

Bước 2, trường thêm vì chức năng:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `parentId` | FK `report_lines`, trống được | 14. Gắn tài khoản vào chỉ tiêu | chỉ tiêu cấp trên, để hiện cây và giữ cấp trên khi tìm. Lấy từ cột Chỉ tiêu cấp trên của tệp nạp sẵn (QT-24 e): B01 có cây, B02 và B03 để trống |
| `isTotal` | boolean | 14 | dòng tổng; ẩn nút Thêm dòng |
| `formula` | text, trống được | 14 | công thức cộng của dòng tổng, không sửa được |
| `isNegative` | boolean | 14 | Ghi âm: hiện số trong ngoặc đơn |

Chức năng không cần cột riêng: cột "số dòng tài khoản đã gắn" và bộ lọc "chưa có dòng gắn" đếm lúc đọc.

Ràng buộc: unique `(template, code)`. Cột lấy theo tệp mẫu báo cáo 8 cột của repo BA (mục 6). Nạp sẵn 174 dòng.

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `template` | `B01` | Báo cáo tình hình tài chính | 126 chỉ tiêu |
| `template` | `B02` | Báo cáo kết quả hoạt động kinh doanh | 21 chỉ tiêu |
| `template` | `B03` | Báo cáo lưu chuyển tiền tệ | 27 chỉ tiêu; số lấy từ dòng tiền đã gắn chỉ tiêu (QT-91) |

Dữ liệu minh họa:

| template | code | name | parentId | sortOrder | isTotal | formula | isNegative |
| --- | --- | --- | --- | --- | --- | --- | --- |
| B01 | 110 | I. Tiền và các khoản tương đương tiền | 100 | 2 | true | 111 + 112 | false |
| B01 | 111 | 1. Tiền | 110 | 3 | false | trống | false |
| B01 | 122 | 2. Dự phòng giảm giá chứng khoán kinh doanh | 120 | 7 | false | trống | true |
| B01 | 280 | TỔNG CỘNG TÀI SẢN | trống | 78 | true | 100 + 200 | false |

**`report_line_accounts`** (Bảng 4.5). Dùng chung cả nhóm.

Dùng để làm gì: Cho biết mỗi chỉ tiêu báo cáo lấy số từ tài khoản nào và lấy theo cách nào. Báo cáo tài chính (FIN-14) đọc bảng này để tính số của từng chỉ tiêu.

Bước 1, trường cơ bản của một dòng gắn tài khoản:

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `reportLineId` | FK `report_lines` | dòng gắn của chỉ tiêu nào |
| `accountId` | FK `accounts`, trống được | chỉ tài khoản dùng chung. Trống ở 21 dòng nạp sẵn của B03, là dòng lấy số theo chỉ tiêu trên dòng tiền của cả ba tài khoản tiền (tệp ghi "111; 112; 113"); chốt 23/12/2026, cột được nới bằng migration `20261223090000_fin02_report_line_account_optional` |
| `method` | enum | cách lấy số, 18 giá trị, ví dụ `DEBIT_BALANCE` (dư Nợ), `CREDIT_TURNOVER` (phát sinh Có) (QT-26) |
| `sign` | enum | `PLUS` (cộng vào chỉ tiêu), `MINUS` (trừ khỏi chỉ tiêu) |

Bước 2, trường thêm vì chức năng:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `contraAccountId` | FK `accounts`, trống được | 14. Gắn tài khoản vào chỉ tiêu | tài khoản đối ứng, chỉ dùng với cách lấy số phát sinh (ngoại lệ 5d) |
| `term` | enum | 14 | kỳ hạn: `SHORT` (ngắn hạn), `LONG` (dài hạn), `CASH_EQUIVALENT` (tương đương tiền), `NONE` (không tách) |
| `isSeeded` | boolean | 14 | dòng gắn nạp sẵn: không xóa (ngoại lệ 6a); dòng nạp sẵn của B03 không sửa, không xóa (QT-91 e) |

Ràng buộc: unique `(reportLineId, accountId, method, contraAccountId, term)` coi `NULL` là trùng (QT-25). CHECK: `accountId` trống khi và chỉ khi `method` là `CASH_FLOW_LINE` (chốt 23/12/2026). Nạp sẵn 155 dòng: B01 111, B02 23, B03 21, bằng migration `20261223090100_fin02_seed_report_lines`; 164 dòng (B01 115, B02 28, B03 21) sau khi chạy lệnh cập nhật dữ liệu nạp sẵn.

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `method` | `DEBIT_BALANCE` | Dư Nợ |  |
| `method` | `CREDIT_BALANCE` | Dư Có |  |
| `method` | `NET_BALANCE` | Số dư thuần | Bị chặn với tài khoản lưỡng tính (QT-26 c) |
| `method` | `DEBIT_TURNOVER` | Phát sinh Nợ |  |
| `method` | `CREDIT_TURNOVER` | Phát sinh Có |  |
| `method` | `DEBIT_BALANCE_BY_PARTNER` | Tổng dư Nợ chi tiết theo đối tác | Cộng số dư Nợ của từng đối tác, không bù trừ |
| `method` | `CREDIT_BALANCE_BY_PARTNER` | Tổng dư Có chi tiết theo đối tác |  |
| `method` | `DEBIT_BALANCE_BY_OBJECT` | Tổng dư Nợ chi tiết từng đối tượng | Đối tượng gồm đối tác và nhân viên |
| `method` | `CREDIT_BALANCE_BY_OBJECT` | Tổng dư Có chi tiết từng đối tượng |  |
| `method` | `DEBIT_BALANCE_BY_SUB_ACCOUNT` | Tổng dư Nợ từng tài khoản chi tiết |  |
| `method` | `CREDIT_BALANCE_BY_SUB_ACCOUNT` | Tổng dư Có từng tài khoản chi tiết |  |
| `method` | `CASH_FLOW_LINE` | Theo chỉ tiêu lưu chuyển tiền trên dòng tiền | Chỉ dùng cho B03, nạp sẵn (QT-91 b) |
| `method` | `OPENING_DEBIT_BALANCE` | Dư Nợ đầu kỳ |  |
| `method` | `OPENING_CREDIT_BALANCE` | Dư Có đầu kỳ |  |
| `method` | `OPENING_DEBIT_BALANCE_BY_PARTNER` | Tổng dư Nợ đầu kỳ chi tiết theo đối tác |  |
| `method` | `OPENING_CREDIT_BALANCE_BY_PARTNER` | Tổng dư Có đầu kỳ chi tiết theo đối tác |  |
| `method` | `DEBIT_TURNOVER_EXCL_CLOSING` | Phát sinh Nợ không kể kết chuyển | Bỏ bút toán kết chuyển cuối kỳ và phân bổ giữa các tài khoản con |
| `method` | `CREDIT_TURNOVER_EXCL_CLOSING` | Phát sinh Có không kể kết chuyển | Như trên; ra số cả khi kỳ chưa kết chuyển |
| `sign` | `PLUS` | Cộng | Cộng vào chỉ tiêu |
| `sign` | `MINUS` | Trừ | Trừ khỏi chỉ tiêu |
| `term` | `SHORT` | Ngắn hạn | Còn lại từ 12 tháng trở xuống |
| `term` | `LONG` | Dài hạn | Còn lại trên 12 tháng |
| `term` | `CASH_EQUIVALENT` | Tương đương tiền | Tiền gửi có kỳ hạn gốc không quá 3 tháng |
| `term` | `NONE` | Không tách | Không tách theo kỳ hạn |

Dữ liệu minh họa:

| chỉ tiêu | accountId | method | contraAccountId | sign | isSeeded |
| --- | --- | --- | --- | --- | --- |
| B02, 01 | 511 | CREDIT_TURNOVER_EXCL_CLOSING | trống | PLUS | true |
| B01, 111 | 111 | DEBIT_BALANCE | trống | PLUS | true |
| B03, 02 | trống | CASH_FLOW_LINE | trống | PLUS | true |

**`cash_flow_mappings`** (Bảng 4.19a). Dùng chung cả nhóm.

Dùng để làm gì: Bảng nối quyết định một dòng tiền vào hoặc ra được tính vào chỉ tiêu nào của báo cáo lưu chuyển tiền tệ B03, dựa trên tài khoản đối ứng và nghiệp vụ mẫu. FIN-13 tra bảng này mỗi khi một dòng tiền được ghi sổ.

Bước 1, trường cơ bản của một dòng nối:

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `direction` | enum | `INFLOW` (tiền vào), `OUTFLOW` (tiền ra) |
| `contraAccountId` | FK `accounts` | tài khoản đối ứng, cấp nào cũng được |
| `reportLineId` | FK `report_lines`, trống được | chỉ tiêu B03; trống khi Không tính |

Bước 2, trường thêm vì chức năng:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `sampleEntryId` | FK `sample_entries`, trống được | 16. Thêm, sửa dòng nối | nghiệp vụ mẫu, khi cùng tài khoản mà nghiệp vụ khác nhau vào chỉ tiêu khác nhau |
| `isExcluded` | boolean | 16 | giá trị Không tính của ô chỉ tiêu |
| `isSeeded` | boolean | 15. Xem bảng nối | dòng nạp sẵn: chỉ đổi được chỉ tiêu, không xóa (QT-90 e); `false` là dòng kế toán tự thêm |
| `updatedById` | FK `users` | 15 | người sửa gần nhất; thời điểm sửa là `updatedAt` |

Chức năng không cần cột riêng: 15 thử tra (tìm dòng khớp theo thứ tự ưu tiên lúc tra).

Ràng buộc: unique `(direction, contraAccountId, sampleEntryId)` coi `NULL` là trùng (QT-90). Nạp sẵn 84 dòng bằng migration `20261223090200_fin02_seed_cash_flow_mappings`.

Giá trị enum:

| Cột | Mã | Nghĩa | Giải thích |
| --- | --- | --- | --- |
| `direction` | `INFLOW` | Tiền vào | Dòng ghi Nợ tài khoản tiền 111, 112, 113 |
| `direction` | `OUTFLOW` | Tiền ra | Dòng ghi Có tài khoản tiền |

Dữ liệu minh họa:

| direction | contraAccountId | sampleEntryId | reportLineId | isExcluded | isSeeded |
| --- | --- | --- | --- | --- | --- |
| INFLOW | 111 | trống | trống | true | true |
| OUTFLOW | 152 | trống | B03, 02 | false | true |
| INFLOW | 515 | NV051 | B03, 26 | false | true |


### Đợt 11: bảng tra tài khoản MISA cũ (4.6)

Soát lại ngày 23/12/2026 ở /plan của story 11 (US-11, TASK-1227), theo đặc tả bản `d246e9e` (22/12/2026) và câu trả lời của BA ở issue #64 đến #68 (23/12/2026). Bản thiết kế v1.68 trước đó (quy tắc chuyển theo điều kiện, gợi ý, Chuyển hoặc Không chuyển) BA đã bỏ ngày 18/12/2026. User duyệt đợt này ngày 23/12/2026, trừ luật phòng hờ của SQL nạp (đã bỏ).

Sổ MISA của hai pháp nhân tới hết năm 2026 theo Thông tư 133, Finny theo Thông tư 99. Bảng tra có một chiều, từ tài khoản MISA cũ sang tài khoản Finny, và chỉ dùng khi nhập bút toán nhập bù từ tệp MISA (FIN-13 mục 4.17). Xuất Sổ Nhật ký chung sang MISA không dùng bảng này (QT-89 c).

**`misa_accounts`** (Bảng 4.6). Dùng chung cả nhóm (QT-01 a). Bảng đã có từ migration `20261216091100_fin02_misa_mapping`; đợt này thêm ba cột và nạp 118 dòng.

Dùng để làm gì: Mỗi tài khoản MISA cũ là một dòng tra, tra ra đúng một tài khoản Finny hoặc chưa có (QT-30 a, d). Danh sách nạp sẵn, người dùng không thêm, sửa mã hoặc tên, ngừng dùng, xóa (QT-27 b); chỉ đổi được tài khoản Finny của dòng.

Bước 1, trường cơ bản (đã có):

| Cột | Kiểu | Ghi chú |
| --- | --- | --- |
| `code` | text 20 | mã tài khoản MISA cũ, duy nhất (QT-27 a); nạp sẵn, chỉ xem |
| `name` | text 255 | tên nạp sẵn, chỉ xem |
| `updatedAt` | timestamp | đã có; dùng làm mốc "đã đọc" khi hai người sửa cùng lúc (2.3 dòng 6) |

Bước 2, ba cột thêm ở đợt này, đều cho phép trống:

| Cột | Kiểu | Chức năng cần | Ghi chú |
| --- | --- | --- | --- |
| `finnyAccountId` | FK `accounts`, trống được | xem, sửa dòng tra; FIN-13 tra | tài khoản Finny của dòng; trống là "Chưa có tài khoản Finny" (QT-30 d). Luôn là tài khoản dùng chung (QT-04): service kiểm lúc lưu |
| `editedById` | FK `users`, trống được | cột Người sửa; MSG-CHUNG-02, 03 | người sửa ở màn 4.6 hoặc người lưu từ FIN-13 4.17 (QT-30 e, g); dòng nạp sẵn chưa ai sửa thì trống |
| `editedAt` | timestamp, trống được | cột Thời điểm sửa; bộ lọc Đã sửa | bộ lọc Đã sửa là `editedAt` có giá trị |

Ràng buộc thêm ngoài ba cột (user duyệt 23/12/2026):

- Khóa ngoại `finnyAccountId` tới `accounts`, `Restrict`: xóa tài khoản đang nằm ở một dòng tra bị database chặn, luồng xóa tài khoản trả câu 3a của 4.2 (QT-02 a). Ngừng dùng tài khoản không bị chặn; dòng tra giữ tài khoản đó (QT-30 f).
- Khóa ngoại `editedById` tới `users`, `Restrict`.
- `CHECK misa_accounts_edit_check`: `editedById` và `editedAt` cùng trống hoặc cùng có. Viết tay ở cuối migration.
- Không thêm index: bảng cố định 118 dòng. Không thêm enum. Không thêm cột phiên bản: `updatedAt` đủ làm mốc.

Cột không còn chức năng nào dùng, giữ nguyên: `parentId`, `status` (dòng nạp sẵn để `parentId` trống, `status` là `ACTIVE`). Bỏ ở một release sau, khi FIN-13 thôi đọc bảng cũ.

Dữ liệu minh họa:

| code | name | finnyAccountId | editedById | editedAt |
| --- | --- | --- | --- | --- |
| 3385 | Bảo hiểm thất nghiệp | 3386 | trống | trống |
| 334 | Phải trả người lao động | trống | trống | trống |
| 5118 | Doanh thu khác | 5111 | Kế toán trưởng Hoàn Long | 08/01/2027 09:15 |

Migration, hai tệp, cả hai để bản backend ngay trước đó chạy tiếp được (chỉ thêm cột cho phép trống và thêm dòng):

| Migration | Nội dung |
| --- | --- |
| `20261223090000_fin02_misa_account_lookup` | ba cột, hai khóa ngoại, một `CHECK` |
| `20261223090100_fin02_seed_misa_accounts` | 118 tài khoản MISA cũ và tài khoản Finny của 90 dòng; sinh bằng `prisma/generate-misa-account-seed.ts` từ `nap-san-tai-khoan-misa.csv` và cột "Tài khoản MISA cũ (Thông tư 133)" của `nap-san-tai-khoan-tt99.csv` (bản 17 cột), theo QT-30 c và issue #66 (MISA cũ 6422 không lấy tài khoản trùng số hiệu, để trống) |

SQL nạp điền thẳng 118 dòng, `finnyAccountId` nối tới tài khoản dùng chung theo số hiệu: 90 dòng có, 28 dòng trống. Không có luật cho database đã có dữ liệu (user chốt 23/12/2026: lúc nạp sẵn hệ thống chưa có dữ liệu nào phải lo).

**`misa_mapping_rules`**: giữ nguyên, không nạp dòng nào. Code xuất Sổ Nhật ký chung sang MISA của FIN-13 còn đọc bảng này theo đặc tả cũ; bảng đang trống nên 118 dòng mới của `misa_accounts` không đổi kết quả xuất. User chốt không sửa phần đó ở story 11 (xem Việc để lại ở `docs/features/fin-02/index.md`).

Test e2e: lệnh làm rỗng database của bộ test xóa luôn `misa_accounts` (bảng từ nay trỏ tới `users` và `accounts`); test của đợt này tự nạp lại bằng chính SQL của migration nạp.


## 5. Quyết định cần chốt

| # | Vấn đề | Đề xuất | Trạng thái |
| --- | --- | --- | --- |
| 1 | Yêu cầu chờ Tổng giám đốc xác nhận | Một bảng chung `approval_requests` cho mọi loại, vì màn hình xác nhận nằm ở FIN-21 và mọi loại cùng một khuôn. Ghi thành DEC-003 | đã chốt 14/12/2026: một bảng chung. Chốt thêm 16/12/2026: giá trị cũ, mới lưu ở cột `changes` kiểu Json; tệp căn cứ lưu ở cột mảng `evidenceFileIds`; story 4 của FIN-02 làm luôn phần xác nhận, từ chối, nhắc lại |
| 2 | "Được hạch toán" của tài khoản | Không lưu cột, tính theo từng công ty | đã chốt 14/12/2026. Tài khoản con Ngừng dùng **vẫn** làm tài khoản cấp trên thôi hạch toán, theo câu trả lời của BA (BA sẽ thêm vào QT-07 b). Ý định ban đầu "con Ngừng dùng không tính" đã bỏ |
| 3 | Số tài khoản ngân hàng của nguồn tiền | Lưu thường, che 4 số cuối khi trả về cho người chỉ có quyền Xem (QT-59 k). Không coi là dữ liệu cá nhân | đã chốt 14/12/2026 |
| 4 | Bộ đếm số chứng từ | Đặt ở FIN-02, FIN-13 gọi hàm cấp số của FIN-02 | đã chốt lại 16/12/2026 theo hướng khác: bộ đếm và hàm cấp số thuộc FIN-13, vì không chức năng nào của FIN-02 ghi nó. FIN-02 chỉ giữ quy tắc đánh số. Việc đóng dãy khi khóa kỳ (QT-74) làm cùng FIN-13 |
| 5 | Kỳ đầu tiên dùng Finny | Lưu ở năm tài chính đầu tiên, không thêm cột vào `companies` | đã chốt 14/12/2026 theo hướng khác đề xuất: lưu ở `companies.firstPeriodStart`, vì giá trị chỉ đặt một lần cho mỗi công ty (QT-14.1 a) |
| 7 | Tháng đầu tiên có thao tác thật (mốc phân biệt kỳ nhập bù với kỳ dùng hằng ngày; QT-66 g, QT-73 h, QT-86, QT-87 e, QT-89 o, FIN-21 QT-39.1) | Hỏi BA cách xác định | đã chốt 14/12/2026 theo BA: Release 0 cố định 01/01/2027 cho cả hai công ty. Không lưu trong database; là một hằng số trong `@finny/shared` |
| 6 | Dữ liệu nạp sẵn | Đưa 4 tệp CSV của BA vào repo | đã chốt 14/12/2026: 4 tệp đã vào repo. Năm mục còn thiếu chờ BA, xem mục 6 |
| 8 | Nối tài khoản sang MISA (4.6) | Giữ hai bảng `misa_accounts`, `misa_mapping_rules`, bắt đầu trống | đã chốt lại 15/12/2026: giữ UC 4.6 và hai bảng, có nạp sẵn danh mục Thông tư 133 và bảng gợi ý nối (đợt 11). Lý do của BA: Release 0 nhập bút toán năm 2025, 2026 từ tệp MISA (FIN-13 mục 4.17), sổ MISA theo Thông tư 133 nên cần bảng nối để đổi sang Thông tư 99. Quyết định bỏ 4.6 chốt sáng cùng ngày đã hủy |
| 9 | Tỷ giá ngoại tệ | Làm đủ use case 4.13: danh mục tỷ giá theo ngân hàng và ngày, ngân hàng lấy tỷ giá, nhập từ tệp, thay dòng sai | đã chốt 16/12/2026 theo hướng khác: không có danh mục tỷ giá. Giao dịch ngoại tệ nhập số tiền Việt và số tiền ngoại tệ, tỷ giá là số tiền Việt chia số tiền ngoại tệ, tính ở bút toán (FIN-13). FIN-02 chỉ giữ danh mục loại tiền. Lệch đặc tả 4.13, QT-53, QT-54, QT-77 đến QT-79 |


## 6. Dữ liệu nạp sẵn

Năm tệp CSV của BA đã đưa vào `finny_be/prisma/seed-data/`, chép nguyên văn từ tài liệu bàn giao (trang bản 10, ngày 11/12/2026), giữ nguyên tên tệp. Tệp có ký tự BOM ở đầu; code đọc phải bỏ ký tự này. BA cập nhật thì chép lại, không sửa tay.

| Tệp | Số dòng | Cột | Nạp vào |
| --- | --- | --- | --- |
| `nap-san-tai-khoan-tt99.csv` | 195 (71 cấp 1, 114 cấp 2, 10 cấp 3; tệp bản `d246e9e`, 22/12/2026) | 17 cột: số hiệu, tên, tên tiếng Anh, tài khoản cấp trên, loại, tính chất số dư, bảy chiều theo dõi, khoản mục tiền tệ có gốc ngoại tệ, khóa ghi sổ, mức kiểm soát lập tay, tài khoản MISA cũ (Thông tư 133) | `accounts` (16 cột đầu, giống bản 17/12/2026); cột cuối để tính tài khoản Finny của `misa_accounts` |
| `nap-san-tai-khoan-misa.csv` | 118 (bản `d246e9e`, 22/12/2026) | số hiệu tài khoản MISA, tên tài khoản MISA | `misa_accounts` |
| `nap-san-nghiep-vu-mau.csv` | 87 dòng định khoản của 56 nghiệp vụ | mã, tên, loại chứng từ, từ khóa, số thứ tự dòng, tài khoản Nợ, tài khoản Có, cách tính số tiền, diễn giải dòng | `sample_entries`, `sample_entry_lines` |
| `nap-san-mau-bao-cao.csv` | 174 | mẫu báo cáo, thứ tự, mã số, tên chỉ tiêu, dòng tổng, công thức, ghi âm, chỉ tiêu cấp trên (bản fb1f16c của repo BA, 23/12/2026) | `report_lines` |
| `nap-san-dong-gan-chi-tieu.csv` | 155 (B01 111, B02 23, B03 21) | mẫu báo cáo, mã số, tài khoản, cách lấy số, tài khoản đối ứng, dấu, kỳ hạn; bản fa60771 của repo BA (23/12/2026, issue #77) | `report_line_accounts` |
| `nap-san-anh-xa-luu-chuyen-tien.csv` | 84 | chiều, tài khoản đối ứng, nghiệp vụ mẫu, mã chỉ tiêu, tên chỉ tiêu | `cash_flow_mappings` |

**Bản 23/12/2026 (US-13).** Bốn tệp của BA ở bản `8d57d9a` nằm trong thư mục riêng `finny_be/prisma/seed-data/2026-12-23/`, cùng `nap-san-anh-xa-luu-chuyen-tien.csv` 93 dòng do dev chép từ Bảng 4.19b của đặc tả (BA không có tệp này). Tệp ở bảng trên giữ nguyên từng byte vì migration đã merge sinh ra từ chúng. Không có migration nạp lại: database dựng từ migration mang dữ liệu cũ, rồi lệnh `node dist/seed-update.js` so hai bản tệp và đổi những dòng người dùng chưa sửa ([operations.md mục 13](../../../operations.md#13-cập-nhật-dữ-liệu-nạp-sẵn)).

| Bước của lệnh | Bảng | Đổi gì | Sau bước |
| --- | --- | --- | --- |
| `account-attributes` | `accounts` | ba cột mới của 33 tài khoản nạp sẵn và của tài khoản con người dùng đã thêm dưới chúng | |
| `account-chart-23-12` | `accounts` | tính chất số dư của 1381, 1383, 3381, 3387; thêm 5112, 5118, 215121, 215122 | 199 tài khoản nạp sẵn |
| `report-lines-23-12` | `report_lines`, `report_line_accounts` | B01 411 thôi là dòng tổng; đổi 12, thêm 9 dòng gắn | 164 dòng gắn nạp sẵn |
| `sample-entries-23-12` | `sample_entry_lines` | 29 dòng của 24 nghiệp vụ sang 1111, 1121, 3341 | 87 dòng |
| `cash-flow-mappings-23-12` | `cash_flow_mappings` | thêm 11 dòng nối | 95 dòng nối nạp sẵn |
| `misa-lookup-23-12` | `misa_accounts` | tài khoản Finny của 7 dòng tra | 95 dòng có, 23 dòng trống |

Để lại tới khi TASK-1306 xong: xóa hai dòng nối 413 (bước `cash-flow-mappings-413` đã viết, chưa nằm trong danh sách chạy, sau đó còn 93 dòng) và xóa 4131, 4132 (197 tài khoản, 22 dòng tra trống).

Còn thiếu. BA đã trả lời năm mục đầu ngày 14/12/2026 và mục 6 ngày 15/12/2026 trên trang câu hỏi gửi BA; trạng thái từng mục ở bảng dưới:

| # | Thiếu gì | BA trả lời | Trạng thái |
| --- | --- | --- | --- |
| 1 | Tệp tài khoản thiếu tính chất số dư, bảy chiều theo dõi, khoản mục tiền tệ có gốc ngoại tệ, tên tiếng Anh | BA sẽ bổ sung các cột này, mỗi chiều ghi Có hoặc Không. Tệp gửi lại tách 413 thành 4131 (không khóa ghi sổ) và 4132 (khóa) cho khớp QT-11 b, và có thêm 5111, 5113, 5211, 5212, 5213 | xong 17/12/2026: tệp 195 dòng, nạp bằng migration `20261217090000_fin02_seed_accounts` |
| 2 | Tệp mẫu báo cáo thiếu dòng tổng, công thức, ghi âm | Tệp đầy đủ có 7 cột, thêm Dòng tổng, Công thức, Ghi âm; 39 dòng tổng đều có công thức, 16 chỉ tiêu Ghi âm. Trang bàn giao đính nhầm bản 4 cột, BA sẽ đính lại | xong: tệp 8 cột có ở `docs/tep-nap-san/` của repo BA (bản fb1f16c) |
| 3 | Dòng gắn tài khoản nạp sẵn của B01, B02 | Tệp đã có: `nap-san-dong-gan-chi-tieu.csv`, 155 dòng, đủ cột tài khoản, cách lấy số, tài khoản đối ứng, dấu, kỳ hạn. Trang quên đính, BA sẽ đính lại | xong 23/12/2026 (issue #63 ở finny-tai-lieu-ba): tệp 151 dòng, gồm cả 21 dòng B03; cùng ngày BA đổi thành 155 dòng (issue #77, bảo hiểm và kinh phí công đoàn lấy số từng tài khoản chi tiết); BA trả lời issue #73: tệp giữ nguyên, QT-26 áp cho đúng 7 số hiệu và 333 được thêm hai cách từng tài khoản chi tiết |
| 4 | Nghiệp vụ mẫu không có hạng mục chi phí và diễn giải chung | Đúng: 56 nghiệp vụ nạp sẵn để trống hai ô này | xong |
| 5 | Bảng nối lưu chuyển tiền 84 hay 85 dòng | Release 0 nạp 84 dòng trong tệp. Dòng 85 nạp từ Release 2, tài khoản đúng là 332, không phải 338 | xong |
| 7 | Chỉ tiêu cấp trên của từng chỉ tiêu báo cáo (để hiện cây chỉ tiêu ở 4.5) | Tệp mẫu báo cáo có cột Chỉ tiêu cấp trên; QT-24 e: cây dựng từ cột này, không suy từ công thức | xong: nạp `report_lines.parentId` bằng migration `20261223090100_fin02_seed_report_lines` |
| 6 | Danh mục tài khoản MISA theo Thông tư 133 và bảng gợi ý nối Thông tư 99 sang Thông tư 133 | 15/12/2026: Finny vẫn nạp sẵn cả hai, như đặc tả v1.70; tệp tài khoản Thông tư 99 giữ hai cột MISA (tài khoản MISA gợi ý, trạng thái chọn). Kiểm cùng ngày: tài liệu bàn giao vẫn là v1.68, tệp tài khoản chỉ có sáu cột, chưa có tệp danh mục tài khoản MISA | xong 23/12/2026: BA bỏ bảng gợi ý nối, thay bằng bảng tra một chiều; tệp 118 tài khoản và tệp tài khoản 17 cột ở bản `d246e9e` |

Khi BA đính lại tệp (chủ dự án chốt 24/12/2026): chép vào một thư mục mới trong `finny_be/prisma/seed-data/`, đặt tên theo ngày, và viết một bước của lệnh `seed-update`; không sinh migration dữ liệu mới, không sửa migration và tệp đã merge.

## 7. Các bước làm

1. Chốt các quyết định còn lại ở mục 5. Ghi quyết định 1 thành `docs/decisions/DEC-003`.
2. Thêm enum và hằng số vào `packages/shared`, rồi `pnpm --filter @finny/shared build`.
3. Với mỗi đợt ở mục 4:
   - sửa `schema.prisma`, sinh migration bằng `prisma migrate dev`;
   - thêm SQL tay cho partial unique, `NULLS NOT DISTINCT`, `CHECK`, rồi chạy lại `prisma migrate dev` để chắc không sinh lệnh xóa;
   - viết dữ liệu nạp trong `prisma/seed.ts`, chạy lại được nhiều lần không sinh dòng trùng;
   - viết test: unit cho logic, e2e cho mọi luật chống ghi đồng thời (số hiệu trùng, một ngân hàng mặc định, một đề nghị đang chờ, khóa kỳ hai lần).
4. Chạy `pnpm lint`, `pnpm prettier`, `pnpm type-check`, `pnpm test` trong `finny_be`. Test e2e chạy trên Postgres và Redis thật theo `docker-compose.test.yml`.
5. Mỗi đợt một story, một PR vào `develop`.

Thứ tự đợt là thứ tự story, xếp theo phụ thuộc (bảng ở đầu mục 4): đợt 1 và 2 không phụ thuộc đợt nào; đợt 3 cần tài khoản; đợt 4 và 5 cần năm tài chính và bảng xác nhận; đợt 6 đến 10 cần tài khoản, rồi lần lượt hạng mục chi phí, loại chứng từ và nghiệp vụ mẫu (đợt 8 còn cần quy chế và khóa kỳ); đợt 11 cần tài khoản, loại tiền, hạng mục chi phí và danh bạ đối tác của FIN-03.

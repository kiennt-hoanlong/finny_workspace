```yaml
user_story:
  id: US-18-lenh-quan-tri-gan-tgd-va-cap-lai-mat-khau-tam
  group: fin-01
  title: "Lệnh quản trị dựng sẵn: gán vai trò Tổng giám đốc và cấp lại mật khẩu tạm cho quản trị viên quên mật khẩu, theo văn bản của Tổng giám đốc"
  status: DONE
  sources:
    rules: "finny-tai-lieu-ba (repo anhdt-mindra/finny-tai-lieu-ba) docs/r0-fin-01.md, nhánh main, commit fe30856 (bản v0.5.0, đặc tả FIN-01 v3.34): QT-04, QT-07 c, QT-08 c, QT-10 b, QT-16.3 a, QT-24 d, QT-27 c, QT-43.4, QT-43.7 b, QT-45.1 b e, QT-45.3 d, QT-46.7 a, QT-48 b d, QT-48a c, QT-48b, Bảng 3.3a dòng 19, Bảng 3.4 (bước 2, 4, 5, 6; ngoại lệ 3a đến 3f). Các dòng này giống hệt bản v0.4.0 (so SHA-256 ngày 2026-12-30). Nhật ký: FIN-21 dòng 3a 'Người chạy lệnh, văn bản'"
    figma: "không có màn hình trong story này"
  tasky: "chờ: Tasky MCP không khởi động được ngày 2026-12-30"
  requested_by: "QC (phiếu 1230-151259): ba test case FIN-01 chờ hai việc này của lệnh QT-48"
  in_scope: "Hai việc mới của lệnh quản trị dựng sẵn ở US-15: gán vai trò Tổng giám đốc (--job assign-ceo) và cấp lại mật khẩu tạm cho quản trị viên quên mật khẩu (--job reissue-password). Đủ bước 2 đến 6 của Bảng 3.4 cho hai việc, các ngoại lệ áp dụng cho chúng (3a, 3b, 3c, 3d cho cấp lại mật khẩu tạm, 3e vế gán Tổng giám đốc, các vế của 3f), mẫu thông báo kiểm soát của hai việc (Bảng 3.3a dòng 19), nhật ký, hướng dẫn chạy ở docs/operations.md mục 14. Tách câu kết quả bước 6 theo từng việc (mục Để lại sau của plan US-15)."
  out_of_scope: "Đổi email và giao quyền quản trị (hai việc cuối của QT-48a c), cùng vế 3e của giao quyền quản trị, vế 3f 'không gỡ được vai trò' và tham số các vai trò cần gỡ: chưa có story. Tin Lark nhờ Nhân sự nối hồ sơ khi người được gán chưa có hồ sơ ở pháp nhân đó (QT-02 c, Bảng 3.3c): kênh Lark chưa có, màn hình Gán vai trò cũng chưa gửi tin này. Kiểm người ký có đúng là Tổng giám đốc (QT-48a a): như US-15, người chạy lệnh đối chiếu bản giấy. Cách màn hình nhật ký và Lịch sử thay đổi hiện người chạy lệnh (FIN-21 QT-08 b)."
  depends_on: [US-15-lenh-quan-tri-mo-khoa-theo-van-ban, US-08-vai-tro-ma-tran-quyen-va-ra-soat]
  acceptance_criteria:
    - "Gán Tổng giám đốc: chạy lệnh với đủ thông tin văn bản thì người được giao giữ vai trò Tổng giám đốc ở từng pháp nhân trong văn bản, các vai trò khác giữ nguyên, mọi phiên của người đó kết thúc; cửa sổ lệnh hiện câu bước 6 'Đã gán vai trò Tổng giám đốc cho Trưởng bộ phận chiến lược tại Mindra theo văn bản số 12/2027', nhiều pháp nhân thì liệt kê; mã thoát 0 (Bảng 3.4 bước 4, 6; QT-07 c)"
    - "Gán Tổng giám đốc không cần điều kiện của QT-48 b, không cần hồ sơ nhân viên ở pháp nhân đó, chạy được với pháp nhân đang ngừng hoạt động; người chưa giữ vai trò nào thì pháp nhân đầu tiên trong văn bản thành pháp nhân mặc định (QT-48 d, QT-45.1 e, QT-16.3 a, QT-08 c)"
    - "Gán Tổng giám đốc dừng, không đổi gì, số văn bản chưa bị dùng, khi: tài khoản Đã khóa (câu 3f 'đã bị khóa'); người được giao đã giữ Tổng giám đốc ở một pháp nhân trong văn bản (câu 3f 'đã giữ vai trò này tại ...'); còn giữ Kế toán, Kế toán trưởng ở pháp nhân đó hoặc Quản trị ở bất kỳ pháp nhân nào (câu 3e); đã nghỉ việc hoặc đã ghi ngày nghỉ việc ở pháp nhân trong văn bản (câu 3f nghỉ việc)"
    - "Cấp lại mật khẩu tạm: tài khoản Đang hoạt động của quản trị viên ở mọi pháp nhân trong văn bản được đặt mật khẩu tạm mới hạn 24 giờ, phải đổi mật khẩu, mật khẩu cũ không dùng được, khóa tạm và số lần sai bị xóa, mọi phiên kết thúc; chủ tài khoản nhận đúng một email mật khẩu tạm; cửa sổ lệnh hiện 'Đã cấp lại mật khẩu tạm cho Quản trị viên tại Mindra theo văn bản số 12/2027', mã thoát 0; mật khẩu tạm không hiện ở cửa sổ lệnh (Bảng 3.4 bước 4, 6; QT-04)"
    - "Cấp lại mật khẩu tạm dừng, không đổi gì, khi: tài khoản Đã khóa, kể cả khóa khẩn (câu 3f 'đã bị khóa'); pháp nhân trong văn bản còn quản trị viên đang hoạt động khác mà văn bản không ghi người đó quên mật khẩu hay vắng mặt dài (câu 3d); người được giao không giữ vai trò Quản trị ở pháp nhân trong văn bản (câu đã chốt của US-15); đã nghỉ việc hoặc đã ghi ngày nghỉ việc (câu 3f)"
    - "Cả hai việc: mọi Tổng giám đốc đang hoạt động, trừ người được giao, nhận một thông báo kiểm soát theo mẫu dòng 19 của Bảng 3.3a ('vừa gán vai trò Tổng giám đốc cho ...', 'vừa cấp lại mật khẩu tạm cho ...'); nhật ký có dòng của lệnh kèm họ tên người chạy, số và ngày văn bản; số văn bản dùng một lần như US-15 (Bảng 3.3a, QT-48b c d, FIN-21 dòng 3a)"
    - "Cấp lại mật khẩu tạm mà email gửi lỗi: hiện câu đã chốt, mã thoát 2, số văn bản tính là đã dùng; tài khoản mở khóa bằng lệnh mà email lỗi giờ lấy lại được mật khẩu tạm bằng văn bản mới và việc cấp lại mật khẩu tạm (gỡ giới hạn đã ghi ở US-15)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Phần chung của lệnh (US-15) đã sẵn; còn câu kết quả, kiểu kết quả và mẫu thông báo gắn với việc mở khóa: phải tách theo từng việc"
      - "Phần riêng của một việc chỉ trả được một dòng nhật ký; gán Tổng giám đốc cần một dòng cho mỗi pháp nhân, cộng dòng pháp nhân mặc định"
      - "Gán vai trò trên màn hình từ chối vai trò Tổng giám đốc và pháp nhân đang ngừng hoạt động; lệnh cần lối ghi riêng"
    last_verified: 2026-12-30
```

## Các ca QC sẽ chạy trên TEST

QC đưa số văn bản sau. Bảng dưới nói lệnh làm gì với từng ca, theo dữ liệu lúc chạy. Không có ca nào bị đặc tả chặn sẵn.

| Ca | Lệnh | Chạy được khi | Dừng khi |
| --- | --- | --- | --- |
| Gán Tổng giám đốc cho "RunB Kiểm thử 46" tại RUNB73 | `--job assign-ceo --company RUNB73` | tài khoản không Đã khóa, chưa nghỉ việc, không có ngày nghỉ việc ở RUNB73, chưa giữ Tổng giám đốc ở RUNB73 | còn giữ Kế toán hoặc Kế toán trưởng ở RUNB73, hoặc Quản trị ở bất kỳ pháp nhân nào: câu 3e |
| Gán Tổng giám đốc cho "RunB Kiểm thử 51" tại RUNB75 | `--job assign-ceo --company RUNB75` | như trên | **người này là quản trị viên của RUNB91 (ca cuối) thì lệnh dừng ở 3e**: "RunB Kiểm thử 51 còn giữ vai trò Quản trị. Hãy bổ sung văn bản ghi các vai trò cần gỡ" (QT-45.1 b) |
| Gán Tổng giám đốc cho "RunB Kiểm thử 46" tại HL | `--job assign-ceo --company HL` | như trên; Tổng giám đốc ở RUNB73 từ ca đầu không cản | như trên |
| Cấp lại mật khẩu tạm cho "RunB Kiểm thử 51", quản trị viên của RUNB91 | `--job reissue-password --company RUNB91` | tài khoản Đang hoạt động, giữ Quản trị ở RUNB91; RUNB91 không còn quản trị viên đang hoạt động khác, hoặc văn bản ghi người đó quên mật khẩu, vắng mặt dài (`--admins-unavailable`) | tài khoản Đã khóa (dùng `--job unlock`); RUNB91 còn quản trị viên khác mà văn bản không ghi lý do: câu 3d |

Người được gán Tổng giám đốc không cần hồ sơ nhân viên ở pháp nhân đó: QT-45.1 e chỉ đòi hồ sơ với Kế toán, Kế toán trưởng, Thủ quỹ, Nhân sự.

## Open questions for PO

Không còn câu nào chờ. Bảy câu dưới đây **đã tự chốt ngày 2026-12-30 theo hướng hợp lý nhất, như cách US-15 đã làm; đặc tả BA chưa ghi, không tạo issue BA**. BA ghi khác thì sửa câu chữ ở `ADMIN_COMMAND_TEXT` (`finny_be/src/modules/admin-command/admin-command.report.ts`) và điều kiện ở `decideReissue`, `decideCeoAssignment` (`admin-command.rules.ts`).

1. **(đã chốt) Gán Tổng giám đốc mà người được giao còn giữ vai trò bị cấm (3e) thì làm sao?**
   Lệnh dừng với câu 3e, nêu mọi vai trò còn giữ: "Trưởng bộ phận QC còn giữ vai trò Kế toán. Hãy bổ sung văn bản ghi các vai trò cần gỡ". Việc gán Tổng giám đốc của lệnh chưa nhận tham số các vai trò cần gỡ: Bảng 3.4 bước 4 chỉ ghi "gỡ các vai trò ghi trong văn bản" cho việc giao quyền quản trị, và việc gỡ còn kéo theo vế 3f "không gỡ được vai trò" (QT-11, QT-38). Cách làm bây giờ: quản trị viên gỡ vai trò đó trên màn hình Gán vai trò (người giữ Quản trị tự gỡ được, QT-45.3 a), rồi chạy lại cùng số văn bản (lệnh dừng chưa dùng số).

2. **(đã chốt) Tên vai trò ở câu cửa sổ lệnh và ở thông báo khi vai trò đã đổi tên hiển thị?**
   Câu cửa sổ lệnh (bước 6, câu 3e) dùng tên hiển thị, như mọi câu báo (QT-24 d). Thông báo kiểm soát dùng tên hiển thị kèm tên gốc trong ngoặc khi hai tên khác nhau, như mọi thông báo về vai trò (QT-24 d, Bảng 3.3a).

3. **(đã chốt) Văn bản ghi nhiều pháp nhân mà người được giao đã giữ Tổng giám đốc ở một trong đó?**
   Dừng cả lệnh, không gán ở pháp nhân nào (Bảng 3.4: có một lỗi thì không đổi gì). Câu 3f nêu những pháp nhân đã giữ: "Người được giao đã giữ vai trò này tại Mindra. Hãy kiểm tra lại văn bản" (nhiều nơi thì "tại Hoàn Long, Mindra").

4. **(đã chốt) Cấp lại mật khẩu tạm cho ai?**
   Cho tài khoản không Đã khóa (Đang hoạt động, kể cả đang khóa tạm) của người giữ vai trò Quản trị ở mọi pháp nhân trong văn bản (QT-48a c "cho quản trị viên quên mật khẩu"). Không giữ thì dừng với câu đã chốt ở US-15: "Người được giao không giữ vai trò Quản trị tại Mindra. Hãy kiểm tra lại văn bản". Tài khoản Đã khóa, kể cả khóa khẩn, dừng với câu 3f "Tài khoản của người được giao đã bị khóa. Hãy kiểm tra lại văn bản": việc của nó là mở khóa.

5. **(đã chốt) Cấp lại mật khẩu tạm xong mà email gửi lỗi thì hiện câu gì?**
   Như câu 4 của US-15: "Đã cấp lại mật khẩu tạm cho Quản trị viên tại Mindra theo văn bản số 12/2027. Chưa gửi được mật khẩu tạm tới quantri@mindra.vn", mã thoát 2, số văn bản tính là đã dùng, không tự gửi lại. Cách lấy lại: quản trị viên khác bấm Cấp mật khẩu tạm; không còn ai thì chạy lại việc này với văn bản mới.

6. **(đã chốt) Gán Tổng giám đốc có gửi thông báo dòng 1 của Bảng 3.3a (gán vai trò trên màn hình), hay cấp lại mật khẩu tạm có gửi dòng 4, 5 không?**
   Không. Hai việc của lệnh chỉ gửi dòng 19 (lệnh quản trị dựng sẵn) cho mọi Tổng giám đốc đang hoạt động, trừ người được giao (QT-46.7 a), như việc mở khóa ở US-15. Các dòng kia là việc của quản trị viên trên màn hình.

7. **(đã chốt) `--admins-unavailable` với việc gán Tổng giám đốc?**
   Lệnh từ chối như một tham số sai dạng (in cách dùng, mã thoát 1). Gán Tổng giám đốc không cần điều kiện của QT-48 b (QT-48 d), nên tham số này không có nghĩa ở việc đó; nhận im lặng sẽ làm người chạy tưởng lệnh đã xét.

## Đặc tả chưa ghi, đã làm theo màn hình

- Nhật ký của gán Tổng giám đốc: mỗi pháp nhân một dòng thêm vai trò, cùng dạng với lần gán trên màn hình (để thẻ Lịch sử thay đổi đọc như nhau); người chưa giữ vai trò nào thì thêm một dòng đổi pháp nhân mặc định (QT-08 c). Cấp lại mật khẩu tạm: một dòng như nút Cấp mật khẩu tạm.
- Kết thúc phiên: gán Tổng giám đốc ghi lý do "đổi vai trò", cấp lại mật khẩu tạm ghi lý do "cấp lại mật khẩu", như hai việc đó trên màn hình (QT-07 c).

Last synced: 2026-12-30

```yaml
user_story:
  id: US-02-nam-tai-chinh-va-ky
  group: fin-02
  title: "Năm tài chính và kỳ: mở năm và sinh kỳ tháng, chọn kỳ đầu tiên dùng Finny, sửa và xóa năm, điền ngày phát hành báo cáo tài chính lần đầu"
  status: DRAFT
  sources:
    use_case: "finny-tai-lieu-ba/docs/r0-fin-02.md mục 4.3 (bản 17/12/2026, commit 8586a38). Bản chép docs/product/release-0/fin-02/uc-4-03-mo-nam-tai-chinh-va-sinh-ky-ke-toan.md là v1.68, đã cũ ở ba chỗ: chế độ kế toán version MISA (nay là Thông tư 99), đoạn Release 4 của ngày phát hành (đã bỏ), nhãn Pháp nhân (đặc tả nay ghi Công ty). Chữ của TASK-1247 đối chiếu bản fb1f16c, 23/12/2026"
    sequence: "docs/product/release-0/fin-02/sequences.md#5-mở-năm-tài-chính, #6-sửa-năm-ngày-phát-hành-báo-cáo-tài-chính-xóa-năm"
    database: "docs/product/release-0/fin-02/database.md, đợt 2 (fiscal_years, accounting_periods, companies.firstPeriodStart); migration đã có trên develop"
    figma: "383:851"
    figma_frames:
      - "673:136898 Năm và kỳ, mở năm tài chính: hộp thoại Mở năm tài chính của năm đầu tiên (đủ ô, có Kỳ đầu tiên dùng Finny); phía sau là trang danh sách năm khi chưa có năm"
      - "752:25603 Mở năm tài chính bị chặn: hộp thoại mở năm tiếp theo, câu báo lỗi hiện đỏ dưới ô (5a); phía sau là trang danh sách năm có dữ liệu (thẻ Năm tài chính, bảy cột, nhãn công ty cạnh tiêu đề)"
      - "752:25863 Năm đầu tiên khác 12 tháng: hộp hỏi lại (5d, 5e1); phía sau là trạng thái trống 'Chưa có năm tài chính'"
      - "752:26035 Sửa năm tài chính: hộp thoại sửa khi các ô ngày bị khóa, ô Ngày phát hành có lỗi 3a, ô tệp có nút Gỡ"
      - "752:24732 (mục 4.4) Lịch sử kỳ và kiểm tra sổ: phần nền là trang Danh sách kỳ của năm (đường dẫn Danh mục › Năm và kỳ › 2027, bảng 12 kỳ); story này dùng bảng đó, không có cột thao tác khóa kỳ"
      - "383:700 Lối vào Danh mục: trang liệt kê các danh mục, có mục Năm tài chính và kỳ kế toán"
      - "Khung tham chiếu, không làm: 757:31233 và 757:31373 (màn dùng chung của FIN-14, cách điền ngày phát hành từ Release 4), 757:31506 (Xác nhận của Tổng giám đốc, story 3), 757:31639 (Số dư đầu kỳ, BA đã bỏ)"
  tasky: TASK-1218, TASK-1247
  in_scope: "UC 4.3: luồng chính bước 1 đến 7 với 3a, 5a đến 5g, 5e1; luồng sửa bước 1, 2 với 1a, 1b; điền ngày phát hành và tệp báo cáo lần đầu (bước 3, 3a, 3e) kèm thông báo kiểm soát cho Tổng giám đốc; xóa năm (bước 4, 4a phần lựa chọn chính sách và lịch sử khóa kỳ, 4b). Trang Lối vào Danh mục (chỉ hiện mục đã có màn hình và người dùng có quyền Xem), trang danh sách năm, trang danh sách kỳ của năm (chỉ xem), API, kiểu dùng chung, mã lỗi, tải tệp đính kèm tối đa 20 MB, kiểm ô quyền FIN-02 (Xem, Tạo, Sửa, Xóa) và vai trò Kế toán trưởng cho ô kỳ đầu tiên, ghi nhật ký."
  out_of_scope: "Sửa ngày phát hành đã điền, thay tệp, Rút đề nghị (3b phần sửa, 3c): US-03, khi có đề nghị chờ Tổng giám đốc xác nhận; tới lúc đó ô ngày phát hành đã điền chỉ xem. Nhắc mỗi tuần khi quá hạn điền ngày phát hành (3d, QT-87 e): US-05, chung việc chạy theo lịch với nhắc quá hạn khóa kỳ và cần tham số của US-04. Khóa, mở lại kỳ, lịch sử, kiểm tra sổ: US-05. Các luật cần bút toán, chứng từ (khóa ô khi năm đã có bút toán, khóa ô kỳ đầu tiên sau lần ghi sổ đầu tiên, 4a phần bút toán và chứng từ, mang số dư sang năm sau QT-18 b): chờ FIN-13, ghi ở mục Việc để lại của index. Mục của FIN-02 trong báo cáo ngoại lệ hằng tháng (QT-85)."
  depends_on: [US-01-he-thong-tai-khoan, FIN-01 US-01-nhat-ky-truy-cap, FIN-01 US-03-kiem-quyen-va-chuyen-phap-nhan]
  acceptance_criteria:
    - "Người có quyền Xem mở Danh mục › Năm và kỳ thấy danh sách năm của công ty đang làm việc, năm mới nhất ở trên, mỗi dòng có năm, ngày bắt đầu, ngày kết thúc, hai chế độ kế toán, trạng thái, số kỳ đã khóa trên tổng số kỳ; lọc được theo trạng thái; chưa có năm thì hiện trạng thái trống; mở một năm thấy danh sách kỳ (bước 1, 7, QT-23)"
    - "Bấm Mở năm tài chính: công ty chưa có năm thì biểu mẫu điền năm hiện tại, bắt đầu 01/01 và có ô Kỳ đầu tiên dùng Finny; đã có năm thì điền năm kế tiếp, ngày bắt đầu liền sau năm trước, dài 12 tháng; hai ô chế độ kế toán chỉ xem; đổi Năm thì hai ngày điền lại (bước 2, 3, 3a, QT-13, QT-15)"
    - "Lưu năm hợp lệ thì có năm Đang mở cùng các kỳ tháng phủ kín năm, đánh số từ 1; năm đầu tiên thì các kỳ trước kỳ đầu tiên dùng Finny ở trạng thái Đã khóa, không có người khóa; hiện câu báo kèm số kỳ và mở danh sách kỳ; hai người cùng mở một năm thì chỉ một người lưu được (bước 6, 7, QT-14, QT-14.1 c, QT-93 a)"
    - "Biểu mẫu chặn và hiện đúng câu báo khi năm đã có, ngày bắt đầu không liền sau năm trước, mở lùi trước năm đầu tiên, ô Năm không khớp ngày kết thúc, năm sau năm đầu không bắt đầu ngày đầu quý hoặc không dài đúng 12 tháng, năm đầu quá 15 tháng, ngắn hơn 90 ngày hoặc không kết thúc ngày cuối quý, bản chụp thông báo quá 20 MB (5a, 5b, 5c, 5d, 5e, 5f, 5g)"
    - "Năm đầu tiên từ 90 ngày đến 15 tháng mà khác 12 tháng, hoặc không bắt đầu ngày đầu quý, thì hiện hộp hỏi lại; bấm Mở năm thì lưu, bấm Không thì về biểu mẫu với dữ liệu giữ nguyên; kỳ đầu của năm bắt đầu giữa tháng chạy từ ngày đó đến hết tháng (5d, 5e1, QT-13 d, QT-93 d)"
    - "Ô Kỳ đầu tiên dùng Finny chỉ người giữ vai trò Kế toán trưởng tại công ty chọn được; người khác thấy ô chỉ xem kèm ghi chú, lệnh gửi thẳng bị từ chối; đổi Năm hoặc hai ngày thì ô về kỳ 1 (3a, QT-14.1 a, kiểm thêm khi nghiệm thu)"
    - "Sửa năm: sửa được mọi trường trừ công ty và chế độ kế toán, kiểm lại như lúc mở, chặn khi năm không còn nối liền năm trước hoặc năm sau, sinh lại các kỳ chưa khóa; đổi kỳ đầu tiên thì sinh lại toàn bộ kỳ của năm đầu; năm có kỳ từng khóa ngoài kỳ khóa sẵn thì ô Năm, hai ô ngày và ô kỳ đầu tiên chỉ xem, lệnh gửi thẳng bị từ chối, vẫn sửa được thông báo cơ quan thuế (luồng sửa 1, 2, 1a, 1b, QT-15 c, QT-14.1 e, QT-93 h)"
    - "Người có quyền Sửa điền ngày phát hành báo cáo tài chính lần đầu kèm tệp: chặn khi ngày không sau ngày kết thúc năm hoặc ở tương lai, khi tệp quá 20 MB; thiếu tệp vẫn lưu, năm hiện nhãn Thiếu tệp và có lời nhắc; lưu xong Tổng giám đốc nhận thông báo kiểm soát (luồng sửa 3, 3a, 3e, QT-87 a, b, QT-84)"
    - "Người có quyền Xóa xóa được năm trống ở đầu hoặc cuối sau khi xác nhận, các kỳ xóa theo, xóa năm đầu tiên thì kỳ đầu tiên dùng Finny của công ty được bỏ; bị chặn với đúng câu báo khi năm đã có lựa chọn chính sách hoặc lịch sử khóa kỳ, hoặc năm nằm giữa hai năm khác (luồng sửa 4, 4a, 4b, QT-16, QT-93 b, d)"
    - "Bấm Danh mục trên menu mở trang Lối vào: chỉ hiện mục đã có màn hình mà người dùng có quyền Xem (Hệ thống tài khoản, Năm và kỳ, Danh bạ đối tác), tên mục theo tên màn hình trong đặc tả, nhóm hết mục thì ẩn; biểu mẫu đã nhập dữ liệu mà bấm Hủy thì hỏi lại trước khi đóng (issue #12, issue #8, FIN-01 mục 6 dòng 19 g)"
    - "Mỗi nút chỉ hiện với người có đúng ô quyền (Mở năm: Tạo, Sửa: Sửa, Xóa: Xóa); thiếu quyền mà gọi thẳng thì bị từ chối và ghi nhật ký Bị từ chối; công ty ngừng hoạt động thì chỉ xem; mở, sửa, xóa năm và điền ngày phát hành đều ghi nhật ký kèm giá trị trước và sau (QT-63, QT-62, FIN-01 QT-16)"
    - "TASK-1247: hộp xác nhận xóa năm ghi đúng chữ của đặc tả bản fb1f16c, 23/12/2026, chỉ đổi chữ (luồng sửa 4, QT-93 d)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Bảng fiscal_years, accounting_periods và cột companies.firstPeriodStart đã có (migration đợt 2 trên develop); chưa có module backend, kiểu và mã lỗi trong @finny/shared, feature và trang frontend."
      - "Tải tệp mới chỉ có cho hồ sơ nhân viên (đổi tài khoản nhận lương); chưa có đường tải tệp cho danh mục FIN-02."
      - "Chưa có loại thông báo kiểm soát cho việc điền ngày phát hành lần đầu (Bảng 3.1 dòng 26)."
      - "Chưa có trang Lối vào Danh mục (Figma 383:700): /catalogs đang chuyển thẳng tới Hệ thống tài khoản, nên chưa có đường tới Năm và kỳ."
      - "Chưa có FIN-13: không có bút toán, chứng từ, số dư, nên QT-15 c phần bút toán, QT-14.1 e phần ghi sổ, 4a phần bút toán và chứng từ, QT-18 b chưa làm được."
      - "Figma chưa vẽ: nút Sửa và Xóa trên dòng năm, bộ lọc trạng thái, hộp xác nhận xóa, câu báo khi xong, ghi chú 'Chỉ Kế toán trưởng chọn được kỳ đầu tiên', nhãn Thiếu tệp, ô Tệp báo cáo tài chính đã nộp, biểu mẫu sửa khi năm chưa bị khóa ô. BA trả lời 17/12/2026 (issue #9, #11): làm ngay theo đặc tả với cách bố trí dev đề xuất, bản dev là chuẩn, thiết kế vẽ bổ sung theo."
      - "Figma ghi khác đặc tả ở ba chỗ (hộp hỏi năm đầu, Thông tư 133 ở ô version MISA, nút Hủy hay Không). BA trả lời 17/12/2026 (issue #8): theo đặc tả, biểu mẫu dùng nút Hủy."
      - "TASK-1247: câu hộp xác nhận xóa năm trong locale fiscal-year còn chữ trước bản fb1f16c."
    last_verified: 2026-12-23
```

## Open questions for PO

1. **(đã trả lời 17/12/2026) issue #8 ở finny-tai-lieu-ba: ba chỗ Figma ghi khác chữ của đặc tả.**
   Trả lời: hộp hỏi năm đầu dùng đúng câu 5d với nút Mở năm và Không; ô version MISA hiện Thông tư 99; biểu mẫu dùng nút Hủy, Không chỉ dùng trong hộp hỏi. Biểu mẫu đã nhập dữ liệu mà bấm Hủy thì hỏi "Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?" với nút Ở lại và Vẫn rời đi; chưa nhập gì thì đóng ngay.

2. **(đã trả lời 17/12/2026) issue #9 ở finny-tai-lieu-ba: các ô của biểu mẫu mở năm và sửa năm, ô tệp báo cáo đã nộp, nhãn Thiếu tệp.**
   Trả lời: cả hai biểu mẫu hiện đủ trường của Bảng 4.3 theo bố cục khung 673:136898; mở năm nhập được cả thông báo cơ quan thuế, ngày phát hành và tệp báo cáo; ô tệp báo cáo nằm ngay dưới ô ngày phát hành; nhãn Thiếu tệp hiện trên dòng của năm cạnh trạng thái, gắn tệp xong thì mất.

3. **(đã trả lời 17/12/2026) issue #10 ở finny-tai-lieu-ba: năm câu báo lỗi đặc tả chưa có chữ.**
   Trả lời: giữ câu 1, 2, 3 của dev (ngày kết thúc không sau ngày bắt đầu kiểm trước 5a đến 5g). Câu 4 đổi thành "Số văn bản thông báo cơ quan thuế tối đa 50 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại": gõ thì ô dừng ở 50 ký tự, dán thì cắt. Câu 5 dùng câu chung của Finny khi bản ghi vừa bị người khác đổi hoặc xóa (FIN-01 mục 6 dòng 7).

4. **(đã trả lời 17/12/2026) issue #11 ở finny-tai-lieu-ba: các phần Figma chưa vẽ.**
   Trả lời: làm ngay theo đặc tả, đúng bảy điểm dev đề xuất (Sửa, Xóa ở cột thao tác cuối dòng; bấm dòng năm mở danh sách kỳ; ô lọc trạng thái trên bảng; hộp xác nhận xóa chung QT-93; câu báo ở góc 5 giây; ghi chú Kế toán trưởng dưới ô; biểu mẫu sửa dùng bố cục hộp thoại mở năm; danh sách kỳ theo khung 752:24732 không có cột thao tác).

5. **(đã trả lời 17/12/2026) issue #12 ở finny-tai-lieu-ba: trang Lối vào Danh mục.**
   Trả lời: làm ở story này theo bố cục khung 383:700; mục chưa có màn hình hoặc thiếu quyền Xem thì ẩn, nhóm hết mục thì ẩn cả nhóm; tên mục theo tên màn hình trong đặc tả ("Năm và kỳ").

6. **(đã trả lời 17/12/2026) Nhắc mỗi tuần khi quá hạn điền ngày phát hành (3d) để sang US-05?**
   Trả lời: để sang US-05, làm chung việc chạy theo lịch với nhắc quá hạn khóa kỳ.

7. **(đã trả lời 17/12/2026) issue #13 ở finny-tai-lieu-ba: gắn tệp báo cáo tài chính lần đầu cho năm đang Thiếu tệp.**
   Trả lời: lưu ngay, nhãn Thiếu tệp mất, hiện "Đã lưu năm tài chính", không gửi thêm thông báo kiểm soát. Thay tệp đã có, đổi ngày, hoặc gắn tệp cùng lúc đổi ngày thì theo 3c, chờ Tổng giám đốc (story 3).

8. **(đã trả lời 17/12/2026) issue #15 ở finny-tai-lieu-ba: xóa năm tài chính đầu tiên khi còn năm sau.**
   Trả lời: kỳ đầu tiên dùng Finny về kỳ 1 của năm còn lại sớm nhất, mọi kỳ của năm đó Đang mở, Kế toán trưởng chọn lại được. Công ty đã có bút toán ghi sổ thì không xóa được năm chứa kỳ đầu tiên (câu báo riêng): phần này chờ FIN-13.

9. **(đã trả lời 17/12/2026) issue #16 ở finny-tai-lieu-ba: ba chỗ trên màn hình chưa có chữ.**
   Trả lời: giữ câu lọc không ra năm của dev; hộp thoại Sửa có dòng mô tả theo sáu trường hợp (story này làm hai trường hợp "năm đã có kỳ từng khóa", ba trường hợp cần bút toán chờ FIN-13); kỳ khóa sẵn ghi "Trước kỳ đầu tiên dùng Finny" ở cột Ghi chú. Bộ lọc trạng thái của danh sách kỳ và câu "Không tìm thấy kỳ phù hợp. Hãy đổi bộ lọc" thuộc story 5.

10. **(chờ BA, rà soát 28/12/2026) Câu của hộp Mở năm khi kỳ đầu tiên không phải kỳ 1.** Đặc tả không có nguyên văn.
   Đang dùng: "Năm tài chính đầu tiên của Hoàn Long. Lưu xong hệ thống sinh 12 kỳ tháng của năm 2026: các kỳ trước kỳ 07/2026 Đã khóa, từ kỳ 07/2026 trở đi Đang mở."

11. **(chủ dự án quyết 28/12/2026, chờ BA cập nhật đặc tả) Xóa năm chưa có bút toán, hoặc sửa ngày, kỳ đầu tiên của năm đó, thì xóa luôn dòng lệch ở kỳ của năm, kèm ghi chú và phần gắn tệp.** Đây là ngoại lệ của FIN-13 QT-58. Tệp gốc giữ trong kho theo FIN-21 QT-22.
   Lượt đối soát: xóa năm thì xóa luôn, trừ lượt còn dính dòng lệch của năm khác; sửa năm thì giữ làm lịch sử, không còn gắn kỳ.
   Hỏi BA: lượt được giữ vẫn hiện số dòng lệch lúc chạy dù các dòng đó đã xóa. Có cần ghi chú trên lượt là dòng lệch đã xóa theo năm không?

12. **(chờ BA, rà soát 28/12/2026) Năm đầu tiên chỉ có bút toán nháp hoặc đã hủy có khóa ô Kỳ đầu tiên dùng Finny không?** Đặc tả chỉ khóa ô này khi pháp nhân đã có bút toán ghi sổ (finny-tai-lieu-ba/docs/r0-fin-02/03-mo-nam-tai-chinh.md@d195d9e, phần Sửa và xóa năm, bước 2 và dòng 2 của bảng Dòng mô tả hộp Sửa năm).
   Đang làm: khóa, vì đổi kỳ đầu tiên phải sinh lại kỳ mà bút toán đang nằm trong đó.

Last synced: 2026-12-23

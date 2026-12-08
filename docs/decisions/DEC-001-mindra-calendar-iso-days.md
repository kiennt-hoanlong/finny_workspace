# DEC-001 Ngày trong Calendar và Date Input của mindra-ui là chuỗi ISO, tính theo UTC

- Status: accepted
- Date: 2026-12-08
- Story: [US-006-ocean-ready-for-dev](../features/design-system/US-006-ocean-ready-for-dev/US-006-ocean-ready-for-dev.md)

## Bối cảnh

Calendar và Date Input (US-006) cần cộng trừ ngày, tuần, tháng, năm và so sánh min/max. Nếu dùng `Date` theo giờ
máy, một ngày có thể bị lệch khi qua nửa đêm hoặc đổi giờ mùa hè, và cùng một giá trị có thể hiện khác nhau trên hai
máy ở hai múi giờ. Chứng từ kế toán chỉ cần ngày, không cần giờ.

## Quyết định

- Giá trị ngày trong props và callback là chuỗi ISO `YYYY-MM-DD` (`value`, `min`, `max`, `onValueChange`).
- Mọi phép tính ngày trong `components/calendar/calendar-month.ts` dùng `Date.UTC`, nên không phụ thuộc múi giờ.
- So sánh min/max bằng so sánh chuỗi ISO.
- Riêng "hôm nay" (`getTodayIso`, export công khai) lấy theo giờ của máy người dùng, vì người dùng hiểu "hôm nay"
  theo đồng hồ của họ.

## Hệ quả

- Backend nhận và trả ngày dạng `YYYY-MM-DD`, không kèm giờ hay múi giờ.
- Hai người ở hai múi giờ có thể thấy "hôm nay" khác nhau trong vài giờ quanh nửa đêm. Ngày đã chọn thì không lệch.
- `getTodayIso` là API công khai mới của mindra-ui; đổi chữ ký của nó là breaking change.

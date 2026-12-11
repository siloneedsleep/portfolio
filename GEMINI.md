---
description: Quy chuẩn thiết kế giao diện Nocturne Editorial & Tactile Glass (Linear / Apple style) và văn phong dành riêng cho phân khu /moonys trong repo portfolio.
---

# Quy Chuẩn Giao Diện Phân Khu `/moonys`

## Quy tắc bảo vệ Trang Chủ Gốc (`/`) — BẮT BUỘC
- **TUYỆT ĐỐI KHÔNG thay đổi giao diện hồ sơ cá nhân gốc (`/`)**: giữ nguyên `app/layout.tsx`, `app/globals.css`, `app/[locale]/**`, `components/layout/**`, `components/sections/**`, `components/ui/**`, `components/providers/**`, `components/animations/**` và `messages/**` trừ khi người dùng **yêu cầu trực tiếp và rõ ràng** việc chỉnh sửa trang hồ sơ gốc `/`.

## Quy chuẩn Nocturne Editorial & Tactile Glass (Chỉ áp dụng cho `/moonys/**`)
Khi thiết kế hoặc sửa giao diện trong phân khu `/moonys` (`app/moonys/**`, `components/moonys/**`, `src/components/moonys/**`, `components/nocturne/**`):

1. **Hệ thống Icon & Bố cục**
   - **Cấm 100% emoji hệ điều hành** làm icon trên navbar, nút bấm, tiêu đề, badge hoặc card UI. Thay toàn bộ bằng icon SVG nét mảnh từ `lucide-react` với `strokeWidth={1.5}` (riêng wire emote ID trong engine game giữ mã Unicode gốc cho giao thức server).
   - **Cấm dùng card Bento chia đều phát sáng neon 4 cạnh** và **cấm lạm dụng chữ gradient nhiều màu**.
2. **Tỷ lệ Màu sắc & Chất liệu Vật lý**
   - **85% Nền tối sâu & Chữ trắng ngà:** nền `#08090D` / `#11131A`, chữ chính `#EDEDEF`, chữ phụ `#8A8F98`.
   - **10% Viền mảnh 1px bắt sáng cạnh trên:** `border border-white/[0.08] border-t-white/[0.16]`.
   - **5% Điểm nhấn Tím Ánh Trăng (`#B8A9FF`):** chỉ dành riêng cho **nút hành động chính duy nhất** trên mỗi màn hình/tab; nút phụ dùng Tactile Glass; nút phá hủy (ban, xóa, gỡ quyền) dùng đỏ trầm chỉ rực khi hover.
   - **Film Grain:** Phủ lớp Film Grain siêu mịn (`opacity` `0.02`–`0.03`) lên nền tối của `/moonys`.
3. **Văn phong & Dữ liệu**
   - Văn phong tiếng Việt tự nhiên, súc tích, không dùng câu sáo rỗng kiểu AI.
   - Ưu tiên hiển thị số liệu thật từ MongoDB thay cho dữ liệu giả định.

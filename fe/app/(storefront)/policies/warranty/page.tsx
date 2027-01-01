import type { Metadata } from "next";
import { PolicyLink, PolicyPage, type PolicySection } from "@/components/section/user/policy/policy-page";

export const metadata: Metadata = {
  title: "Chính sách bảo hành",
  description: "Thời hạn và phạm vi bảo hành khung xe, linh kiện và phụ kiện mua tại CycleGo.",
};

const sections: PolicySection[] = [
  {
    id: "thoi-han",
    title: "Thời hạn bảo hành",
    items: [
      "Khung xe: 12 tháng kể từ ngày nhận hàng.",
      "Bộ truyền động, phanh, bánh xe và phuộc: 6 tháng.",
      "Phụ kiện và linh kiện bán lẻ: 3 tháng.",
    ],
  },
  {
    id: "pham-vi",
    title: "Phạm vi bảo hành",
    body: "Bảo hành áp dụng cho lỗi vật liệu và lỗi lắp ráp của nhà sản xuất, ví dụ nứt mối hàn khung, phuộc rò dầu hoặc bộ đề không hoạt động dù đã cân chỉnh đúng.",
  },
  {
    id: "khong-bao-hanh",
    title: "Trường hợp không bảo hành",
    items: [
      "Hao mòn tự nhiên của lốp, săm, má phanh, xích, dây cáp và tay nắm.",
      "Hư hỏng do tai nạn, chở quá tải hoặc dùng xe sai mục đích thiết kế.",
      "Xe đã được sửa chữa hoặc thay đổi kết cấu ở nơi khác.",
      "Trầy xước bề mặt sơn phát sinh sau khi nhận hàng.",
    ],
  },
  {
    id: "yeu-cau",
    title: "Cách yêu cầu bảo hành",
    items: [
      <>Chuẩn bị mã đơn trong <PolicyLink href="/account/orders">lịch sử đơn hàng</PolicyLink> hoặc hóa đơn của đơn đó.</>,
      "Ghi lại thời điểm và biểu hiện của lỗi, kèm ảnh hoặc video nếu có.",
      "Mang xe hoặc linh kiện đến cửa hàng để kỹ thuật viên kiểm tra.",
    ],
  },
  {
    id: "bao-duong",
    title: "Bảo dưỡng định kỳ",
    body: "Nên kiểm tra lực siết ốc, độ căng xích và phanh sau khoảng 100 km đầu tiên. Bảo dưỡng đúng hạn giúp xe bền hơn và là căn cứ khi xét bảo hành.",
  },
];

export default function WarrantyPolicyPage() {
  return (
    <PolicyPage
      href="/policies/warranty"
      intro="Xe đạp và linh kiện mua tại CycleGo được bảo hành theo thời hạn của từng nhóm sản phẩm."
      sections={sections}
    />
  );
}

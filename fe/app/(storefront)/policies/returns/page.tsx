import type { Metadata } from "next";
import { PolicyLink, PolicyPage, type PolicySection } from "@/components/section/user/policy/policy-page";

export const metadata: Metadata = {
  title: "Chính sách đổi trả",
  description: "Thời hạn, điều kiện và các bước đổi trả xe đạp, phụ kiện mua tại CycleGo.",
};

const sections: PolicySection[] = [
  {
    id: "thoi-han",
    title: "Thời hạn đổi trả",
    body: "Bạn có 7 ngày kể từ ngày nhận hàng để yêu cầu đổi hoặc trả sản phẩm.",
  },
  {
    id: "dieu-kien",
    title: "Điều kiện sản phẩm",
    items: [
      "Xe đạp chưa qua sử dụng ngoài đường, còn nguyên tem khung, phụ kiện đi kèm và hóa đơn.",
      "Phụ kiện còn nguyên bao bì, chưa lắp lên xe và không có dấu hiệu đã dùng.",
      "Sản phẩm lỗi do nhà sản xuất được đổi mới cùng mẫu, cùng cỡ và cùng màu nếu cửa hàng còn hàng.",
    ],
  },
  {
    id: "khong-ap-dung",
    title: "Trường hợp không áp dụng",
    items: [
      "Mũ bảo hiểm, quần áo và găng tay đã sử dụng, vì lý do vệ sinh và an toàn.",
      "Sản phẩm hư hỏng do va chạm, lắp sai hoặc tự ý thay đổi kết cấu.",
      "Sản phẩm mua theo combo khi chỉ trả một phần của combo.",
    ],
  },
  {
    id: "cac-buoc",
    title: "Các bước thực hiện",
    items: [
      <>Mở <PolicyLink href="/account/orders">lịch sử đơn hàng</PolicyLink> và ghi lại mã đơn cần đổi trả.</>,
      "Chuẩn bị lý do đổi trả và ảnh chụp tình trạng sản phẩm.",
      "Mang sản phẩm kèm hóa đơn đến cửa hàng để nhân viên kiểm tra và xác nhận.",
    ],
  },
  {
    id: "huy-don",
    title: "Hủy đơn chưa thanh toán",
    body: "Đơn đang chờ thanh toán có thể hủy ngay trong trang chi tiết đơn hàng. Số hàng đang giữ cho đơn đó được trả lại kho sau khi hủy.",
  },
  {
    id: "hoan-tien",
    title: "Hoàn tiền",
    body: "Với đơn đã thanh toán bằng thẻ, tiền được hoàn về đúng thẻ đã dùng sau khi cửa hàng nhận và kiểm tra sản phẩm. Thời gian tiền về tài khoản tùy theo ngân hàng phát hành thẻ.",
  },
];

export default function ReturnPolicyPage() {
  return (
    <PolicyPage
      href="/policies/returns"
      intro="Nếu sản phẩm chưa phù hợp, bạn có thể đổi hoặc trả trong thời hạn dưới đây."
      sections={sections}
    />
  );
}

import type { Metadata } from "next";
import { PolicyLink, PolicyPage, type PolicySection } from "@/components/section/user/policy/policy-page";

export const metadata: Metadata = {
  title: "Điều khoản sử dụng",
  description: "Quy định về tài khoản, giá, đặt hàng và thanh toán khi mua sắm tại CycleGo.",
};

const sections: PolicySection[] = [
  {
    id: "tai-khoan",
    title: "Tài khoản",
    body: "Bạn cần tài khoản đã xác minh email để đặt hàng. Bạn chịu trách nhiệm giữ kín mật khẩu và các hoạt động diễn ra trong tài khoản của mình.",
  },
  {
    id: "gia-va-ton-kho",
    title: "Giá và tồn kho",
    items: [
      "Giá hiển thị bằng đồng Việt Nam và có thể thay đổi theo chương trình ưu đãi đang áp dụng.",
      "Số lượng còn bán được cập nhật theo từng phiên bản màu và cỡ.",
      "Giá và tồn kho được kiểm tra lại khi bạn đặt hàng. Nếu có thay đổi, trang thanh toán sẽ báo trước khi bạn xác nhận.",
    ],
  },
  {
    id: "dat-hang",
    title: "Đặt hàng và giữ hàng",
    body: "Khi bạn tạo đơn, cửa hàng giữ hàng cho đơn đó trong một khoảng thời gian để bạn thanh toán. Hết thời gian giữ mà đơn chưa được thanh toán, đơn sẽ hết hạn và hàng được trả lại kho.",
  },
  {
    id: "thanh-toan",
    title: "Thanh toán",
    body: "Thanh toán trực tuyến được xử lý qua Stripe. CycleGo không lưu số thẻ của bạn. Đơn hàng được xác nhận sau khi cửa hàng nhận kết quả thanh toán thành công.",
  },
  {
    id: "giao-hang",
    title: "Giao hàng",
    body: "Bạn có thể chọn giao tiêu chuẩn hoặc giao nhanh. Phí tính theo cách giao và hiển thị trước khi bạn xác nhận đơn. Bạn có thể quản lý địa chỉ trong phần tài khoản.",
  },
  {
    id: "uu-dai",
    title: "Ưu đãi và hạng thành viên",
    body: "Ưu đãi được áp dụng tự động theo điều kiện của từng chương trình và chỉ có hiệu lực trong thời gian chương trình diễn ra. Hạng thành viên được xét theo tổng chi tiêu của các đơn đã hoàn tất.",
  },
  {
    id: "doi-tra-bao-hanh",
    title: "Đổi trả và bảo hành",
    body: (
      <>
        Xem <PolicyLink href="/policies/returns">chính sách đổi trả</PolicyLink> và{" "}
        <PolicyLink href="/policies/warranty">chính sách bảo hành</PolicyLink> để biết thời hạn và điều kiện áp dụng.
      </>
    ),
  },
];

export default function TermsPage() {
  return (
    <PolicyPage
      href="/policies/terms"
      intro="Các quy định áp dụng khi bạn tạo tài khoản, đặt hàng và thanh toán tại CycleGo."
      sections={sections}
    />
  );
}

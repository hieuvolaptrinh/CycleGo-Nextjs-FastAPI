import type { Metadata } from "next";
import { PolicyLink, PolicyPage, PrivacyContact, type PolicySection } from "@/components/section/user/policy/policy-page";

export const metadata: Metadata = {
  title: "Hướng dẫn xóa dữ liệu người dùng",
  description: "Cách gửi yêu cầu xóa tài khoản và dữ liệu cá nhân tại CycleGo, xác nhận phạm vi xóa và gỡ quyền truy cập của CycleGo trên Facebook.",
  alternates: { canonical: "https://cyclego.vndtech.vn/data-deletion" },
};

const sections: PolicySection[] = [
  {
    id: "gui-yeu-cau",
    title: "Gửi yêu cầu cho CycleGo",
    ordered: true,
    items: [
      <>Soạn email gửi đến <PrivacyContact deletion /> với tiêu đề <strong>Yêu cầu xóa dữ liệu CycleGo</strong>. Nếu có thể, hãy gửi từ email liên kết với tài khoản.</>,
      "Cho biết tên hiển thị và cách bạn đăng nhập (Facebook, Google hoặc email). Nếu Facebook không cung cấp email, hãy ghi rõ điều này và cho biết địa chỉ nhận phản hồi.",
      "Nêu rõ bạn muốn xóa toàn bộ tài khoản hay chỉ một số dữ liệu cụ thể. Kiểm tra lại nội dung rồi gửi thư. Không gửi mật khẩu, mã xác thực hoặc thông tin thẻ.",
    ],
  },
  {
    id: "pham-vi",
    title: "Bạn có thể yêu cầu xóa những gì?",
    items: [
      "Tài khoản và hồ sơ CycleGo, gồm tên, email và số điện thoại đã lưu.",
      "Dữ liệu từ Facebook Login, gồm mã định danh dành cho CycleGo, tên và email nếu có.",
      "Địa chỉ giao hàng, giỏ hàng và thông tin cá nhân gắn với đơn hàng. Hãy nêu rõ nếu yêu cầu của bạn bao gồm cả đơn hàng hoặc hóa đơn đã lập.",
    ],
  },
  {
    id: "xu-ly",
    title: "Sau khi gửi yêu cầu",
    body: "CycleGo tiếp nhận yêu cầu qua email. Việc xóa cần quản trị viên xử lý. Bạn có thể được đề nghị bổ sung thông tin để xác minh tài khoản và làm rõ dữ liệu cần xóa. Hãy giữ lại thư đã gửi để theo dõi và yêu cầu xác nhận kết quả, bao gồm dữ liệu đã xóa và dữ liệu còn lưu cùng lý do, nếu có.",
  },
  {
    id: "facebook",
    title: "Gỡ quyền truy cập trên Facebook",
    body: "Gỡ CycleGo trên Facebook sẽ thu hồi quyền truy cập của ứng dụng. Thao tác này không tự xóa dữ liệu đã lưu tại CycleGo. Để xóa dữ liệu đó, hãy gửi yêu cầu qua email theo hướng dẫn ở trên.",
    ordered: true,
    items: [
      <>Đăng nhập tài khoản Facebook đã dùng với CycleGo rồi mở <PolicyLink href="https://www.facebook.com/settings?tab=applications">Ứng dụng và trang web</PolicyLink>. Bạn cũng có thể tìm mục này trong phần Cài đặt của Facebook.</>,
      "Tìm CycleGo trong danh sách ứng dụng đã kết nối.",
      "Chọn Gỡ và xác nhận theo hướng dẫn của Facebook.",
    ],
  },
  {
    id: "ho-tro",
    title: "Cần hỗ trợ thêm?",
    body: <>Liên hệ <PrivacyContact /> nếu bạn không còn truy cập được tài khoản hoặc cần kiểm tra yêu cầu đã gửi. Xem thêm <PolicyLink href="/privacy-policy">Chính sách quyền riêng tư</PolicyLink>.</>,
  },
];

export default function DataDeletionPage() {
  return (
    <PolicyPage
      href="/data-deletion"
      illustrative={false}
      intro="Bạn có quyền yêu cầu CycleGo xóa tài khoản hoặc dữ liệu cá nhân của mình. Bạn có thể gửi yêu cầu qua email ngay cả khi không đăng nhập được vào CycleGo."
      sections={sections}
    />
  );
}

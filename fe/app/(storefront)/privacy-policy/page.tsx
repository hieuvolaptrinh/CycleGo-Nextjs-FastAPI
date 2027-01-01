import type { Metadata } from "next";
import { PolicyLink, PolicyPage, PrivacyContact, type PolicySection } from "@/components/section/user/policy/policy-page";

export const metadata: Metadata = {
  title: "Chính sách quyền riêng tư",
  description: "Tìm hiểu cách CycleGo thu thập, sử dụng và lưu trữ dữ liệu khi bạn đăng nhập bằng Facebook, mua hàng hoặc yêu cầu xóa tài khoản.",
  alternates: { canonical: "https://cyclego.vndtech.vn/privacy-policy" },
};

const sections: PolicySection[] = [
  {
    id: "du-lieu",
    title: "CycleGo thu thập thông tin gì?",
    items: [
      "Khi đăng ký hoặc cập nhật hồ sơ, bạn có thể cung cấp họ tên, email và số điện thoại. Nếu bạn tạo mật khẩu trên CycleGo, hệ thống lưu giá trị băm của mật khẩu.",
      "Khi mua sắm, CycleGo ghi nhận sản phẩm trong giỏ hàng, thông tin người nhận, địa chỉ giao hàng, đơn hàng, trạng thái thanh toán và thông tin xuất hóa đơn nếu bạn yêu cầu.",
      "Khi bạn đăng nhập, CycleGo sử dụng cookie để duy trì phiên. Nếu bạn dùng trợ lý trực tuyến, CycleGo xử lý câu hỏi bạn nhập để đưa ra câu trả lời.",
    ],
  },
  {
    id: "facebook",
    title: "Khi bạn đăng nhập bằng Facebook",
    body: "CycleGo yêu cầu hai quyền. Dữ liệu nhận được phụ thuộc vào quyền bạn cấp và thông tin Facebook có thể cung cấp.",
    items: [
      <><strong>Hồ sơ công khai (public_profile).</strong> CycleGo nhận mã định danh Facebook dành cho ứng dụng và tên của bạn.</>,
      <><strong>Địa chỉ email (email).</strong> CycleGo nhận email nếu bạn cho phép và Facebook trả về địa chỉ này.</>,
      "CycleGo lưu các thông tin trên khi tạo tài khoản. Những lần sau, hệ thống dùng tên nhà cung cấp và mã định danh để nhận diện tài khoản, kể cả khi không có email.",
      "CycleGo không nhận mật khẩu Facebook và không yêu cầu quyền đọc danh sách bạn bè hay đăng bài thay bạn.",
    ],
  },
  {
    id: "su-dung",
    title: "Mục đích sử dụng và chia sẻ",
    body: "CycleGo dùng thông tin của bạn để xác thực đăng nhập, quản lý giỏ hàng, xử lý đơn, giao hàng, gửi xác nhận và hỗ trợ bạn.",
    items: [
      "Khi bạn chọn đăng nhập qua Facebook hoặc Google, CycleGo trao đổi thông tin xác thực với nhà cung cấp bạn chọn.",
      "Khi bạn thanh toán qua Stripe, CycleGo gửi thông tin giao dịch như mã đơn và số tiền cho Stripe. Dịch vụ gửi email xử lý địa chỉ người nhận và nội dung thư xác thực hoặc xác nhận đơn.",
      "Nếu bạn sử dụng trợ lý, câu hỏi có thể được chuyển đến dịch vụ AI để tạo câu trả lời. Hãy tránh nhập mật khẩu, mã xác thực hoặc thông tin thẻ vào khung chat.",
    ],
  },
  {
    id: "luu-tru",
    title: "Lưu trữ và bảo mật",
    body: "CycleGo lưu hồ sơ, địa chỉ, giỏ hàng và đơn hàng trong cơ sở dữ liệu. Hệ thống kiểm tra quyền truy cập, giới hạn thời gian của phiên đăng nhập và dùng mã dùng một lần trong quá trình đăng nhập qua Facebook. Đăng xuất kết thúc phiên trên thiết bị nhưng vẫn giữ hồ sơ và lịch sử mua hàng.",
  },
  {
    id: "quyen",
    title: "Quyền kiểm tra, chỉnh sửa và xóa dữ liệu",
    body: <>Bạn có thể xem và cập nhật <PolicyLink href="/account/profile">hồ sơ</PolicyLink>, quản lý <PolicyLink href="/account/addresses">địa chỉ giao hàng</PolicyLink> hoặc yêu cầu xóa tài khoản và dữ liệu cá nhân. Xem <PolicyLink href="/data-deletion">hướng dẫn xóa dữ liệu</PolicyLink> để gửi yêu cầu và gỡ quyền truy cập trên Facebook.</>,
  },
  {
    id: "lien-he",
    title: "Liên hệ về quyền riêng tư",
    body: <>Gửi câu hỏi về dữ liệu CycleGo lưu giữ, thời gian lưu hoặc yêu cầu chỉnh sửa, xóa dữ liệu đến <PrivacyContact />.</>,
  },
];

export default function PrivacyPolicyPage() {
  return (
    <PolicyPage
      href="/privacy-policy"
      illustrative={false}
      intro="CycleGo là nền tảng mua sắm xe đạp, linh kiện và phụ kiện. Chính sách này giải thích cách CycleGo xử lý thông tin của bạn khi bạn đăng nhập, mua sắm và liên hệ hỗ trợ."
      sections={sections}
    />
  );
}

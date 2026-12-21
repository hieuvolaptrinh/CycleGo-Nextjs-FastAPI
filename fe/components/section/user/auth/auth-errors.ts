import { ApiRequestError } from "@/lib/api/client";

const messages: Record<string, string> = {
  "Please wait before requesting another code": "Vui lòng chờ hết 60 giây trước khi gửi mã đến email khác.",
  "Too many code requests. Please try again in one hour": "Bạn đã yêu cầu quá nhiều mã. Vui lòng thử lại sau một giờ.",
  "Email is already verified for this account": "Email này đã được xác thực cho tài khoản của bạn.",
  "Credentials changed. Please sign in again": "Thông tin đăng nhập đã thay đổi. Vui lòng đăng nhập lại.",
  "Email change requires verification": "Chưa thể thay đổi email trong hồ sơ. Email mới cần được xác thực.",
  "Incorrect email or password": "Email hoặc mật khẩu chưa đúng.",
  "Email is already registered": "Email này đã được đăng ký. Vui lòng đăng nhập để tiếp tục và xác thực email nếu cần.",
  "Email is not verified": "Vui lòng xác thực email trước khi đăng nhập.",
  "Invalid or expired code": "Mã không đúng hoặc đã hết hạn. Kiểm tra lại mã hoặc yêu cầu gửi mã mới.",
  "Too many incorrect attempts. Please try again in one hour": "Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau một giờ.",
  "Email delivery is not configured": "Dịch vụ gửi email chưa được cấu hình. Vui lòng liên hệ quản trị viên.",
  "Could not send email. Please try again": "Chưa gửi được email. Vui lòng thử lại. Nếu đã đăng ký, hãy đăng nhập để tiếp tục xác thực email.",
  "Authentication is not configured": "Dịch vụ tài khoản chưa được cấu hình. Vui lòng thử lại sau.",
};

export function authErrorMessage(error: unknown) {
  if (!(error instanceof ApiRequestError)) return "Không thể hoàn thành yêu cầu. Vui lòng thử lại.";
  if (error.status === 422) return "Vui lòng kiểm tra email, mã gồm 6 số và mật khẩu (8–72 ký tự, tối đa 72 byte UTF-8).";
  return messages[error.message] ?? error.message;
}

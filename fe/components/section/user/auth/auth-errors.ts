import { ApiRequestError } from "@/lib/api/client";

const messages: Record<string, string> = {
  "Please wait before requesting another code": "Vui lòng chờ hết 60 giây trước khi gửi mã đến email khác.",
  "Too many code requests. Please try again in one hour": "Bạn đã yêu cầu quá nhiều mã. Vui lòng thử lại sau một giờ.",
  "Email is already verified for this account": "Email này đã được xác thực cho tài khoản của bạn.",
  "Credentials changed. Please sign in again": "Thông tin đăng nhập đã thay đổi. Vui lòng đăng nhập lại.",
  "Email change requires verification": "Hãy nhập mã gửi đến địa chỉ email mới để đổi email trong hồ sơ.",
  "Incorrect email or password": "Email hoặc mật khẩu chưa đúng.",
  "Email is already registered": "Email này đã được đăng ký. Vui lòng đăng nhập để tiếp tục và xác thực email nếu cần.",
  "Email is not verified": "Vui lòng xác thực email trước khi đăng nhập.",
  "Invalid or expired code": "Mã sai hoặc đã hết hạn. Hãy kiểm tra email gần nhất hoặc bấm Gửi lại mã.",
  "Too many incorrect attempts. Please try again in one hour": "Bạn đã nhập sai quá nhiều lần. Vui lòng thử lại sau một giờ.",
  "Email delivery is not configured": "Hiện chưa gửi được email. Hãy liên hệ bộ phận hỗ trợ CycleGo.",
  "Could not send email. Please try again": "Chưa gửi được email. Vui lòng thử lại. Nếu đã đăng ký, hãy đăng nhập để tiếp tục xác thực email.",
  "Authentication is not configured": "Hiện chưa thể dùng tính năng này. Hãy thử lại sau ít phút.",
};

export function authErrorMessage(error: unknown, fallback?: string) {
  if (!(error instanceof ApiRequestError)) return "Không thể hoàn thành yêu cầu. Vui lòng thử lại.";
  if (error.status === 422) return fallback ?? "Hãy kiểm tra thông tin bạn vừa nhập rồi thử lại.";
  return messages[error.message] ?? fallback ?? error.message;
}

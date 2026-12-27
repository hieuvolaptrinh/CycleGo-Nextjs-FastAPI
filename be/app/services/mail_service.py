import smtplib
import ssl
from email.message import EmailMessage

from app.core.config import configs
from app.core.exceptions_handler import AppError


class MailService:
    def ensure_configured(self):
        if not all((configs.MAILTRAP_HOST, configs.MAILTRAP_USER,
                    configs.MAILTRAP_PASS, configs.MAILTRAP_SENDER, configs.SECRET_KEY)):
            raise AppError(503, "MAIL_NOT_CONFIGURED", "Email delivery is not configured")

    def send_code(self, email: str, code: str, purpose: str):
        action = {"verify_email": "xác thực email", "reset_password": "đặt lại mật khẩu",
                  "change_email": "xác thực email mới"}[purpose]
        message = EmailMessage()
        message["From"] = configs.MAILTRAP_SENDER
        message["To"] = email
        message["Subject"] = f"{code} — Mã {action} CycleGo"
        message.set_content(
            f"Mã {action} của bạn là: {code}\n\n"
            "Mã có hiệu lực trong 10 phút và chỉ dùng một lần. "
            "Không chia sẻ mã này với bất kỳ ai.\n"
            "Nếu bạn không yêu cầu, hãy bỏ qua email này."
        )
        message.add_alternative(
            f'<html lang="vi"><body><h1>CycleGo</h1><p>Mã {action} của bạn:</p>'
            f'<p style="font-size:32px;letter-spacing:8px;font-weight:bold">{code}</p>'
            '<p>Mã có hiệu lực trong 10 phút và chỉ dùng một lần.</p>'
            '<p>Không chia sẻ mã này. Nếu bạn không yêu cầu, hãy bỏ qua email này.</p></body></html>',
            subtype="html",
        )
        self.send_message(message)

    def send_message(self, message: EmailMessage):
        self.ensure_configured()
        try:
            context = ssl.create_default_context()
            if configs.MAILTRAP_PORT == 465:
                connection = smtplib.SMTP_SSL(configs.MAILTRAP_HOST, configs.MAILTRAP_PORT,
                                               timeout=10, context=context)
            else:
                connection = smtplib.SMTP(configs.MAILTRAP_HOST, configs.MAILTRAP_PORT, timeout=10)
            with connection as smtp:
                if configs.MAILTRAP_PORT != 465:
                    smtp.starttls(context=context)
                smtp.login(configs.MAILTRAP_USER, configs.MAILTRAP_PASS)
                smtp.send_message(message)
        except (OSError, smtplib.SMTPException):
            # Never expose SMTP credentials, server replies or codes to logs/API.
            raise AppError(503, "MAIL_DELIVERY_FAILED", "Could not send email. Please try again") from None

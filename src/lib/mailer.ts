import "server-only";
import { logger, errorMessage } from "./logger";

// Gửi email qua Resend REST API khi có RESEND_API_KEY và EMAIL_FROM.
// Thiếu cấu hình thì in liên kết ra console server (không ném lỗi) để phát triển cục bộ.

export type MailInput = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

export function getAppUrl(
  env: Record<string, string | undefined> = process.env,
): string {
  const raw = env.APP_URL?.trim();
  if (!raw) return "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export async function sendMail(mail: MailInput): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();

  if (!apiKey || !from) {
    // Chỉ dùng khi phát triển: in nội dung email ra console server.
    console.log(
      [
        "[mail] Chưa cấu hình RESEND_API_KEY / EMAIL_FROM — nội dung email:",
        `Tới: ${mail.to}`,
        `Tiêu đề: ${mail.subject}`,
        mail.text,
      ].join("\n"),
    );
    return;
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [mail.to],
        subject: mail.subject,
        text: mail.text,
        ...(mail.html ? { html: mail.html } : {}),
      }),
    });
    if (!response.ok) {
      logger.error("email_send_failed", {
        status: response.status,
        to: maskEmail(mail.to),
      });
    }
  } catch (error) {
    // Không để lỗi gửi email làm hỏng thao tác chính (đăng ký, đặt lại mật khẩu...).
    logger.error("email_send_failed", {
      error: errorMessage(error),
      to: maskEmail(mail.to),
    });
  }
}

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return "***";
  const head = local.slice(0, 2);
  return `${head}***@${domain}`;
}

export function buildAppLink(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${getAppUrl()}${normalized}`;
}

export function verificationEmailContent(params: {
  name: string;
  link: string;
}): { subject: string; text: string } {
  return {
    subject: "Xác thực email tài khoản CashBack Web",
    text: [
      `Xin chào ${params.name},`,
      "",
      "Cảm ơn bạn đã đăng ký CashBack Web. Vui lòng xác thực email bằng liên kết dưới đây:",
      params.link,
      "",
      "Liên kết có hiệu lực trong 24 giờ và chỉ dùng được một lần.",
      "Nếu bạn không đăng ký tài khoản này, hãy bỏ qua email.",
    ].join("\n"),
  };
}

export function passwordResetEmailContent(params: {
  name: string;
  link: string;
}): { subject: string; text: string } {
  return {
    subject: "Đặt lại mật khẩu CashBack Web",
    text: [
      `Xin chào ${params.name},`,
      "",
      "Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn.",
      "Vui lòng mở liên kết dưới đây để đặt mật khẩu mới:",
      params.link,
      "",
      "Liên kết có hiệu lực trong 30 phút và chỉ dùng được một lần.",
      "Nếu bạn không yêu cầu, hãy bỏ qua email và tài khoản vẫn an toàn.",
    ].join("\n"),
  };
}

export function passwordChangedAlertContent(params: {
  name: string;
  timeText: string;
  resetLink?: string;
}): { subject: string; text: string } {
  return {
    subject: "Cảnh báo: mật khẩu tài khoản CashBack Web đã thay đổi",
    text: [
      `Xin chào ${params.name},`,
      "",
      `Mật khẩu tài khoản của bạn vừa được thay đổi lúc ${params.timeText}.`,
      "Tất cả phiên đăng nhập đã bị đăng xuất và chức năng rút tiền tạm khóa 24 giờ để bảo vệ tài khoản.",
      "",
      params.resetLink
        ? `Nếu không phải bạn thực hiện, hãy đặt lại mật khẩu ngay: ${params.resetLink}`
        : "Nếu không phải bạn thực hiện, hãy đặt lại mật khẩu và liên hệ hỗ trợ ngay.",
    ].join("\n"),
  };
}

export function emailRecoveredAlertContent(params: {
  name: string;
  newEmail: string;
  timeText: string;
}): { subject: string; text: string } {
  return {
    subject: "Cảnh báo: email tài khoản CashBack Web đã được thay đổi",
    text: [
      `Xin chào ${params.name},`,
      "",
      `Email đăng nhập của tài khoản bạn vừa được quản trị viên đổi sang ${params.newEmail} lúc ${params.timeText}.`,
      "Tất cả phiên đăng nhập đã bị đăng xuất và chức năng rút tiền tạm khóa 48 giờ.",
      "",
      "Nếu bạn không yêu cầu khôi phục tài khoản, hãy liên hệ hỗ trợ ngay.",
    ].join("\n"),
  };
}

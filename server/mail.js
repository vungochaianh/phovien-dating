import nodemailer from 'nodemailer';

// Lỗi hay gặp, nói bằng lời dễ hiểu
export const explain = x => x.code === 'EAUTH' ? 'sai email hoặc mật khẩu. Gmail phải dùng Mật khẩu ứng dụng, Cloudflare phải dùng API token có quyền Email Sending: Edit.'
  : ['ECONNECTION', 'ETIMEDOUT', 'ESOCKET', 'EDNS', 'ECONNREFUSED'].includes(x.code) ? 'không nối được tới máy chủ mail. Kiểm tra mạng, tên máy chủ và cổng.'
  : x.message;

export function makeMailer(env) {
  if (!env.SMTP_HOST) {
    if (env.NODE_ENV === 'production') throw new Error('Thiếu SMTP_HOST: không thể gửi mã xác thực khi chạy thật.');
    return { live: false, async sendCode(to, code) { console.log(`\n  ✉  Mã xác thực cho ${to}:  ${code}\n     (chưa cấu hình SMTP nên mã in ở đây, xem .env.example)\n`); } };
  }
  const port = Number(env.SMTP_PORT || 465);
  const t = nodemailer.createTransport({ host: env.SMTP_HOST, port, secure: port === 465, requireTLS: port !== 465, connectionTimeout: 15e3, greetingTimeout: 15e3, socketTimeout: 30e3, auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined });
  return {
    live: true,
    verify: () => t.verify(),
    sendCode: (to, code) => t.sendMail({
      from: env.MAIL_FROM || env.SMTP_USER, to, subject: `Mã đăng nhập Phố Viên: ${code}`, // thư đơn giản để ít bị bộ lọc của trường giữ lại
      text: `Xin chào,\n\nMã đăng nhập Phố Viên của bạn là: ${code}\n\nMã dùng được trong 30 phút. Đừng gửi mã này cho người khác.\nNếu bạn không yêu cầu mã, bạn có thể bỏ qua thư này.\n\nPhố Viên`,
      html: `<!doctype html><html lang="vi"><body style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#222"><p>Xin chào,</p><p>Mã đăng nhập Phố Viên của bạn là:</p><p style="font-size:28px;font-weight:bold;letter-spacing:4px">${code}</p><p>Mã dùng được trong 30 phút. Đừng gửi mã này cho người khác.<br>Nếu bạn không yêu cầu mã, bạn có thể bỏ qua thư này.</p><p>Phố Viên</p></body></html>`,
    }),
  };
}

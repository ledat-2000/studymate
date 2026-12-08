import nodemailer from 'nodemailer';
import { env } from './env.js';

function isSmtpConfigured(): boolean {
  return Boolean(env.SMTP_HOST.trim() && env.SMTP_USER.trim() && env.SMTP_PASS.trim());
}

export async function sendPasswordResetEmail(
  toEmail: string,
  fullName: string,
  resetUrl: string
): Promise<void> {
  if (!isSmtpConfigured()) {
    console.log('\n==============================================================');
    console.log('🔐 LIÊN KẾT ĐẶT LẠI MẬT KHẨU (CHẾ ĐỘ THỬ NGHIỆM - CHƯA CẤU HÌNH SMTP)');
    console.log(`Người nhận : ${fullName} <${toEmail}>`);
    console.log(`Liên kết   : ${resetUrl}`);
    console.log('Hiệu lực   : 30 phút (chỉ dùng 1 lần)');
    console.log('==============================================================\n');
    return;
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });

  await transporter.sendMail({
    from: env.MAIL_FROM,
    to: toEmail,
    subject: 'StudyMate – Đặt lại mật khẩu tài khoản',
    text: `Xin chào ${fullName},\n\nBạn vừa yêu cầu đặt lại mật khẩu cho tài khoản StudyMate.\nVui lòng truy cập liên kết sau trong vòng 30 phút (chỉ dùng được 1 lần):\n${resetUrl}\n\nNếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email này.\n\nTrân trọng,\nStudyMate – Learn Together, Grow Together.`,
    html: `
      <div style="font-family: 'Be Vietnam Pro', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #0F172A; background: #F8FAFC;">
        <div style="background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 24px;">
          <h2 style="color: #2563EB; margin-top: 0;">StudyMate – Đặt lại mật khẩu</h2>
          <p>Xin chào <strong>${fullName}</strong>,</p>
          <p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản StudyMate của bạn.</p>
          <p style="margin: 24px 0;">
            <a href="${resetUrl}" style="display: inline-block; background: #2563EB; color: #FFFFFF; text-decoration: none; padding: 12px 20px; border-radius: 8px; font-weight: 600;">
              Đặt lại mật khẩu ngay
            </a>
          </p>
          <p style="font-size: 14px; color: #64748B;">Liên kết có hiệu lực trong <strong>30 phút</strong> và chỉ sử dụng được <strong>1 lần</strong>. Nếu bạn không yêu cầu thao tác này, hãy bỏ qua email.</p>
        </div>
      </div>
    `,
  });
}

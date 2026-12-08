import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { forgotPasswordApi } from '../api/auth';
import { getApiErrorMessage } from '../api/client';
import { Button } from '../components/Button';
import { Logo } from '../components/Logo';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState('');

  useEffect(() => {
    document.title = 'Quên mật khẩu | StudyMate';
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error('Vui lòng nhập địa chỉ email.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await forgotPasswordApi(email.trim());
      setSubmittedMessage(res.message);
      toast.success('Yêu cầu đã được ghi nhận.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể gửi yêu cầu.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="flex justify-center">
            <Logo to="/login" size="lg" />
          </div>
        </div>

        <section className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-xl font-bold text-[#0F172A]">Quên mật khẩu</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu (hiệu lực 30 phút).
          </p>

          {submittedMessage ? (
            <div className="mt-5 space-y-4">
              <div className="rounded-[10px] border border-emerald-200 bg-emerald-50 p-4 text-sm text-[#16A34A]">
                {submittedMessage}
              </div>
              <p className="text-xs text-[#64748B]">
                Lưu ý khi chạy thử nghiệm cục bộ chưa cấu hình SMTP: liên kết đặt lại mật khẩu được in trực tiếp tại cửa sổ dòng lệnh (console) của server.
              </p>
              <Link
                to="/login"
                className="inline-flex w-full items-center justify-center rounded-[12px] bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1D4ED8]"
              >
                Quay lại đăng nhập
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label htmlFor="forgot-email" className="block text-sm font-medium text-[#0F172A]">
                  Địa chỉ email
                </label>
                <input
                  id="forgot-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  spellCheck={false}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ban@example.com"
                  className="mt-1.5 w-full rounded-[10px] border border-[#E2E8F0] px-3.5 py-2.5 text-base focus:border-[#2563EB]"
                />
              </div>

              <Button type="submit" size="lg" loading={submitting} className="w-full">
                Gửi hướng dẫn đặt lại mật khẩu
              </Button>
            </form>
          )}

          <p className="mt-5 text-center text-sm text-[#64748B]">
            <Link to="/login" className="font-medium text-[#2563EB] hover:underline">
              ← Quay lại đăng nhập
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}

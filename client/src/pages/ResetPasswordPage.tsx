import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { resetPasswordApi } from '../api/auth';
import { getApiErrorMessage } from '../api/client';
import { Button } from '../components/Button';
import { Logo } from '../components/Logo';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    document.title = 'Đặt lại mật khẩu | StudyMate';
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!token) {
      setErrorMsg('Thiếu mã xác thực đặt lại mật khẩu.');
      return;
    }
    if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      setErrorMsg('Mật khẩu mới phải có tối thiểu 8 ký tự, gồm ít nhất 1 chữ cái và 1 chữ số.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Mật khẩu nhập lại không khớp.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await resetPasswordApi({ token, password, confirmPassword });
      toast.success(res.message);
      navigate('/login');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Không thể đặt lại mật khẩu.');
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <Logo to="/login" size="lg" />
        </div>

        <section className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-xl font-bold text-[#0F172A]">Đặt lại mật khẩu mới</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Nhập mật khẩu mới cho tài khoản của bạn (tối thiểu 8 ký tự, có cả chữ và số).
          </p>

          {errorMsg && (
            <div
              role="alert"
              className="mt-4 rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-[#DC2626]"
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="reset-password" className="block text-sm font-medium text-[#0F172A]">
                Mật khẩu mới
              </label>
              <input
                id="reset-password"
                type="password"
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 8 ký tự, gồm chữ và số"
                className="mt-1.5 w-full rounded-[10px] border border-[#E2E8F0] px-3.5 py-2.5 text-base focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label
                htmlFor="reset-confirm-password"
                className="block text-sm font-medium text-[#0F172A]"
              >
                Nhập lại mật khẩu mới
              </label>
              <input
                id="reset-confirm-password"
                type="password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu mới"
                className="mt-1.5 w-full rounded-[10px] border border-[#E2E8F0] px-3.5 py-2.5 text-base focus:border-[#2563EB]"
              />
            </div>

            <Button type="submit" size="lg" loading={submitting} className="w-full">
              Xác nhận đặt lại mật khẩu
            </Button>
          </form>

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

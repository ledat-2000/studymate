import { FormEvent, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import { loginApi } from '../api/auth';
import { getApiErrorMessage } from '../api/client';
import { Button } from '../components/Button';
import { Logo } from '../components/Logo';
import { useAuthStore } from '../stores/useAuthStore';

export function LoginPage() {
  const { user, initialized, setUser } = useAuthStore();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    document.title = 'Đăng nhập | StudyMate';
  }, []);

  if (initialized && user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!identifier.trim() || !password) {
      setErrorMsg('Vui lòng nhập đầy đủ email/tên tài khoản và mật khẩu.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedIn = await loginApi({
        identifier: identifier.trim(),
        password,
        rememberMe,
      });
      setUser(loggedIn);
      toast.success(`Chào mừng ${loggedIn.fullName} quay lại StudyMate!`);
      navigate('/');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Đăng nhập thất bại.');
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <Logo to="/login" size="lg" />
          </div>
          <p className="text-sm text-[#64748B]">Learn Together, Grow Together.</p>
        </div>

        <section className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-xl font-bold text-[#0F172A]">Đăng nhập tài khoản</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Sử dụng email hoặc tên tài khoản của bạn để tiếp tục.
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
              <label htmlFor="login-identifier" className="block text-sm font-medium text-[#0F172A]">
                Email hoặc tên tài khoản
              </label>
              <input
                id="login-identifier"
                name="identifier"
                type="text"
                required
                autoComplete="username"
                spellCheck={false}
                autoCapitalize="none"
                autoCorrect="off"
                enterKeyHint="next"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="email@example.com hoặc ten_tai_khoan"
                className="mt-1.5 w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-base text-[#0F172A] placeholder:text-slate-400 focus:border-[#2563EB]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="block text-sm font-medium text-[#0F172A]">
                  Mật khẩu
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-[#2563EB] hover:underline"
                >
                  Quên mật khẩu?
                </Link>
              </div>
              <div className="relative mt-1.5">
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  enterKeyHint="done"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu"
                  className="w-full rounded-[10px] border border-[#E2E8F0] bg-white py-2.5 pl-3.5 pr-11 text-base text-[#0F172A] placeholder:text-slate-400 focus:border-[#2563EB]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="remember-me"
                name="rememberMe"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-[#E2E8F0] accent-[#2563EB]"
              />
              <label htmlFor="remember-me" className="text-sm text-[#0F172A]">
                Ghi nhớ đăng nhập (30 ngày)
              </label>
            </div>

            <Button type="submit" size="lg" loading={submitting} className="w-full">
              Đăng nhập
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-[#64748B]">
            Chưa có tài khoản?{' '}
            <Link to="/register" className="font-semibold text-[#2563EB] hover:underline">
              Đăng ký ngay
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}

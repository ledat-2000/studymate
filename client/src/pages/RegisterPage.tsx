import { FormEvent, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import { z } from 'zod';
import { registerApi } from '../api/auth';
import { getApiErrorDetails, getApiErrorMessage } from '../api/client';
import { Button } from '../components/Button';
import { Logo } from '../components/Logo';
import { useAuthStore } from '../stores/useAuthStore';
import { AudienceType } from '../utils/format';

const registerFormSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Họ và tên phải có từ 2 đến 50 ký tự.')
      .max(50, 'Họ và tên phải có từ 2 đến 50 ký tự.'),
    email: z.string().trim().email('Địa chỉ email không đúng định dạng.'),
    username: z
      .string()
      .trim()
      .regex(
        /^[a-z0-9_]{4,20}$/,
        'Tên tài khoản dài 4–20 ký tự, chỉ gồm chữ thường không dấu, số và dấu gạch dưới (_).'
      ),
    password: z
      .string()
      .min(8, 'Mật khẩu tối thiểu 8 ký tự.')
      .refine((v) => /[a-zA-Z]/.test(v) && /\d/.test(v), {
        message: 'Mật khẩu phải chứa ít nhất 1 chữ cái và 1 chữ số.',
      }),
    confirmPassword: z.string().min(1, 'Vui lòng nhập lại mật khẩu.'),
    audience: z.enum(['HIGH_SCHOOL', 'UNIVERSITY', 'OTHER']),
    school: z.string().trim().max(100, 'Tên trường học tối đa 100 ký tự.').optional(),
    acceptedRules: z.literal(true, {
      errorMap: () => ({ message: 'Bạn cần đồng ý với Quy tắc cộng đồng.' }),
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Mật khẩu nhập lại không khớp.',
  });

export function RegisterPage() {
  const { user, initialized, setUser } = useAuthStore();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [audience, setAudience] = useState<AudienceType>('UNIVERSITY');
  const [school, setSchool] = useState('');
  const [acceptedRules, setAcceptedRules] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState('');

  useEffect(() => {
    document.title = 'Đăng ký | StudyMate';
  }, []);

  if (initialized && user) {
    return <Navigate to="/" replace />;
  }

  const clearFieldError = (field: string) => {
    setErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setGeneralError('');

    const parsed = registerFormSchema.safeParse({
      fullName,
      email,
      username,
      password,
      confirmPassword,
      audience,
      school,
      acceptedRules,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setErrors(nextErrors);
      setGeneralError(parsed.error.issues[0]?.message ?? 'Vui lòng kiểm tra lại thông tin.');
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const createdUser = await registerApi({
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        username: parsed.data.username,
        password: parsed.data.password,
        confirmPassword: parsed.data.confirmPassword,
        audience: parsed.data.audience,
        school: parsed.data.school || undefined,
        acceptedRules: true,
      });
      setUser(createdUser);
      toast.success('Đăng ký thành công! Chào mừng bạn đến với StudyMate.');
      navigate('/');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Không thể đăng ký tài khoản.');
      const details = getApiErrorDetails<Record<string, string>>(err);
      if (details) setErrors(details);
      setGeneralError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-8">
      <div className="w-full max-w-lg space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <Logo to="/login" size="lg" />
          </div>
          <p className="text-sm text-[#64748B]">Tạo tài khoản để tìm bạn học cùng trình độ</p>
        </div>

        <section className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-xl font-bold text-[#0F172A]">Đăng ký tài khoản mới</h1>

          {generalError && (
            <div
              role="alert"
              className="mt-4 rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-[#DC2626]"
            >
              {generalError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            <div>
              <label htmlFor="reg-fullname" className="block text-sm font-medium text-[#0F172A]">
                Họ và tên <span className="text-[#DC2626]">*</span>
              </label>
              <input
                id="reg-fullname"
                name="fullName"
                type="text"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  clearFieldError('fullName');
                }}
                aria-invalid={Boolean(errors.fullName)}
                aria-describedby={errors.fullName ? 'err-fullname' : undefined}
                placeholder="Nguyễn Văn A"
                className="mt-1.5 w-full rounded-[10px] border border-[#E2E8F0] px-3.5 py-2.5 text-base focus:border-[#2563EB]"
              />
              {errors.fullName && (
                <p id="err-fullname" className="mt-1 text-xs text-[#DC2626]">
                  {errors.fullName}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-email" className="block text-sm font-medium text-[#0F172A]">
                  Email <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="reg-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  spellCheck={false}
                  autoCapitalize="none"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearFieldError('email');
                  }}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'err-email' : undefined}
                  placeholder="ban@example.com"
                  className="mt-1.5 w-full rounded-[10px] border border-[#E2E8F0] px-3.5 py-2.5 text-base focus:border-[#2563EB]"
                />
                {errors.email && (
                  <p id="err-email" className="mt-1 text-xs text-[#DC2626]">
                    {errors.email}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="reg-username" className="block text-sm font-medium text-[#0F172A]">
                  Tên tài khoản <span className="text-[#DC2626]">*</span>
                </label>
                <span id="hint-username" className="block text-xs text-[#64748B]">
                  4–20 ký tự: chữ thường, số, dấu _
                </span>
                <input
                  id="reg-username"
                  name="username"
                  type="text"
                  required
                  autoComplete="username"
                  spellCheck={false}
                  autoCapitalize="none"
                  autoCorrect="off"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    clearFieldError('username');
                  }}
                  aria-invalid={Boolean(errors.username)}
                  aria-describedby={errors.username ? 'hint-username err-username' : 'hint-username'}
                  placeholder="nguyenvana_01"
                  className="mt-1 w-full rounded-[10px] border border-[#E2E8F0] px-3.5 py-2.5 text-base focus:border-[#2563EB]"
                />
                {errors.username && (
                  <p id="err-username" className="mt-1 text-xs text-[#DC2626]">
                    {errors.username}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-audience" className="block text-sm font-medium text-[#0F172A]">
                  Đối tượng <span className="text-[#DC2626]">*</span>
                </label>
                <select
                  id="reg-audience"
                  name="audience"
                  value={audience}
                  onChange={(e) => setAudience(e.target.value as AudienceType)}
                  className="mt-1.5 w-full rounded-[10px] border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-base focus:border-[#2563EB]"
                >
                  <option value="HIGH_SCHOOL">Học sinh THPT</option>
                  <option value="UNIVERSITY">Sinh viên</option>
                  <option value="OTHER">Người đi làm – khác</option>
                </select>
              </div>

              <div>
                <label htmlFor="reg-school" className="block text-sm font-medium text-[#0F172A]">
                  Trường học (tùy chọn)
                </label>
                <input
                  id="reg-school"
                  name="school"
                  type="text"
                  maxLength={100}
                  value={school}
                  onChange={(e) => {
                    setSchool(e.target.value);
                    clearFieldError('school');
                  }}
                  placeholder="VD: ĐH Bách khoa Hà Nội"
                  className="mt-1.5 w-full rounded-[10px] border border-[#E2E8F0] px-3.5 py-2.5 text-base focus:border-[#2563EB]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="reg-password" className="block text-sm font-medium text-[#0F172A]">
                  Mật khẩu <span className="text-[#DC2626]">*</span>
                </label>
                <span id="hint-password" className="block text-xs text-[#64748B]">
                  Tối thiểu 8 ký tự, gồm chữ và số
                </span>
                <div className="relative mt-1">
                  <input
                    id="reg-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearFieldError('password');
                    }}
                    aria-invalid={Boolean(errors.password)}
                    aria-describedby={errors.password ? 'hint-password err-password' : 'hint-password'}
                    placeholder="••••••••"
                    className="w-full rounded-[10px] border border-[#E2E8F0] py-2.5 pl-3.5 pr-10 text-base focus:border-[#2563EB]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-pressed={showPassword}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p id="err-password" className="mt-1 text-xs text-[#DC2626]">
                    {errors.password}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="reg-confirm-password"
                  className="block text-sm font-medium text-[#0F172A]"
                >
                  Nhập lại mật khẩu <span className="text-[#DC2626]">*</span>
                </label>
                <span className="block text-xs text-transparent select-none">Gợi ý</span>
                <input
                  id="reg-confirm-password"
                  name="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    clearFieldError('confirmPassword');
                  }}
                  aria-invalid={Boolean(errors.confirmPassword)}
                  aria-describedby={errors.confirmPassword ? 'err-confirm-password' : undefined}
                  placeholder="••••••••"
                  className="mt-1 w-full rounded-[10px] border border-[#E2E8F0] px-3.5 py-2.5 text-base focus:border-[#2563EB]"
                />
                {errors.confirmPassword && (
                  <p id="err-confirm-password" className="mt-1 text-xs text-[#DC2626]">
                    {errors.confirmPassword}
                  </p>
                )}
              </div>
            </div>

            <div>
              <div className="flex items-start gap-2.5">
                <input
                  id="reg-rules"
                  name="acceptedRules"
                  type="checkbox"
                  checked={acceptedRules}
                  onChange={(e) => {
                    setAcceptedRules(e.target.checked);
                    clearFieldError('acceptedRules');
                  }}
                  className="mt-1 h-4 w-4 rounded border-[#E2E8F0] accent-[#2563EB]"
                />
                <label htmlFor="reg-rules" className="text-sm text-[#0F172A]">
                  Tôi đã đọc và đồng ý tuân thủ{' '}
                  <Link
                    to="/community-rules"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#2563EB] hover:underline"
                  >
                    Quy tắc cộng đồng StudyMate
                  </Link>
                  . <span className="text-[#DC2626]">*</span>
                </label>
              </div>
              {errors.acceptedRules && (
                <p className="mt-1 text-xs text-[#DC2626]">{errors.acceptedRules}</p>
              )}
            </div>

            <Button type="submit" size="lg" loading={submitting} className="w-full">
              Tạo tài khoản
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-[#64748B]">
            Đã có tài khoản?{' '}
            <Link to="/login" className="font-semibold text-[#2563EB] hover:underline">
              Đăng nhập
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}

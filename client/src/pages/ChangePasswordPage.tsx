import { FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { changePasswordApi } from '../api/auth';
import { getApiErrorMessage } from '../api/client';
import { Button } from '../components/Button';
import { Navbar } from '../components/Navbar';

export function ChangePasswordPage() {
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    document.title = 'Đổi mật khẩu | StudyMate';
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (newPassword.length < 8 || !/[a-zA-Z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setErrorMsg('Mật khẩu mới phải có tối thiểu 8 ký tự, gồm ít nhất 1 chữ cái và 1 chữ số.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Mật khẩu mới nhập lại không khớp.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await changePasswordApi({ currentPassword, newPassword, confirmPassword });
      toast.success(res.message);
      navigate('/');
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Không thể đổi mật khẩu.');
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar />
      <main className="mx-auto max-w-lg px-4 py-8 sm:px-6">
        <section className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-xl font-bold text-[#0F172A]">Đổi mật khẩu</h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Nhập mật khẩu hiện tại để xác thực trước khi đặt mật khẩu mới.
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
              <label htmlFor="cur-pwd" className="block text-sm font-medium text-[#0F172A]">
                Mật khẩu hiện tại
              </label>
              <input
                id="cur-pwd"
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1.5 w-full rounded-[10px] border border-[#E2E8F0] px-3.5 py-2.5 text-base focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label htmlFor="new-pwd" className="block text-sm font-medium text-[#0F172A]">
                Mật khẩu mới
              </label>
              <span className="block text-xs text-[#64748B]">
                Tối thiểu 8 ký tự, có ít nhất 1 chữ cái và 1 chữ số
              </span>
              <input
                id="new-pwd"
                type="password"
                required
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full rounded-[10px] border border-[#E2E8F0] px-3.5 py-2.5 text-base focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label htmlFor="cfm-pwd" className="block text-sm font-medium text-[#0F172A]">
                Nhập lại mật khẩu mới
              </label>
              <input
                id="cfm-pwd"
                type="password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1.5 w-full rounded-[10px] border border-[#E2E8F0] px-3.5 py-2.5 text-base focus:border-[#2563EB]"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => navigate('/')}>
                Hủy
              </Button>
              <Button type="submit" loading={submitting}>
                Lưu mật khẩu mới
              </Button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}

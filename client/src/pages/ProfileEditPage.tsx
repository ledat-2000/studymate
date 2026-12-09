import { ArrowLeft, Camera, Save } from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useId, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import { updateMyProfileApi, uploadMyAvatarApi } from '../api/auth';
import { getApiErrorMessage } from '../api/client';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { Navbar } from '../components/Navbar';
import { useAuthStore } from '../stores/useAuthStore';
import { AUDIENCE_LABELS, AudienceType } from '../utils/format';

export function ProfileEditPage() {
  const { user, setUser } = useAuthStore();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [audience, setAudience] = useState<AudienceType>(user?.audience ?? 'UNIVERSITY');
  const [school, setSchool] = useState(user?.school ?? '');
  const [savingInfo, setSavingInfo] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const fullNameId = useId();
  const audienceId = useId();
  const schoolId = useId();
  const emailId = useId();
  const usernameId = useId();

  useEffect(() => {
    document.title = 'Chỉnh sửa hồ sơ | StudyMate';
  }, []);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setAudience(user.audience);
      setSchool(user.school ?? '');
    }
  }, [user]);

  if (!user) return null;

  const handleAvatarChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Chỉ hỗ trợ ảnh đại diện định dạng JPG, PNG hoặc WEBP.');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error('Ảnh đại diện không được vượt quá 2MB.');
      return;
    }

    setUploadingAvatar(true);
    try {
      const updatedUser = await uploadMyAvatarApi(file);
      setUser(updatedUser);
      toast.success('Đã cập nhật ảnh đại diện.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải ảnh đại diện lên.'));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSavingInfo(true);
    try {
      const updated = await updateMyProfileApi({
        fullName: fullName.trim(),
        audience,
        school: school.trim() || null,
      });
      setUser(updated);
      toast.success('Đã lưu thông tin hồ sơ cá nhân.');
      navigate('/profile');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể cập nhật thông tin cá nhân.'));
    } finally {
      setSavingInfo(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar />

      <main className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A]">Chỉnh sửa hồ sơ cá nhân</h1>
            <p className="mt-1 text-sm text-[#64748B]">
              Cập nhật ảnh đại diện, họ tên, đối tượng học tập và trường học của bạn.
            </p>
          </div>
          <Link
            to="/profile"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2563EB] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Quay lại hồ sơ
          </Link>
        </div>

        {/* Khu vực ảnh đại diện */}
        <section className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-[#0F172A]">Ảnh đại diện</h2>
          <p className="mt-1 text-xs text-[#64748B]">
            Định dạng JPG, PNG hoặc WEBP, tối đa 2MB. Hệ thống tự động cắt vuông kích thước 256×256.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-4">
            <Avatar fullName={user.fullName} avatarUrl={user.avatarUrl} size="lg" />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={handleAvatarChange}
            />
            <Button
              type="button"
              variant="outline"
              loading={uploadingAvatar}
              onClick={() => fileInputRef.current?.click()}
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              Chọn ảnh mới
            </Button>
          </div>
        </section>

        {/* Form thông tin cá nhân */}
        <form
          onSubmit={handleSubmit}
          className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 shadow-sm space-y-4"
        >
          <h2 className="text-base font-bold text-[#0F172A]">Thông tin tài khoản</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor={emailId} className="block text-sm font-medium text-[#0F172A]">
                Email
              </label>
              <input
                id={emailId}
                type="email"
                value={user.email}
                disabled
                className="w-full rounded-[12px] border border-[#E2E8F0] bg-slate-100 px-3.5 py-2.5 text-sm text-[#64748B]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor={usernameId} className="block text-sm font-medium text-[#0F172A]">
                Tên tài khoản
              </label>
              <input
                id={usernameId}
                type="text"
                value={user.username}
                disabled
                className="w-full rounded-[12px] border border-[#E2E8F0] bg-slate-100 px-3.5 py-2.5 text-sm text-[#64748B]"
              />
            </div>
          </div>
          <p className="text-xs text-[#64748B]">
            Email và tên tài khoản được dùng làm định danh cố định, không thay đổi được ở phiên bản này.
          </p>

          <div className="space-y-1.5">
            <label htmlFor={fullNameId} className="block text-sm font-medium text-[#0F172A]">
              Họ và tên <span className="text-[#DC2626]">*</span>
            </label>
            <input
              id={fullNameId}
              type="text"
              required
              minLength={2}
              maxLength={50}
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-[12px] border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor={audienceId} className="block text-sm font-medium text-[#0F172A]">
              Đối tượng <span className="text-[#DC2626]">*</span>
            </label>
            <select
              id={audienceId}
              value={audience}
              onChange={(e) => setAudience(e.target.value as AudienceType)}
              className="w-full rounded-[12px] border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A]"
            >
              {(Object.keys(AUDIENCE_LABELS) as AudienceType[]).map((key) => (
                <option key={key} value={key}>
                  {AUDIENCE_LABELS[key]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={schoolId} className="block text-sm font-medium text-[#0F172A]">
              Trường học (tùy chọn)
            </label>
            <input
              id={schoolId}
              type="text"
              maxLength={100}
              value={school}
              onChange={(e) => setSchool(e.target.value)}
              placeholder="Ví dụ: ĐH Bách khoa Hà Nội hoặc THPT Chu Văn An"
              className="w-full rounded-[12px] border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
            <Link
              to="/change-password"
              className="text-sm font-medium text-[#2563EB] hover:underline"
            >
              Đổi mật khẩu tài khoản →
            </Link>

            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => navigate('/profile')}>
                Hủy
              </Button>
              <Button type="submit" loading={savingInfo}>
                <Save className="h-4 w-4" aria-hidden="true" />
                Lưu thay đổi
              </Button>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}

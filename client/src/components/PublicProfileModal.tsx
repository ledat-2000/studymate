import { useEffect, useState } from 'react';
import { BookOpen, GraduationCap, School } from 'lucide-react';
import { getApiErrorMessage } from '../api/client';
import { getPublicProfileApi, PublicUserProfilePayload } from '../api/auth';
import { Avatar } from './Avatar';
import { LevelBadge } from './LevelBadge';
import { Modal } from './Modal';
import { SkeletonBox } from './Skeleton';
import { AUDIENCE_LABELS } from '../utils/format';

interface PublicProfileModalProps {
  userId: string | null;
  onClose: () => void;
}

/**
 * Hộp thoại hiển thị hồ sơ thu gọn của thành viên cùng phòng (Mục X: không email, không lịch sử).
 */
export function PublicProfileModal({ userId, onClose }: PublicProfileModalProps) {
  const [profile, setProfile] = useState<PublicUserProfilePayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      setErrorMsg('');
      return;
    }

    let mounted = true;
    setLoading(true);
    setErrorMsg('');

    getPublicProfileApi(userId)
      .then((data) => {
        if (mounted) setProfile(data);
      })
      .catch((err) => {
        if (mounted) {
          setErrorMsg(getApiErrorMessage(err, 'Không thể tải hồ sơ thành viên.'));
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [userId]);

  return (
    <Modal open={Boolean(userId)} onClose={onClose} title="Hồ sơ thành viên">
      {loading ? (
        <div className="space-y-3">
          <SkeletonBox className="h-16" />
          <SkeletonBox className="h-28" />
        </div>
      ) : errorMsg ? (
        <p className="text-sm text-[#DC2626]">{errorMsg}</p>
      ) : profile ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3.5 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <Avatar fullName={profile.fullName} avatarUrl={profile.avatarUrl} size="lg" />
            <div className="min-w-0 space-y-1">
              <p className="truncate text-base font-bold text-[#0F172A]">{profile.fullName}</p>
              <p className="truncate text-xs text-[#64748B]">@{profile.username}</p>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B]">
                <span className="inline-flex items-center gap-1">
                  <GraduationCap className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                  {AUDIENCE_LABELS[profile.audience]}
                </span>
                {profile.school && (
                  <span className="inline-flex items-center gap-1">
                    <School className="h-3.5 w-3.5 text-[#0EA5E9]" aria-hidden="true" />
                    {profile.school}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
              <BookOpen className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
              Môn học & Trình độ ({profile.subjects.length})
            </p>
            {profile.subjects.length === 0 ? (
              <p className="text-sm text-[#64748B]">Thành viên chưa chọn môn học nào.</p>
            ) : (
              <div className="space-y-2">
                {profile.subjects.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2"
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-[#2563EB] mr-2">
                        {sub.code}
                      </span>
                      <span className="text-sm text-[#0F172A]">{sub.name}</span>
                    </div>
                    {sub.level ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <LevelBadge level={sub.level} />
                        {sub.score !== null && (
                          <span className="text-xs font-semibold text-[#64748B]">
                            {sub.score}/100
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-[#64748B]">Chưa kiểm tra</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

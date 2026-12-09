import { Flag, ShieldBan, User } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '../../api/client';
import { blockUserApi, RoomMemberState } from '../../api/rooms';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { LevelBadge } from '../../components/LevelBadge';
import { Modal } from '../../components/Modal';
import { PublicProfileModal } from '../../components/PublicProfileModal';
import { AUDIENCE_LABELS } from '../../utils/format';

interface RoomMembersPanelProps {
  members: RoomMemberState[];
  currentUserId: string;
  readOnly?: boolean;
  onReportMember: (member: RoomMemberState) => void;
}

export function RoomMembersPanel({
  members,
  currentUserId,
  readOnly = false,
  onReportMember,
}: RoomMembersPanelProps) {
  const [blockTarget, setBlockTarget] = useState<RoomMemberState | null>(null);
  const [blocking, setBlocking] = useState(false);
  const [publicUserId, setPublicUserId] = useState<string | null>(null);

  const handleConfirmBlock = async () => {
    if (!blockTarget) return;
    setBlocking(true);
    try {
      const res = await blockUserApi(blockTarget.id);
      toast.success(res.message);
      setBlockTarget(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể chặn người dùng này.'));
    } finally {
      setBlocking(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-3.5 space-y-3 bg-white">
      {members.map((m) => {
        const isSelf = m.id === currentUserId;
        const statusDot =
          m.presence === 'ONLINE'
            ? 'bg-[#16A34A]'
            : m.presence === 'LEFT'
              ? 'bg-slate-400'
              : 'bg-[#F59E0B]';
        const statusLabel =
          readOnly && m.presence !== 'LEFT'
            ? 'Đã tham gia'
            : m.presence === 'ONLINE'
              ? 'Trực tuyến'
              : m.presence === 'LEFT'
                ? 'Đã rời phòng'
                : 'Mất kết nối';

        return (
          <div
            key={m.id}
            className="rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar fullName={m.fullName} avatarUrl={m.avatarUrl} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#0F172A]">
                    {m.fullName} {isSelf ? '(Bạn)' : ''}
                  </p>
                  <p className="truncate text-xs text-[#64748B]">
                    @{m.username} · {AUDIENCE_LABELS[m.audience]}
                  </p>
                  {m.school && <p className="truncate text-xs text-[#64748B]">{m.school}</p>}
                </div>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <LevelBadge level={m.levelAtMatch} />
                <span className="text-xs font-semibold text-[#2563EB]">
                  {m.scoreAtMatch}/100
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-2">
              <div className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
                <span className={`h-2 w-2 rounded-full ${statusDot}`} />
                <span>{statusLabel}</span>
              </div>

              {!isSelf && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPublicUserId(m.id)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#2563EB] hover:bg-blue-50 transition-colors"
                  >
                    <User className="h-3.5 w-3.5" aria-hidden="true" />
                    Hồ sơ
                  </button>
                  <button
                    type="button"
                    onClick={() => onReportMember(m)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#64748B] hover:bg-red-50 hover:text-[#DC2626] transition-colors"
                  >
                    <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                    Báo cáo
                  </button>
                  <button
                    type="button"
                    onClick={() => setBlockTarget(m)}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#64748B] hover:bg-slate-200 hover:text-[#0F172A] transition-colors"
                  >
                    <ShieldBan className="h-3.5 w-3.5" aria-hidden="true" />
                    Chặn
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })}

      <Modal
        open={Boolean(blockTarget)}
        onClose={() => setBlockTarget(null)}
        title="Xác nhận chặn người dùng"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#0F172A]">
            Bạn có chắc chắn muốn chặn <strong>{blockTarget?.fullName}</strong>? Hai bạn sẽ không bao giờ được ghép chung phòng học nữa.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" autoFocus onClick={() => setBlockTarget(null)}>
              Hủy
            </Button>
            <Button variant="danger" loading={blocking} onClick={handleConfirmBlock}>
              Xác nhận chặn
            </Button>
          </div>
        </div>
      </Modal>

      <PublicProfileModal userId={publicUserId} onClose={() => setPublicUserId(null)} />
    </div>
  );
}

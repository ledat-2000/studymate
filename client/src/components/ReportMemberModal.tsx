import { FormEvent, useEffect, useId, useState } from 'react';
import toast from 'react-hot-toast';
import { getApiErrorMessage } from '../api/client';
import {
  createReportApi,
  REPORT_REASON_LABELS,
  ReportReasonType,
  RoomMemberState,
} from '../api/rooms';
import { Button } from './Button';
import { Modal } from './Modal';

interface ReportMemberModalProps {
  open: boolean;
  roomId: string;
  members: RoomMemberState[];
  initialUserId?: string;
  onClose: () => void;
}

export function ReportMemberModal({
  open,
  roomId,
  members,
  initialUserId,
  onClose,
}: ReportMemberModalProps) {
  const [targetUserId, setTargetUserId] = useState(initialUserId ?? '');
  const [reason, setReason] = useState<ReportReasonType>('INAPPROPRIATE_LANGUAGE');
  const [detail, setDetail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const memberSelectId = useId();
  const reasonSelectId = useId();
  const detailInputId = useId();

  useEffect(() => {
    if (open) {
      setTargetUserId(initialUserId || members[0]?.id || '');
      setReason('INAPPROPRIATE_LANGUAGE');
      setDetail('');
    }
  }, [open, initialUserId, members]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!targetUserId) {
      toast.error('Vui lòng chọn thành viên cần báo cáo.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await createReportApi({
        reportedUserId: targetUserId,
        roomId,
        reason,
        detail: detail.trim() || undefined,
      });
      toast.success(res.message);
      onClose();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể gửi báo cáo.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Báo cáo thành viên vi phạm">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor={memberSelectId} className="block text-sm font-medium text-[#0F172A]">
            Thành viên cần báo cáo
          </label>
          <select
            id={memberSelectId}
            value={targetUserId}
            onChange={(e) => setTargetUserId(e.target.value)}
            className="w-full rounded-[12px] border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A]"
            required
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName} (@{m.username})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor={reasonSelectId} className="block text-sm font-medium text-[#0F172A]">
            Lý do báo cáo
          </label>
          <select
            id={reasonSelectId}
            value={reason}
            onChange={(e) => setReason(e.target.value as ReportReasonType)}
            className="w-full rounded-[12px] border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A]"
            required
          >
            {(Object.keys(REPORT_REASON_LABELS) as ReportReasonType[]).map((key) => (
              <option key={key} value={key}>
                {REPORT_REASON_LABELS[key]}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor={detailInputId} className="block text-sm font-medium text-[#0F172A]">
            Mô tả thêm (tùy chọn)
          </label>
          <textarea
            id={detailInputId}
            rows={3}
            maxLength={500}
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            placeholder="Mô tả ngắn gọn hành vi hoặc nội dung vi phạm để quản trị viên xem xét..."
            className="w-full rounded-[12px] border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-sm text-[#0F172A]"
          />
          <p className="text-right text-xs text-[#64748B]">{detail.length}/500 ký tự</p>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" variant="danger" loading={submitting}>
            Gửi báo cáo
          </Button>
        </div>
      </form>
    </Modal>
  );
}

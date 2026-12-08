import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import { MatchFoundState, useMatchStore } from '../stores/useMatchStore';
import { AUDIENCE_LABELS } from '../utils/format';
import { Avatar } from './Avatar';
import { Button } from './Button';
import { LevelBadge } from './LevelBadge';
import { Modal } from './Modal';

function playMatchChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.08, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.26);
    });
  } catch {
    // Bỏ qua nếu trình duyệt chặn autoplay WebAudio
  }
}

function MatchFoundModalContent({
  matchFound,
  onEnterRoom,
}: {
  matchFound: MatchFoundState;
  onEnterRoom: (roomId: string) => void;
}) {
  const [countdown, setCountdown] = useState(5);

  useEffect(() => {
    playMatchChime();

    const originalTitle = document.title;
    let flash = false;
    const titleInterval = window.setInterval(() => {
      flash = !flash;
      document.title = flash ? 'Đã tìm thấy bạn học! | StudyMate' : originalTitle;
    }, 600);

    const countdownInterval = window.setInterval(() => {
      setCountdown((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => {
      window.clearInterval(titleInterval);
      window.clearInterval(countdownInterval);
      document.title = originalTitle;
    };
  }, [matchFound.roomId]);

  useEffect(() => {
    if (countdown <= 0) {
      onEnterRoom(matchFound.roomId);
    }
  }, [countdown, matchFound.roomId, onEnterRoom]);

  return (
    <Modal
      open
      onClose={() => onEnterRoom(matchFound.roomId)}
      title="Đã tìm thấy bạn học phù hợp!"
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-5">
        <div className="flex items-center gap-3 rounded-[12px] border border-blue-100 bg-blue-50/70 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#2563EB] text-white">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#0F172A]">
              Môn {matchFound.subject.name} ·{' '}
              {matchFound.mode === 'ONE_ON_ONE' ? 'Học 1-1' : 'Học nhóm'}
            </p>
            <p className="text-xs text-[#64748B]">
              Phòng #{matchFound.roomCode} đã sẵn sàng. Đang tự động vào phòng sau{' '}
              <strong className="text-[#2563EB]">{countdown} giây</strong>…
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          <h2 className="text-sm font-semibold text-[#0F172A]">
            Thành viên cùng phòng ({matchFound.members.length} người)
          </h2>
          {matchFound.members.map((member) => (
            <div
              key={member.id}
              className="flex items-center justify-between gap-3 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Avatar fullName={member.fullName} avatarUrl={member.avatarUrl} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[#0F172A]">{member.fullName}</p>
                  <p className="truncate text-xs text-[#64748B]">
                    {AUDIENCE_LABELS[member.audience]}
                    {member.school ? ` · ${member.school}` : ''}
                  </p>
                </div>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0">
                <LevelBadge level={member.levelAtMatch} />
                <span className="text-xs font-semibold text-[#2563EB]">
                  {member.scoreAtMatch}/100 điểm
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <Button
            size="lg"
            onClick={() => onEnterRoom(matchFound.roomId)}
            className="w-full sm:w-auto"
          >
            Vào phòng ngay ({countdown}s)
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function MatchFoundOverlay() {
  const { matchFound, clearMatchFound } = useMatchStore();
  const navigate = useNavigate();

  if (!matchFound) return null;

  const handleEnterRoom = (targetRoomId: string) => {
    clearMatchFound();
    navigate(`/rooms/${targetRoomId}`);
  };

  return (
    <MatchFoundModalContent
      key={matchFound.roomId}
      matchFound={matchFound}
      onEnterRoom={handleEnterRoom}
    />
  );
}

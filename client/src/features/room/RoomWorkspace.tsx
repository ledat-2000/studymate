import { Clock, MessageSquare } from 'lucide-react';
import { ReactNode, useId, useMemo, useState } from 'react';
import { RoomBoardPayload, RoomChatMessage, RoomMemberState, RoomStatePayload } from '../../api/rooms';
import { Logo } from '../../components/Logo';
import { ReportMemberModal } from '../../components/ReportMemberModal';
import { formatDateTimeVN, formatDurationSeconds } from '../../utils/format';
import { ExcalidrawBoard } from './ExcalidrawBoard';
import { RoomMobileDrawer, RoomSidebarPanel, RoomTabKey } from './RoomSidebarPanel';

interface RoomWorkspaceProps {
  room: RoomStatePayload;
  initialBoard: RoomBoardPayload | null;
  messages: RoomChatMessage[];
  currentUserId: string;
  typingUserNames?: string[];
  readOnly: boolean;
  elapsedSeconds: number;
  titlePrefix?: string;
  showStartTimestamp?: boolean;
  hasUnreadChat?: boolean;
  onClearUnreadChat?: () => void;
  activeTab: RoomTabKey;
  onTabChange: (tab: RoomTabKey) => void;
  drawerOpen: boolean;
  onDrawerOpenChange: (open: boolean) => void;
  onSendMessage?: (content: string) => void;
  onTyping?: () => void;
  headerActions: ReactNode;
}

/**
 * Bố cục chung cho cả Phòng học trực tuyến và Trang xem lại buổi học (Mục IX.1 & IX.5).
 */
export function RoomWorkspace({
  room,
  initialBoard,
  messages,
  currentUserId,
  typingUserNames = [],
  readOnly,
  elapsedSeconds,
  titlePrefix = '',
  showStartTimestamp = false,
  hasUnreadChat = false,
  onClearUnreadChat,
  activeTab,
  onTabChange,
  drawerOpen,
  onDrawerOpenChange,
  onSendMessage,
  onTyping,
  headerActions,
}: RoomWorkspaceProps) {
  const mobileDrawerId = useId();
  const [reportTarget, setReportTarget] = useState<RoomMemberState | null>(null);

  const otherMembers = useMemo(
    () => room.members.filter((m) => m.id !== currentUserId),
    [room.members, currentUserId]
  );

  const handleTabSelect = (tab: RoomTabKey) => {
    onTabChange(tab);
    if (tab === 'chat') {
      onClearUnreadChat?.();
    }
  };

  const handleOpenDrawer = () => {
    onDrawerOpenChange(true);
    if (activeTab === 'chat') {
      onClearUnreadChat?.();
    }
  };

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[#F8FAFC]">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-white px-3 py-2.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-3">
          <Logo size="sm" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-[#2563EB]">
                {room.subject.code}
              </span>
              <span className="hidden rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-[#64748B] sm:inline">
                {room.mode === 'ONE_ON_ONE' ? '1-1' : 'Nhóm'}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${
                  readOnly ? 'bg-slate-100 text-[#64748B]' : 'bg-emerald-50 text-[#16A34A]'
                }`}
              >
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {formatDurationSeconds(elapsedSeconds)}
                {showStartTimestamp ? ` · ${formatDateTimeVN(room.createdAt)}` : ''}
              </span>
            </div>
            <h1 className="truncate text-sm font-bold text-[#0F172A] sm:text-base">
              {titlePrefix}
              {room.name}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">{headerActions}</div>
      </header>

      <div className="relative flex flex-1 min-h-0">
        <section className="flex-1 min-w-0 min-h-0">
          <ExcalidrawBoard
            roomId={room.id}
            roomCode={room.code}
            initialBoard={initialBoard}
            readOnly={readOnly}
          />
        </section>

        <aside className="hidden lg:flex lg:w-[340px] xl:w-[380px] shrink-0 flex-col border-l border-[#E2E8F0] bg-white">
          <RoomSidebarPanel
            activeTab={activeTab}
            onTabChange={handleTabSelect}
            hasUnreadChat={hasUnreadChat}
            messages={messages}
            members={room.members}
            currentUserId={currentUserId}
            typingUserNames={typingUserNames}
            readOnly={readOnly}
            onSendMessage={onSendMessage ?? (() => undefined)}
            onTyping={onTyping ?? (() => undefined)}
            onReportMember={(m) => setReportTarget(m)}
          />
        </aside>

        <button
          type="button"
          aria-controls={mobileDrawerId}
          aria-expanded={drawerOpen}
          aria-label="Mở khung trò chuyện và thành viên"
          onClick={handleOpenDrawer}
          className="fixed bottom-4 right-4 z-30 inline-flex items-center gap-2 rounded-full bg-[#2563EB] px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-[#1D4ED8] lg:hidden"
        >
          <span className="relative inline-flex items-center">
            <MessageSquare className="h-5 w-5" aria-hidden="true" />
            {hasUnreadChat && (
              <span
                className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-[#2563EB] bg-[#DC2626]"
                aria-label="Có tin nhắn mới"
              />
            )}
          </span>
          <span>Chat & Thành viên</span>
        </button>
      </div>

      <RoomMobileDrawer
        id={mobileDrawerId}
        open={drawerOpen}
        onClose={() => onDrawerOpenChange(false)}
        activeTab={activeTab}
        onTabChange={handleTabSelect}
        hasUnreadChat={hasUnreadChat}
        messages={messages}
        members={room.members}
        currentUserId={currentUserId}
        typingUserNames={typingUserNames}
        readOnly={readOnly}
        onSendMessage={onSendMessage ?? (() => undefined)}
        onTyping={onTyping ?? (() => undefined)}
        onReportMember={(m) => {
          onDrawerOpenChange(false);
          setReportTarget(m);
        }}
      />

      <ReportMemberModal
        open={Boolean(reportTarget)}
        roomId={room.id}
        members={otherMembers}
        initialUserId={reportTarget?.id}
        onClose={() => setReportTarget(null)}
      />
    </div>
  );
}

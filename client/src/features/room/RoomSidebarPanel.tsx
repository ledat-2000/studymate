import { MessageSquare, Users, X } from 'lucide-react';
import { KeyboardEvent, useEffect, useId, useRef } from 'react';
import { RoomChatMessage, RoomMemberState } from '../../api/rooms';
import { RoomChatPanel } from './RoomChatPanel';
import { RoomMembersPanel } from './RoomMembersPanel';

export type RoomTabKey = 'chat' | 'members';

interface RoomSidebarPanelProps {
  activeTab: RoomTabKey;
  onTabChange: (tab: RoomTabKey) => void;
  hasUnreadChat: boolean;
  messages: RoomChatMessage[];
  members: RoomMemberState[];
  currentUserId: string;
  typingUserNames: string[];
  readOnly?: boolean;
  onSendMessage: (content: string) => void;
  onTyping: () => void;
  onReportMember: (member: RoomMemberState) => void;
}

export function RoomSidebarPanel({
  activeTab,
  onTabChange,
  hasUnreadChat,
  messages,
  members,
  currentUserId,
  typingUserNames,
  readOnly = false,
  onSendMessage,
  onTyping,
  onReportMember,
}: RoomSidebarPanelProps) {
  const chatTabId = useId();
  const membersTabId = useId();
  const chatBtnRef = useRef<HTMLButtonElement>(null);
  const membersBtnRef = useRef<HTMLButtonElement>(null);

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const next: RoomTabKey = activeTab === 'chat' ? 'members' : 'chat';
      onTabChange(next);
      if (next === 'chat') {
        chatBtnRef.current?.focus();
      } else {
        membersBtnRef.current?.focus();
      }
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div
        role="tablist"
        aria-label="Khung trò chuyện và thành viên"
        className="flex shrink-0 border-b border-[#E2E8F0] bg-[#F8FAFC]"
      >
        <button
          ref={chatBtnRef}
          id={chatTabId}
          type="button"
          role="tab"
          aria-selected={activeTab === 'chat'}
          tabIndex={activeTab === 'chat' ? 0 : -1}
          onClick={() => onTabChange('chat')}
          onKeyDown={handleTabKeyDown}
          className={`sm-tab-btn flex flex-1 items-center justify-center gap-2 px-3 py-3 text-sm font-medium transition-colors ${
            activeTab === 'chat' ? 'bg-white text-[#2563EB]' : 'text-[#64748B] hover:text-[#0F172A]'
          }`}
        >
          <span className="relative inline-flex items-center">
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            {hasUnreadChat && activeTab !== 'chat' && (
              <span
                className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-[#DC2626]"
                aria-label="Có tin nhắn mới chưa đọc"
              />
            )}
          </span>
          <span>Trò chuyện</span>
        </button>

        <button
          ref={membersBtnRef}
          id={membersTabId}
          type="button"
          role="tab"
          aria-selected={activeTab === 'members'}
          tabIndex={activeTab === 'members' ? 0 : -1}
          onClick={() => onTabChange('members')}
          onKeyDown={handleTabKeyDown}
          className={`sm-tab-btn flex flex-1 items-center justify-center gap-2 px-3 py-3 text-sm font-medium transition-colors ${
            activeTab === 'members'
              ? 'bg-white text-[#2563EB]'
              : 'text-[#64748B] hover:text-[#0F172A]'
          }`}
        >
          <Users className="h-4 w-4" aria-hidden="true" />
          <span>Thành viên ({members.length})</span>
        </button>
      </div>

      <div
        role="tabpanel"
        aria-labelledby={chatTabId}
        hidden={activeTab !== 'chat'}
        className={activeTab === 'chat' ? 'flex-1 min-h-0' : 'hidden'}
      >
        <RoomChatPanel
          messages={messages}
          currentUserId={currentUserId}
          typingUserNames={typingUserNames}
          readOnly={readOnly}
          onSendMessage={onSendMessage}
          onTyping={onTyping}
        />
      </div>

      <div
        role="tabpanel"
        aria-labelledby={membersTabId}
        hidden={activeTab !== 'members'}
        className={activeTab === 'members' ? 'flex-1 min-h-0' : 'hidden'}
      >
        <RoomMembersPanel
          members={members}
          currentUserId={currentUserId}
          readOnly={readOnly}
          onReportMember={onReportMember}
        />
      </div>
    </div>
  );
}

interface RoomMobileDrawerProps extends RoomSidebarPanelProps {
  id: string;
  open: boolean;
  onClose: () => void;
}

/**
 * Ngăn kéo trò chuyện/thành viên trên màn hình di động dùng phần tử <dialog> chuẩn top-layer (Modern Web Guidance).
 */
export function RoomMobileDrawer({
  id,
  open,
  onClose,
  ...panelProps
}: RoomMobileDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      id={id}
      ref={dialogRef}
      aria-label="Khung trò chuyện và thành viên"
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) {
          onClose();
        }
      }}
      className="sm-right-drawer shadow-2xl"
    >
      <div className="flex h-full flex-col bg-white">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
          <p className="text-sm font-bold text-[#0F172A]">Trò chuyện & Thành viên</p>
          <button
            type="button"
            autoFocus
            onClick={onClose}
            aria-label="Đóng ngăn kéo"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 min-h-0">
          <RoomSidebarPanel {...panelProps} />
        </div>
      </div>
    </dialog>
  );
}

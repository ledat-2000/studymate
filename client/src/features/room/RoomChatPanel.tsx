import katex from 'katex';
import { Send } from 'lucide-react';
import { FormEvent, Fragment, KeyboardEvent, ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react';
import { RoomChatMessage } from '../../api/rooms';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { formatDateTimeVN } from '../../utils/format';

interface RoomChatPanelProps {
  messages: RoomChatMessage[];
  currentUserId: string;
  typingUserNames: string[];
  readOnly?: boolean;
  onSendMessage: (content: string) => void;
  onTyping: () => void;
}

const URL_REGEX = /(https?:\/\/[^\s<]+)/g;
const MATH_SEGMENT_REGEX = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;

/**
 * Hiển thị an toàn văn bản có link và công thức KaTeX ($...$, $$...$$) mà không chèn HTML thô từ người dùng.
 */
function renderSafeRichText(text: string): ReactNode[] {
  const mathParts = text.split(MATH_SEGMENT_REGEX);
  const output: ReactNode[] = [];

  mathParts.forEach((segment, segIdx) => {
    if (!segment) return;

    const isBlockMath = segment.startsWith('$$') && segment.endsWith('$$') && segment.length > 4;
    const isInlineMath =
      !isBlockMath && segment.startsWith('$') && segment.endsWith('$') && segment.length > 2;

    if (isBlockMath || isInlineMath) {
      const tex = isBlockMath ? segment.slice(2, -2) : segment.slice(1, -1);
      try {
        const html = katex.renderToString(tex, {
          displayMode: isBlockMath,
          throwOnError: false,
          trust: false,
        });
        output.push(
          <span
            key={`m-${segIdx}`}
            className={isBlockMath ? 'my-1 block overflow-x-auto' : 'inline-block align-middle'}
            // HTML đã được KaTeX tạo với trust: false (chặn macro nguy hiểm)
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      } catch {
        output.push(<Fragment key={`m-${segIdx}`}>{segment}</Fragment>);
      }
      return;
    }

    // Nhận dạng đường link https:// / http:// an toàn bằng React element thuần
    const linkParts = segment.split(URL_REGEX);
    linkParts.forEach((part, partIdx) => {
      if (!part) return;
      if (/^https?:\/\//i.test(part)) {
        output.push(
          <a
            key={`u-${segIdx}-${partIdx}`}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="underline break-all hover:opacity-80"
          >
            {part}
          </a>
        );
      } else {
        output.push(<Fragment key={`t-${segIdx}-${partIdx}`}>{part}</Fragment>);
      }
    });
  });

  return output;
}

export function RoomChatPanel({
  messages,
  currentUserId,
  typingUserNames,
  readOnly = false,
  onSendMessage,
  onTyping,
}: RoomChatPanelProps) {
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const lastTypingEmitRef = useRef<number>(0);
  const inputId = useId();

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length, typingUserNames.length]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    const trimmed = draft.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setDraft('');
  };

  // Áp dụng quy chuẩn Modern Web Guidance IME-safe Enter-to-submit cho bộ gõ tiếng Việt
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (e.nativeEvent.isComposing || e.keyCode === 229) {
        return;
      }
      formRef.current?.requestSubmit();
    }
  };

  const handleDraftChange = (value: string) => {
    setDraft(value);
    if (!readOnly && value.trim().length > 0) {
      const now = Date.now();
      if (now - lastTypingEmitRef.current > 1500) {
        lastTypingEmitRef.current = now;
        onTyping();
      }
    }
  };

  const typingText = useMemo(() => {
    if (typingUserNames.length === 0) return '';
    if (typingUserNames.length === 1) return `${typingUserNames[0]} đang nhập...`;
    return `${typingUserNames.join(', ')} đang nhập...`;
  }, [typingUserNames]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-white">
      <div
        ref={listRef}
        className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3 space-y-3"
      >
        {messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#64748B]">
            Chưa có tin nhắn nào. Hãy gửi lời chào để bắt đầu buổi học!
          </p>
        ) : (
          messages.map((msg) => {
            if (msg.type === 'SYSTEM') {
              return (
                <div key={msg.id} className="flex justify-center">
                  <div className="rounded-full bg-slate-100 px-3 py-1 text-center text-xs text-[#64748B]">
                    <span>{msg.content}</span>
                    <span className="ml-1.5 text-[11px] opacity-75">
                      {formatDateTimeVN(msg.createdAt).slice(11)}
                    </span>
                  </div>
                </div>
              );
            }

            const isOwn = msg.userId === currentUserId;
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-2.5 ${isOwn ? 'flex-row-reverse' : ''}`}
              >
                <Avatar
                  fullName={msg.user?.fullName ?? 'Thành viên'}
                  avatarUrl={msg.user?.avatarUrl}
                  size="sm"
                />
                <div className={`max-w-[82%] space-y-1 ${isOwn ? 'items-end flex flex-col' : ''}`}>
                  <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
                    <span className="font-medium text-[#0F172A]">
                      {isOwn ? 'Bạn' : msg.user?.fullName ?? 'Thành viên'}
                    </span>
                    <span>{formatDateTimeVN(msg.createdAt).slice(11)}</span>
                  </div>
                  <div
                    className={`rounded-[12px] px-3 py-2 text-sm whitespace-pre-wrap break-words ${
                      isOwn
                        ? 'bg-[#2563EB] text-white'
                        : 'border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]'
                    }`}
                  >
                    {renderSafeRichText(msg.content)}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {typingText && !readOnly && (
        <div className="border-t border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-1 text-xs italic text-[#64748B]">
          {typingText}
        </div>
      )}

      {!readOnly && (
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="border-t border-[#E2E8F0] bg-white p-3 space-y-2"
        >
          <label htmlFor={inputId} className="sr-only">
            Nhập tin nhắn trò chuyện
          </label>
          <div className="flex items-end gap-2">
            <textarea
              id={inputId}
              rows={2}
              maxLength={1000}
              value={draft}
              onChange={(e) => handleDraftChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Nhắn tin... (hỗ trợ $công thức$, Enter gửi, Shift+Enter xuống dòng)"
              className="flex-1 resize-none rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white"
            />
            <Button
              type="submit"
              size="sm"
              disabled={!draft.trim()}
              aria-label="Gửi tin nhắn"
              className="shrink-0 h-10 px-3"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
          <p className="text-[11px] text-[#64748B] text-right">{draft.length}/1000</p>
        </form>
      )}
    </div>
  );
}

import { ReactNode, useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  maxWidthClass?: string;
}

/**
 * Hộp thoại chuẩn HTML5 dùng phần tử <dialog> gốc với showModal()
 * để trình duyệt tự xử lý lớp phủ top-layer, inert nền và phím Esc.
 */
export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidthClass = 'max-w-lg',
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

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
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className={`w-[calc(100vw-2rem)] ${maxWidthClass} rounded-[12px] border border-[#E2E8F0] bg-white p-0 text-[#0F172A] shadow-xl`}
    >
      <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
        <h1 id={titleId} className="text-lg font-semibold text-[#0F172A]">
          {title}
        </h1>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hộp thoại"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A] transition-colors"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <div className="max-h-[80dvh] overflow-y-auto px-5 py-4">{children}</div>
    </dialog>
  );
}

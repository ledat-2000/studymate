import { FormEvent, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Button } from './Button';
import { Modal } from './Modal';
import { CompiledFormulaSvg, latexToFormulaSvg } from '../utils/mathjaxSvg';

interface FormulaModalProps {
  open: boolean;
  initialLatex?: string;
  isEditing?: boolean;
  onClose: () => void;
  onConfirm: (result: CompiledFormulaSvg & { latex: string }) => void;
}

interface SymbolItem {
  label: string;
  snippet: string;
  title: string;
}

const SYMBOL_GROUPS: { title: string; items: SymbolItem[] }[] = [
  {
    title: 'Phân số, Căn, Mũ',
    items: [
      { label: 'Phân số a/b', snippet: '\\frac{a}{b}', title: 'Phân số' },
      { label: 'Căn √x', snippet: '\\sqrt{x}', title: 'Căn bậc hai' },
      { label: 'Căn bậc n', snippet: '\\sqrt[n]{x}', title: 'Căn bậc n' },
      { label: 'Số mũ xⁿ', snippet: 'x^{n}', title: 'Lũy thừa' },
      { label: 'Chỉ số dưới aₙ', snippet: 'a_{n}', title: 'Chỉ số dưới' },
      { label: 'Trị tuyệt đối', snippet: '\\left| x \\right|', title: 'Giá trị tuyệt đối' },
    ],
  },
  {
    title: 'Giải tích, Vectơ, Ma trận',
    items: [
      { label: 'Tích phân ∫', snippet: '\\int_{a}^{b} f(x)\\,dx', title: 'Tích phân xác định' },
      { label: 'Tổng Σ', snippet: '\\sum_{i=1}^{n} a_i', title: 'Tổng sigma' },
      { label: 'Giới hạn lim', snippet: '\\lim_{x \\to 0} ', title: 'Giới hạn' },
      { label: 'Đạo hàm dy/dx', snippet: '\\frac{d}{dx}\\left( x^2 \\right)', title: 'Đạo hàm' },
      { label: 'Vectơ AB⃗', snippet: '\\overrightarrow{AB}', title: 'Vectơ' },
      { label: 'Vectơ ā', snippet: '\\vec{a}', title: 'Vectơ đơn vị' },
      {
        label: 'Ma trận 2×2',
        snippet: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}',
        title: 'Ma trận 2 hàng 2 cột',
      },
      {
        label: 'Hệ phương trình',
        snippet: '\\begin{cases} x + y = 5 \\\\ 2x - y = 1 \\end{cases}',
        title: 'Hệ phương trình',
      },
    ],
  },
  {
    title: 'Chữ Hy Lạp & Hóa học',
    items: [
      { label: 'α', snippet: '\\alpha', title: 'Alpha' },
      { label: 'β', snippet: '\\beta', title: 'Beta' },
      { label: 'γ', snippet: '\\gamma', title: 'Gamma' },
      { label: 'Δ', snippet: '\\Delta', title: 'Delta hoa' },
      { label: 'θ', snippet: '\\theta', title: 'Theta' },
      { label: 'λ', snippet: '\\lambda', title: 'Lambda' },
      { label: 'π', snippet: '\\pi', title: 'Pi' },
      { label: 'Ω', snippet: '\\Omega', title: 'Omega' },
      { label: '→ (PƯ)', snippet: '\\rightarrow', title: 'Mũi tên phản ứng' },
      { label: '⇌ (Thuận nghịch)', snippet: '\\rightleftharpoons', title: 'Cân bằng hóa học' },
      { label: 'H₂O', snippet: '\\text{H}_2\\text{O}', title: 'Công thức phân tử' },
      { label: 'Đồng vị C', snippet: '{}^{12}_{6}\\text{C}', title: 'Ký hiệu hạt nhân / đồng vị' },
    ],
  },
];

export function FormulaModal({
  open,
  initialLatex = '',
  isEditing = false,
  onClose,
  onConfirm,
}: FormulaModalProps) {
  const [latex, setLatex] = useState(initialLatex);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const inputId = useId();

  useEffect(() => {
    if (open) {
      setLatex(initialLatex);
      window.setTimeout(() => textareaRef.current?.focus(), 30);
    }
  }, [open, initialLatex]);

  const preview = useMemo(() => {
    if (!latex.trim()) {
      return { compiled: null as CompiledFormulaSvg | null, error: '' };
    }
    try {
      return { compiled: latexToFormulaSvg(latex), error: '' };
    } catch (err) {
      return {
        compiled: null,
        error: err instanceof Error ? err.message : 'Công thức LaTeX chưa hợp lệ.',
      };
    }
  }, [latex]);

  const handleInsertSnippet = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      setLatex((prev) => `${prev}${prev ? ' ' : ''}${snippet}`);
      return;
    }
    const start = el.selectionStart ?? latex.length;
    const end = el.selectionEnd ?? latex.length;
    const next = latex.slice(0, start) + snippet + latex.slice(end);
    setLatex(next);
    window.setTimeout(() => {
      el.focus();
      const caret = start + snippet.length;
      el.setSelectionRange(caret, caret);
    }, 0);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!preview.compiled) return;
    onConfirm({
      ...preview.compiled,
      latex: latex.trim(),
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Chỉnh sửa công thức toán học' : 'Chèn công thức lên bảng trắng'}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
            Bảng ký hiệu nhanh
          </p>
          <div className="space-y-2 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            {SYMBOL_GROUPS.map((group) => (
              <div key={group.title} className="space-y-1.5">
                <p className="text-xs font-medium text-[#64748B]">{group.title}</p>
                <div className="flex flex-wrap gap-1.5">
                  {group.items.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      title={item.title}
                      onClick={() => handleInsertSnippet(item.snippet)}
                      className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:border-[#2563EB] hover:text-[#2563EB] transition-colors"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor={inputId} className="block text-sm font-medium text-[#0F172A]">
            Mã LaTeX
          </label>
          <textarea
            id={inputId}
            ref={textareaRef}
            rows={3}
            value={latex}
            onChange={(e) => setLatex(e.target.value)}
            placeholder="Ví dụ: \int_0^1 x^2\,dx = \frac{1}{3}"
            className="w-full rounded-[12px] border border-[#E2E8F0] bg-white px-3.5 py-2.5 font-mono text-sm text-[#0F172A] focus:border-[#2563EB]"
          />
        </div>

        <div className="space-y-1.5">
          <p className="text-sm font-medium text-[#0F172A]">Xem trước trực tiếp (SVG)</p>
          <div className="flex min-h-[88px] items-center justify-center overflow-x-auto rounded-[12px] border border-[#E2E8F0] bg-white p-4">
            {preview.compiled ? (
              <img
                src={preview.compiled.dataUrl}
                alt="Xem trước công thức"
                className="max-h-36 max-w-full object-contain"
              />
            ) : preview.error ? (
              <p className="text-sm text-[#DC2626]">{preview.error}</p>
            ) : (
              <p className="text-sm text-[#64748B]">
                Nhập mã LaTeX hoặc chọn ký hiệu phía trên để xem trước công thức.
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={!preview.compiled}>
            {isEditing ? 'Cập nhật công thức' : 'Chèn lên bảng trắng'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

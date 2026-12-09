import { mathjax } from 'mathjax-full/js/mathjax.js';
import { TeX } from 'mathjax-full/js/input/tex.js';
import { AllPackages } from 'mathjax-full/js/input/tex/AllPackages.js';
import { SVG } from 'mathjax-full/js/output/svg.js';
import { liteAdaptor } from 'mathjax-full/js/adaptors/liteAdaptor.js';
import type { LiteElement } from 'mathjax-full/js/adaptors/lite/Element.js';
import { RegisterHTMLHandler } from 'mathjax-full/js/handlers/html.js';

const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);

const texJax = new TeX({ packages: AllPackages });
const svgJax = new SVG({ fontCache: 'none' });
const mathDoc = mathjax.document('', { InputJax: texJax, OutputJax: svgJax });

export interface CompiledFormulaSvg {
  svgMarkup: string;
  dataUrl: string;
  width: number;
  height: number;
}

function parseExDimension(raw: string | null, fallbackEx: number): number {
  if (!raw) return fallbackEx;
  const num = Number.parseFloat(raw.replace('ex', '').trim());
  return Number.isFinite(num) && num > 0 ? num : fallbackEx;
}

/**
 * Chuyển mã LaTeX thành ảnh SVG độc lập bằng MathJax (Mục IX.3) để chèn lên bảng trắng Excalidraw.
 */
export function latexToFormulaSvg(latex: string): CompiledFormulaSvg {
  const trimmed = latex.trim();
  if (!trimmed) {
    throw new Error('Vui lòng nhập nội dung công thức LaTeX.');
  }

  const node = mathDoc.convert(trimmed, { display: true });
  const rawOuter = adaptor.outerHTML(node);
  if (rawOuter.includes('data-mjx-error') || rawOuter.includes('merror')) {
    throw new Error('Công thức LaTeX chưa hợp lệ. Vui lòng kiểm tra cú pháp.');
  }

  const rawChild = adaptor.firstChild(node);
  if (!rawChild || adaptor.kind(rawChild).toLowerCase() !== 'svg') {
    throw new Error('Không thể dựng SVG từ công thức này.');
  }
  const svgEl = rawChild as LiteElement;

  // Quy đổi kích thước từ đơn vị ex sang px cố định để Excalidraw hiển thị sắc nét và đồng nhất
  const exWidth = parseExDimension(adaptor.getAttribute(svgEl, 'width'), 6);
  const exHeight = parseExDimension(adaptor.getAttribute(svgEl, 'height'), 2.5);
  const scalePxPerEx = 15;
  const width = Math.max(36, Math.round(exWidth * scalePxPerEx));
  const height = Math.max(28, Math.round(exHeight * scalePxPerEx));

  adaptor.setAttribute(svgEl, 'width', `${width}px`);
  adaptor.setAttribute(svgEl, 'height', `${height}px`);
  adaptor.setAttribute(svgEl, 'style', 'color: #0F172A;');

  const svgMarkup = adaptor.outerHTML(svgEl);
  const bytes = new TextEncoder().encode(svgMarkup);
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  const dataUrl = `data:image/svg+xml;base64,${btoa(binary)}`;

  return {
    svgMarkup,
    dataUrl,
    width,
    height,
  };
}

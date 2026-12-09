import { exportToBlob } from '@excalidraw/excalidraw';

/**
 * Xuất bảng trắng Excalidraw thành tệp ảnh PNG và tải xuống thiết bị (Mục IX.3 & IX.5).
 */
export async function downloadBoardAsPng(options: {
  elements: readonly Record<string, unknown>[];
  files?: Record<string, unknown>;
  viewBackgroundColor?: string;
  filename: string;
}): Promise<void> {
  const nonDeleted = options.elements.filter((el) => !el.isDeleted);

  const blob = await exportToBlob({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    elements: nonDeleted as any,
    appState: {
      viewBackgroundColor: options.viewBackgroundColor || '#ffffff',
      exportBackground: true,
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    files: (options.files ?? {}) as any,
    mimeType: 'image/png',
    exportPadding: 24,
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = options.filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

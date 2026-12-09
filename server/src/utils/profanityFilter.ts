/**
 * Bộ lọc từ ngữ thô tục tiếng Việt và tiếng Anh + làm sạch HTML trong chat (Mục IX.4).
 */

const PROFANITY_TERMS: string[] = [
  // Tiếng Việt
  'địt',
  'đụ',
  'đéo',
  'lồn',
  'cặc',
  'buồi',
  'dái',
  'đĩ',
  'phò',
  'ngu lồn',
  'vãi lồn',
  'vãi cặc',
  'chó chết',
  'khốn nạn',
  'súc vật',
  'má mày',
  'mẹ mày',
  'bố mày',
  'dm',
  'đm',
  'đkm',
  'vkl',
  'vcl',
  // Tiếng Anh
  'fuck',
  'fucking',
  'fucker',
  'shit',
  'bullshit',
  'bitch',
  'asshole',
  'bastard',
  'dick',
  'cock',
  'pussy',
  'cunt',
  'slut',
  'whore',
  'motherfucker',
  'stfu',
];

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Sắp xếp từ dài trước để cụm từ được thay trọn vẹn
const SORTED_TERMS = [...PROFANITY_TERMS].sort((a, b) => b.length - a.length);
const PROFANITY_REGEX = new RegExp(
  `(?<![\\p{L}\\p{N}])(${SORTED_TERMS.map(escapeRegExp).join('|')})(?![\\p{L}\\p{N}])`,
  'giu'
);

/**
 * Loại bỏ các thẻ HTML/script nguy hiểm nhưng giữ nguyên biểu thức toán học (vd: x < 5, $a > b$).
 */
export function sanitizeChatContent(raw: string): string {
  let cleaned = raw.replace(/\r\n/g, '\n');
  // Xóa hẳn khối <script>...</script> và <style>...</style> nếu có
  cleaned = cleaned.replace(/<\s*(script|style|iframe|object|embed)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
  // Xóa các thẻ HTML mở/đóng (bắt đầu bằng < kèm chữ cái hoặc / ngay sát)
  cleaned = cleaned.replace(/<\/?[a-zA-Z][^>]*>/g, '');
  return cleaned.trim();
}

/**
 * Thay thế từ ngữ thô tục bằng ***.
 */
export function filterProfanity(text: string): string {
  return text.replace(PROFANITY_REGEX, '***');
}

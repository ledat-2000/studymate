interface AvatarProps {
  fullName: string;
  avatarUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
}

const BG_PALETTE = [
  '#2563EB',
  '#0EA5E9',
  '#7C3AED',
  '#16A34A',
  '#D97706',
  '#DC2626',
  '#0891B2',
];

function pickColor(name: string): string {
  let sum = 0;
  for (let i = 0; i < name.length; i += 1) {
    sum += name.charCodeAt(i);
  }
  return BG_PALETTE[sum % BG_PALETTE.length];
}

function getInitial(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'U';
  const parts = cleaned.split(/\s+/);
  return parts[parts.length - 1].charAt(0).toUpperCase();
}

export function Avatar({ fullName, avatarUrl, size = 'md' }: AvatarProps) {
  const sizeClass =
    size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'lg'
        ? 'w-14 h-14 text-xl'
        : 'w-10 h-10 text-sm';

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={`Ảnh đại diện của ${fullName}`}
        className={`${sizeClass} rounded-full object-cover border border-[#E2E8F0] shrink-0`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      style={{ backgroundColor: pickColor(fullName) }}
      className={`${sizeClass} inline-flex items-center justify-center rounded-full font-semibold text-white shrink-0 select-none`}
    >
      {getInitial(fullName)}
    </span>
  );
}

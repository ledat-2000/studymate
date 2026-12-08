import { Link } from 'react-router-dom';

interface LogoProps {
  to?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function Logo({ to = '/', size = 'md' }: LogoProps) {
  const iconSize = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <Link to={to} className="inline-flex items-center gap-2.5 group shrink-0">
      <svg
        className={`${iconSize} transition-transform duration-200 group-hover:scale-105`}
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
      >
        {/* Hai bong bóng trò chuyện lồng nhau tượng trưng cho học tập cùng nhau */}
        <rect x="2" y="4" width="22" height="17" rx="6" fill="#2563EB" />
        <path d="M7 20L5 25L12 21H7Z" fill="#2563EB" />
        <rect
          x="12"
          y="13"
          width="22"
          height="17"
          rx="6"
          fill="#0EA5E9"
          stroke="#FFFFFF"
          strokeWidth="2"
        />
        <path d="M27 29L30 33L23 30H27Z" fill="#0EA5E9" />
      </svg>
      <span className={`${textSize} font-bold tracking-tight text-[#0F172A]`}>
        Study<span className="text-[#2563EB]">Mate</span>
      </span>
    </Link>
  );
}

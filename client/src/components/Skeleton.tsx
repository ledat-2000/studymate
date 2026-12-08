export function SkeletonBox({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-[12px] bg-slate-200/80 ${className}`} />;
}

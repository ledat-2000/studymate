import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Loader2, X } from 'lucide-react';
import { useMatchStore } from '../stores/useMatchStore';
import { formatDurationSeconds } from '../utils/format';

export function SearchStatusBanner() {
  const { presenceStatus, activeSearch, cancelSearch } = useMatchStore();
  const location = useLocation();
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (presenceStatus !== 'SEARCHING' || !activeSearch) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [presenceStatus, activeSearch]);

  if (presenceStatus !== 'SEARCHING' || !activeSearch) return null;
  if (location.pathname === '/find-mate') return null;

  const elapsedSecs = Math.max(0, Math.floor((nowMs - activeSearch.startedAt) / 1000));

  return (
    <div className="border-b border-blue-200 bg-blue-50 px-4 py-2 text-sm text-[#0F172A]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
        <Link
          to="/find-mate"
          className="inline-flex items-center gap-2 font-medium text-[#2563EB] hover:underline"
        >
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>
            Đang tìm bạn học môn <strong>{activeSearch.subject.name}</strong> (
            {activeSearch.mode === 'ONE_ON_ONE' ? '1-1' : 'Nhóm'}) · Đã chờ{' '}
            <span aria-live="off">{formatDurationSeconds(elapsedSecs)}</span> ·{' '}
            {activeSearch.searchingCount} người đang tìm
          </span>
        </Link>

        <button
          type="button"
          onClick={cancelSearch}
          className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          Hủy
        </button>
      </div>
    </div>
  );
}

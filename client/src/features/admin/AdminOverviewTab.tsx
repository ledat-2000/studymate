import {
  Activity,
  ClipboardCheck,
  Flag,
  RefreshCw,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { AdminStatsPayload, getAdminStatsApi } from '../../api/admin';
import { getApiErrorMessage } from '../../api/client';
import { Button } from '../../components/Button';
import { SkeletonBox } from '../../components/Skeleton';

export function AdminOverviewTab() {
  const [stats, setStats] = useState<AdminStatsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadStats = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const data = await getAdminStatsApi();
      setStats(data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải số liệu tổng quan.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  if (loading || !stats) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SkeletonBox className="h-28" />
          <SkeletonBox className="h-28" />
          <SkeletonBox className="h-28" />
        </div>
        <SkeletonBox className="h-48" />
      </div>
    );
  }

  const cards = [
    {
      label: 'Tổng người dùng',
      value: stats.totalUsers,
      sub: `${stats.lockedUsers} tài khoản đang khóa`,
      icon: Users,
      accent: 'bg-blue-50 text-[#2563EB]',
    },
    {
      label: 'Đang trực tuyến',
      value: stats.onlineUsersCount,
      sub: 'Số kết nối thực tế hiện tại',
      icon: UserCheck,
      accent: 'bg-emerald-50 text-[#16A34A]',
    },
    {
      label: 'Đang tìm bạn học',
      value: stats.searchingCount,
      sub: 'Trong hàng đợi ghép bạn',
      icon: Search,
      accent: 'bg-sky-50 text-[#0EA5E9]',
    },
    {
      label: 'Phòng đang hoạt động',
      value: stats.activeRoomsCount,
      sub: 'Phòng ở trạng thái ACTIVE',
      icon: Activity,
      accent: 'bg-violet-50 text-[#7C3AED]',
    },
    {
      label: 'Bài kiểm tra hôm nay',
      value: stats.testsTodayCount,
      sub: 'Theo múi giờ Asia/Ho_Chi_Minh',
      icon: ClipboardCheck,
      accent: 'bg-amber-50 text-[#F59E0B]',
    },
    {
      label: 'Báo cáo chờ xử lý',
      value: stats.openReportsCount,
      sub: 'Cần quản trị viên xem xét',
      icon: Flag,
      accent: 'bg-red-50 text-[#DC2626]',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-[#0F172A]">Số liệu hoạt động thực tế</h2>
        <Button
          size="sm"
          variant="outline"
          loading={refreshing}
          onClick={() => void loadStats(true)}
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Làm mới số liệu
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="flex items-start gap-4 rounded-[12px] border border-[#E2E8F0] bg-white p-5 shadow-sm"
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] ${card.accent}`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-medium text-[#64748B]">{card.label}</p>
                <p className="mt-0.5 text-2xl font-bold text-[#0F172A]">{card.value}</p>
                <p className="mt-0.5 text-xs text-[#64748B]">{card.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      <section className="rounded-[12px] border border-[#E2E8F0] bg-white p-5 shadow-sm space-y-3">
        <h3 className="text-base font-bold text-[#0F172A]">
          Số người đang tìm bạn theo từng môn học
        </h3>
        {stats.searchingBySubject.length === 0 ? (
          <p className="text-sm text-[#64748B]">
            Hiện tại không có người dùng nào đang chờ trong hàng đợi tìm bạn học.
          </p>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-label="Hàng đợi tìm bạn theo môn học"
            className="overflow-x-auto"
          >
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs uppercase text-[#64748B]">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Mã môn</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold">Tên môn học</th>
                  <th scope="col" className="px-4 py-2.5 font-semibold text-right">Đang tìm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {stats.searchingBySubject.map((row) => (
                  <tr key={row.subjectId}>
                    <td className="px-4 py-2.5 font-semibold text-[#2563EB]">{row.code}</td>
                    <td className="px-4 py-2.5 text-[#0F172A]">{row.name}</td>
                    <td className="px-4 py-2.5 text-right font-bold text-[#0F172A]">
                      {row.count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

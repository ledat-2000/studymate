import { Eye, Lock, Search, Unlock } from 'lucide-react';
import { FormEvent, useCallback, useEffect, useId, useState } from 'react';
import toast from 'react-hot-toast';
import {
  AdminUserDetailPayload,
  AdminUserListItem,
  getAdminUserDetailApi,
  listAdminUsersApi,
  toggleAdminUserLockApi,
} from '../../api/admin';
import { getApiErrorMessage } from '../../api/client';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { LevelBadge } from '../../components/LevelBadge';
import { Modal } from '../../components/Modal';
import { SkeletonBox } from '../../components/Skeleton';
import { useAuthStore } from '../../stores/useAuthStore';
import { AUDIENCE_LABELS, formatDateTimeVN } from '../../utils/format';

export function AdminUsersTab() {
  const { user: currentAdmin } = useAuthStore();
  const [users, setUsers] = useState<AdminUserListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [queryInput, setQueryInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [lockedFilter, setLockedFilter] = useState<'' | 'true' | 'false'>('');

  const [detailUser, setDetailUser] = useState<AdminUserDetailPayload | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [lockTarget, setLockTarget] = useState<AdminUserListItem | null>(null);
  const [locking, setLocking] = useState(false);

  const searchId = useId();
  const filterId = useId();

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listAdminUsersApi({
        q: appliedQuery,
        isLocked: lockedFilter,
        page,
        limit: 15,
      });
      setUsers(res.users);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải danh sách người dùng.'));
    } finally {
      setLoading(false);
    }
  }, [appliedQuery, lockedFilter, page]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPage(1);
    setAppliedQuery(queryInput.trim());
  };

  const handleOpenDetail = async (id: string) => {
    setLoadingDetail(true);
    try {
      const data = await getAdminUserDetailApi(id);
      setDetailUser(data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải hồ sơ người dùng.'));
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleConfirmToggleLock = async () => {
    if (!lockTarget) return;
    setLocking(true);
    try {
      const res = await toggleAdminUserLockApi(lockTarget.id, !lockTarget.isLocked);
      toast.success(res.message);
      setLockTarget(null);
      await loadUsers();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể cập nhật trạng thái tài khoản.'));
    } finally {
      setLocking(false);
    }
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSearchSubmit}
        className="flex flex-col gap-3 rounded-[12px] border border-[#E2E8F0] bg-white p-4 shadow-sm sm:flex-row sm:items-end"
      >
        <div className="flex-1 space-y-1">
          <label htmlFor={searchId} className="block text-xs font-medium text-[#64748B]">
            Tìm kiếm người dùng
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              id={searchId}
              type="search"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Tên, @username, email hoặc trường học..."
              className="w-full rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm text-[#0F172A]"
            />
          </div>
        </div>

        <div className="space-y-1 sm:w-48">
          <label htmlFor={filterId} className="block text-xs font-medium text-[#64748B]">
            Trạng thái tài khoản
          </label>
          <select
            id={filterId}
            value={lockedFilter}
            onChange={(e) => {
              setPage(1);
              setLockedFilter(e.target.value as '' | 'true' | 'false');
            }}
            className="w-full rounded-[12px] border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
          >
            <option value="">Tất cả</option>
            <option value="false">Đang hoạt động</option>
            <option value="true">Đã khóa</option>
          </select>
        </div>

        <Button type="submit" size="sm">
          Tìm kiếm
        </Button>
      </form>

      {loading ? (
        <SkeletonBox className="h-64" />
      ) : (
        <div className="rounded-[12px] border border-[#E2E8F0] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3 text-sm">
            <span className="font-semibold text-[#0F172A]">Tổng cộng: {total} tài khoản</span>
            <span className="text-xs text-[#64748B]">
              Trang {page}/{totalPages}
            </span>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-label="Danh sách người dùng"
            className="overflow-x-auto"
          >
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs uppercase text-[#64748B]">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Người dùng</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Đối tượng / Trường</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Hoạt động</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Trạng thái</th>
                  <th scope="col" className="px-4 py-3 font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[#64748B]">
                      Không tìm thấy tài khoản nào phù hợp.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar fullName={u.fullName} avatarUrl={u.avatarUrl} size="sm" />
                          <div>
                            <p className="font-semibold text-[#0F172A]">
                              {u.fullName}{' '}
                              {u.role === 'ADMIN' && (
                                <span className="ml-1 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-[#2563EB]">
                                  ADMIN
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-[#64748B]">
                              @{u.username} · {u.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748B]">
                        <p className="font-medium text-[#0F172A]">
                          {AUDIENCE_LABELS[u.audience]}
                        </p>
                        <p>{u.school || '—'}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748B]">
                        <p>{u._count.testAttempts} bài kiểm tra</p>
                        <p>
                          {u._count.roomMemberships} buổi học ·{' '}
                          <span className={u._count.reportsReceived > 0 ? 'text-[#DC2626] font-semibold' : ''}>
                            {u._count.reportsReceived} báo cáo
                          </span>
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            u.isLocked
                              ? 'bg-red-50 text-[#DC2626]'
                              : 'bg-emerald-50 text-[#16A34A]'
                          }`}
                        >
                          {u.isLocked ? 'Đã khóa' : 'Hoạt động'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void handleOpenDetail(u.id)}
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            Hồ sơ
                          </Button>
                          {u.id !== currentAdmin?.id && (
                            <Button
                              size="sm"
                              variant={u.isLocked ? 'secondary' : 'danger'}
                              onClick={() => setLockTarget(u)}
                            >
                              {u.isLocked ? (
                                <>
                                  <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                                  Mở khóa
                                </>
                              ) : (
                                <>
                                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                                  Khóa
                                </>
                              )}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-end gap-2 border-t border-[#E2E8F0] px-4 py-3">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Trang trước
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Trang sau
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Modal xem chi tiết hồ sơ người dùng */}
      <Modal
        open={Boolean(detailUser) || loadingDetail}
        onClose={() => setDetailUser(null)}
        title="Chi tiết tài khoản người dùng"
        maxWidthClass="max-w-2xl"
      >
        {loadingDetail ? (
          <SkeletonBox className="h-40" />
        ) : detailUser ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <Avatar fullName={detailUser.fullName} avatarUrl={detailUser.avatarUrl} size="lg" />
              <div className="min-w-0 space-y-1 text-sm">
                <p className="font-bold text-[#0F172A]">
                  {detailUser.fullName} (@{detailUser.username})
                </p>
                <p className="text-xs text-[#64748B]">{detailUser.email}</p>
                <p className="text-xs text-[#64748B]">
                  {AUDIENCE_LABELS[detailUser.audience]}
                  {detailUser.school ? ` · ${detailUser.school}` : ''} · Tham gia:{' '}
                  {formatDateTimeVN(detailUser.createdAt)}
                </p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold text-[#0F172A]">
                Môn học đã chọn ({detailUser.userSubjects.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {detailUser.userSubjects.length === 0 ? (
                  <span className="text-xs text-[#64748B]">Chưa chọn môn nào.</span>
                ) : (
                  detailUser.userSubjects.map((us) => (
                    <span
                      key={us.subject.id}
                      className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A]"
                    >
                      {us.subject.code} – {us.subject.name}
                    </span>
                  ))
                )}
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold text-[#0F172A]">
                Bài kiểm tra gần đây ({detailUser.testAttempts.length})
              </p>
              {detailUser.testAttempts.length === 0 ? (
                <p className="text-xs text-[#64748B]">Chưa nộp bài kiểm tra nào.</p>
              ) : (
                <div className="max-h-56 overflow-y-auto divide-y divide-[#E2E8F0] rounded-[12px] border border-[#E2E8F0]">
                  {detailUser.testAttempts.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-[#0F172A]">
                        {att.subject.name} ({att.subject.code})
                      </span>
                      <div className="flex items-center gap-2">
                        <strong className="text-[#2563EB]">{att.score}/100</strong>
                        <LevelBadge level={att.level} />
                        <span className="text-[#64748B]">
                          {formatDateTimeVN(att.submittedAt)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Modal xác nhận khóa/mở khóa tài khoản */}
      <Modal
        open={Boolean(lockTarget)}
        onClose={() => setLockTarget(null)}
        title={lockTarget?.isLocked ? 'Xác nhận mở khóa tài khoản' : 'Xác nhận khóa tài khoản'}
      >
        <div className="space-y-4">
          <p className="text-sm text-[#0F172A]">
            {lockTarget?.isLocked ? (
              <>
                Mở khóa lại cho tài khoản <strong>{lockTarget.fullName}</strong> (@
                {lockTarget.username}) để người dùng có thể đăng nhập bình thường?
              </>
            ) : (
              <>
                Bạn có chắc chắn muốn khóa tài khoản <strong>{lockTarget?.fullName}</strong> (@
                {lockTarget?.username})? Người dùng sẽ bị đẩy khỏi hàng đợi tìm bạn học, ngắt kết nối ngay lập tức và không thể đăng nhập lại.
              </>
            )}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" autoFocus onClick={() => setLockTarget(null)}>
              Hủy
            </Button>
            <Button
              variant={lockTarget?.isLocked ? 'secondary' : 'danger'}
              loading={locking}
              onClick={handleConfirmToggleLock}
            >
              {lockTarget?.isLocked ? 'Xác nhận mở khóa' : 'Xác nhận khóa tài khoản'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

import { CheckCircle2, Eye, Lock, MessageSquare } from 'lucide-react';
import { useCallback, useEffect, useId, useState } from 'react';
import toast from 'react-hot-toast';
import {
  AdminReportDetailPayload,
  AdminReportListItem,
  getAdminReportDetailApi,
  listAdminReportsApi,
  resolveAdminReportApi,
} from '../../api/admin';
import { getApiErrorMessage } from '../../api/client';
import { REPORT_REASON_LABELS } from '../../api/rooms';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import { SkeletonBox } from '../../components/Skeleton';
import { formatDateTimeVN } from '../../utils/format';

export function AdminReportsTab() {
  const [reports, setReports] = useState<AdminReportListItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<'' | 'OPEN' | 'RESOLVED'>('OPEN');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [detailReport, setDetailReport] = useState<AdminReportDetailPayload | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [resolving, setResolving] = useState(false);

  const filterId = useId();

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listAdminReportsApi({
        status: statusFilter,
        page,
        limit: 15,
      });
      setReports(res.reports);
      setTotalPages(res.totalPages);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải danh sách báo cáo vi phạm.'));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleOpenDetail = async (id: string) => {
    setLoadingDetail(true);
    try {
      const detail = await getAdminReportDetailApi(id);
      setDetailReport(detail);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải chi tiết báo cáo.'));
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleResolve = async (lockUser: boolean) => {
    if (!detailReport) return;
    setResolving(true);
    try {
      const res = await resolveAdminReportApi(detailReport.id, lockUser);
      toast.success(res.message);
      setDetailReport(null);
      await loadReports();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể xử lý báo cáo này.'));
    } finally {
      setResolving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#E2E8F0] bg-white p-4 shadow-sm">
        <h2 className="text-base font-bold text-[#0F172A]">Danh sách báo cáo vi phạm</h2>
        <div className="flex items-center gap-2">
          <label htmlFor={filterId} className="text-xs font-medium text-[#64748B]">
            Trạng thái:
          </label>
          <select
            id={filterId}
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value as '' | 'OPEN' | 'RESOLVED');
            }}
            className="rounded-[12px] border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-[#0F172A]"
          >
            <option value="OPEN">Chờ xử lý</option>
            <option value="RESOLVED">Đã xử lý</option>
            <option value="">Tất cả</option>
          </select>
        </div>
      </div>

      {loading ? (
        <SkeletonBox className="h-64" />
      ) : (
        <div className="rounded-[12px] border border-[#E2E8F0] bg-white shadow-sm">
          <div
            tabIndex={0}
            role="region"
            aria-label="Bảng báo cáo vi phạm"
            className="overflow-x-auto"
          >
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs uppercase text-[#64748B]">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Người bị báo cáo</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Người báo cáo</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Lý do & Phòng</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Trạng thái</th>
                  <th scope="col" className="px-4 py-3 font-semibold text-right">Xử lý</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {reports.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[#64748B]">
                      Không có báo cáo nào trong mục này.
                    </td>
                  </tr>
                ) : (
                  reports.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#0F172A]">
                          {r.reportedUser.fullName}
                          {r.reportedUser.isLocked && (
                            <span className="ml-1.5 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-[#DC2626]">
                              ĐÃ KHÓA
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[#64748B]">@{r.reportedUser.username}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748B]">
                        <p className="font-medium text-[#0F172A]">{r.reporter.fullName}</p>
                        <p>{formatDateTimeVN(r.createdAt)}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-semibold text-[#DC2626]">
                          {REPORT_REASON_LABELS[r.reason]}
                        </p>
                        <p className="text-[#64748B]">
                          {r.room ? `Phòng ${r.room.subject.name} #${r.room.code}` : 'Ngoài phòng học'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            r.status === 'OPEN'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-emerald-50 text-[#16A34A]'
                          }`}
                        >
                          {r.status === 'OPEN' ? 'Chờ xử lý' : 'Đã xử lý'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleOpenDetail(r.id)}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Xem & Xử lý
                        </Button>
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

      {/* Modal xem lịch sử chat của phòng liên quan và xử lý báo cáo */}
      <Modal
        open={Boolean(detailReport) || loadingDetail}
        onClose={() => setDetailReport(null)}
        title="Chi tiết báo cáo & Lịch sử chat phòng học"
        maxWidthClass="max-w-2xl"
      >
        {loadingDetail ? (
          <SkeletonBox className="h-48" />
        ) : detailReport ? (
          <div className="space-y-4">
            <div className="rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2 text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <p>
                  Bị báo cáo:{' '}
                  <strong className="text-[#0F172A]">
                    {detailReport.reportedUser.fullName} (@{detailReport.reportedUser.username})
                  </strong>
                </p>
                <span className="text-xs text-[#64748B]">
                  {formatDateTimeVN(detailReport.createdAt)}
                </span>
              </div>
              <p>
                Người báo cáo:{' '}
                <strong className="text-[#0F172A]">{detailReport.reporter.fullName}</strong>
              </p>
              <p>
                Lý do:{' '}
                <strong className="text-[#DC2626]">
                  {REPORT_REASON_LABELS[detailReport.reason]}
                </strong>
              </p>
              {detailReport.detail && (
                <p className="rounded-lg bg-white p-2.5 text-xs text-[#0F172A] border border-[#E2E8F0]">
                  Mô tả: {detailReport.detail}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-sm font-semibold text-[#0F172A]">
                <MessageSquare className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                {detailReport.room
                  ? `Nội dung chat tại Phòng ${detailReport.room.subject.name} #${detailReport.room.code}`
                  : 'Không có phòng học đính kèm'}
              </p>

              {detailReport.room && (
                <div className="max-h-64 overflow-y-auto rounded-[12px] border border-[#E2E8F0] bg-white p-3 space-y-2">
                  {detailReport.room.messages.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#64748B]">
                      Phòng học chưa có tin nhắn nào.
                    </p>
                  ) : (
                    detailReport.room.messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`rounded-lg px-3 py-2 text-xs ${
                          msg.type === 'SYSTEM'
                            ? 'bg-slate-100 text-[#64748B]'
                            : msg.user?.id === detailReport.reportedUser.id
                              ? 'border border-red-200 bg-red-50/60 text-[#0F172A]'
                              : 'bg-[#F8FAFC] text-[#0F172A]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-0.5">
                          <span className="font-semibold">
                            {msg.type === 'SYSTEM'
                              ? 'Hệ thống'
                              : `${msg.user?.fullName ?? 'Thành viên'} (@${msg.user?.username ?? '?'})`}
                          </span>
                          <span className="text-[11px] text-[#64748B]">
                            {formatDateTimeVN(msg.createdAt)}
                          </span>
                        </div>
                        <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {detailReport.status === 'OPEN' ? (
              <div className="flex flex-wrap justify-end gap-2 border-t border-[#E2E8F0] pt-4">
                <Button variant="outline" onClick={() => setDetailReport(null)}>
                  Đóng
                </Button>
                <Button
                  variant="secondary"
                  loading={resolving}
                  onClick={() => void handleResolve(false)}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Đánh dấu đã xử lý
                </Button>
                {!detailReport.reportedUser.isLocked && (
                  <Button
                    variant="danger"
                    loading={resolving}
                    onClick={() => void handleResolve(true)}
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    Khóa tài khoản vi phạm
                  </Button>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-4 text-xs text-[#16A34A]">
                <span>
                  Đã xử lý{detailReport.resolvedBy ? ` bởi ${detailReport.resolvedBy.fullName}` : ''}.
                </span>
                <Button variant="outline" size="sm" onClick={() => setDetailReport(null)}>
                  Đóng
                </Button>
              </div>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

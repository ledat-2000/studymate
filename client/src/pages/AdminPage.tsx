import { BarChart3, BookOpen, Database, Flag, Users } from 'lucide-react';
import { KeyboardEvent, useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { AdminSubjectItem, listAdminSubjectsApi } from '../api/admin';
import { getApiErrorMessage } from '../api/client';
import { Navbar } from '../components/Navbar';
import { SkeletonBox } from '../components/Skeleton';
import { AdminOverviewTab } from '../features/admin/AdminOverviewTab';
import { AdminQuestionsTab } from '../features/admin/AdminQuestionsTab';
import { AdminReportsTab } from '../features/admin/AdminReportsTab';
import { AdminSubjectsTab } from '../features/admin/AdminSubjectsTab';
import { AdminUsersTab } from '../features/admin/AdminUsersTab';

type AdminTabKey = 'overview' | 'subjects' | 'questions' | 'users' | 'reports';

export function AdminPage() {
  const [activeTab, setActiveTab] = useState<AdminTabKey>('overview');
  const [subjects, setSubjects] = useState<AdminSubjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    document.title = 'Quản trị hệ thống | StudyMate';
  }, []);

  const loadSubjects = useCallback(async () => {
    try {
      const data = await listAdminSubjectsApi();
      setSubjects(data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Không thể tải danh sách môn học quản trị.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSubjects();
  }, [loadSubjects]);

  const tabs: Array<{ key: AdminTabKey; label: string; icon: typeof BarChart3 }> = [
    { key: 'overview', label: 'Tổng quan', icon: BarChart3 },
    { key: 'subjects', label: `Môn học (${subjects.length})`, icon: BookOpen },
    { key: 'questions', label: 'Ngân hàng câu hỏi', icon: Database },
    { key: 'users', label: 'Người dùng', icon: Users },
    { key: 'reports', label: 'Báo cáo vi phạm', icon: Flag },
  ];

  const handleTabKeyDown = (idx: number, e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const nextIdx =
      e.key === 'ArrowRight'
        ? (idx + 1) % tabs.length
        : (idx - 1 + tabs.length) % tabs.length;
    setActiveTab(tabs[nextIdx].key);
    tabRefs.current[nextIdx]?.focus();
    tabRefs.current[nextIdx]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
        <div className="space-y-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A]">Khu vực quản trị StudyMate</h1>
            <p className="mt-1 text-sm text-[#64748B]">
              Theo dõi hoạt động thực tế, quản lý môn học, ngân hàng câu hỏi, người dùng và báo cáo vi phạm.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Các mục quản trị hệ thống"
            className="flex overflow-x-auto border-b border-[#E2E8F0] bg-white rounded-t-[12px] px-2"
          >
            {tabs.map((tab, idx) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveTab(tab.key)}
                  onKeyDown={(e) => handleTabKeyDown(idx, e)}
                  className={`sm-tab-btn inline-flex shrink-0 items-center gap-1.5 px-3 py-3 text-sm font-medium transition-colors sm:gap-2 sm:px-4 ${
                    selected
                      ? 'text-[#2563EB]'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {loading && (activeTab === 'subjects' || activeTab === 'questions') ? (
          <SkeletonBox className="h-72" />
        ) : activeTab === 'overview' ? (
          <AdminOverviewTab />
        ) : activeTab === 'subjects' ? (
          <AdminSubjectsTab subjects={subjects} onRefresh={loadSubjects} />
        ) : activeTab === 'questions' ? (
          <AdminQuestionsTab subjects={subjects} onSubjectsRefresh={loadSubjects} />
        ) : activeTab === 'users' ? (
          <AdminUsersTab />
        ) : (
          <AdminReportsTab />
        )}
      </main>
    </div>
  );
}

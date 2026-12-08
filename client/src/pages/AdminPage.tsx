import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Database } from 'lucide-react';
import toast from 'react-hot-toast';
import { AdminSubjectItem, listAdminSubjectsApi } from '../api/admin';
import { getApiErrorMessage } from '../api/client';
import { Navbar } from '../components/Navbar';
import { SkeletonBox } from '../components/Skeleton';
import { AdminQuestionsTab } from '../features/admin/AdminQuestionsTab';
import { AdminSubjectsTab } from '../features/admin/AdminSubjectsTab';

export function AdminPage() {
  const [activeTab, setActiveTab] = useState<'questions' | 'subjects'>('questions');
  const [subjects, setSubjects] = useState<AdminSubjectItem[]>([]);
  const [loading, setLoading] = useState(true);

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

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#0F172A]">Khu vực quản trị StudyMate</h1>
            <p className="mt-1 text-sm text-[#64748B]">
              Quản lý môn học, cấu hình đề kiểm tra và ngân hàng câu hỏi.
            </p>
          </div>

          <div className="inline-flex rounded-[12px] border border-[#E2E8F0] bg-white p-1">
            <button
              type="button"
              onClick={() => setActiveTab('questions')}
              className={`inline-flex items-center gap-2 rounded-[10px] px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === 'questions'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Database className="h-4 w-4" aria-hidden="true" />
              Ngân hàng câu hỏi
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('subjects')}
              className={`inline-flex items-center gap-2 rounded-[10px] px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === 'subjects'
                  ? 'bg-[#2563EB] text-white'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              Môn học ({subjects.length})
            </button>
          </div>
        </div>

        {loading ? (
          <SkeletonBox className="h-72" />
        ) : activeTab === 'questions' ? (
          <AdminQuestionsTab subjects={subjects} onSubjectsRefresh={loadSubjects} />
        ) : (
          <AdminSubjectsTab subjects={subjects} onRefresh={loadSubjects} />
        )}
      </main>
    </div>
  );
}

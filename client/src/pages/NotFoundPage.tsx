import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { useAuthStore } from '../stores/useAuthStore';

export function NotFoundPage() {
  const { user } = useAuthStore();

  useEffect(() => {
    document.title = 'Không tìm thấy trang | StudyMate';
  }, []);

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      {user && <Navbar />}
      <main className="mx-auto flex max-w-md flex-col items-center justify-center px-4 py-20 text-center">
        <p className="text-5xl font-bold text-[#2563EB]">404</p>
        <h1 className="mt-3 text-xl font-bold text-[#0F172A]">Không tìm thấy trang</h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Đường dẫn bạn truy cập không tồn tại hoặc đã bị thay đổi.
        </p>
        <Link
          to={user ? '/' : '/login'}
          className="mt-6 rounded-[12px] bg-[#2563EB] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#1D4ED8]"
        >
          {user ? 'Về trang chủ' : 'Về trang đăng nhập'}
        </Link>
      </main>
    </div>
  );
}

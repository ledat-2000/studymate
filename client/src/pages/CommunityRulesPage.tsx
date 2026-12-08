import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { Logo } from '../components/Logo';
import { Navbar } from '../components/Navbar';
import { useAuthStore } from '../stores/useAuthStore';

export function CommunityRulesPage() {
  const { user } = useAuthStore();

  useEffect(() => {
    document.title = 'Quy tắc cộng đồng | StudyMate';
  }, []);

  const rules = [
    {
      title: '1. Tôn trọng và lịch sự',
      desc: 'Luôn giữ thái độ tôn trọng, hòa nhã với bạn học cùng phòng. Không sử dụng ngôn từ xúc phạm, thô tục hoặc công kích cá nhân.',
    },
    {
      title: '2. Bảo mật thông tin cá nhân',
      desc: 'Không chia sẻ công khai số điện thoại, địa chỉ nhà, mật khẩu hoặc thông tin liên hệ riêng tư trong phòng học, đặc biệt nhằm bảo vệ học sinh THPT.',
    },
    {
      title: '3. Không quấy rối, không spam',
      desc: 'Nghiêm cấm mọi hành vi quấy rối, gửi tin nhắn lặp lại gây phiền nhiễu hoặc vẽ bậy làm gián đoạn quá trình học tập của người khác.',
    },
    {
      title: '4. Tập trung vào nội dung học tập',
      desc: 'Phòng học trực tuyến được tạo ra để giải bài tập và trao đổi kiến thức môn học. Không bàn luận nội dung phản cảm hoặc ngoài mục đích học tập.',
    },
    {
      title: '5. Xử lý vi phạm',
      desc: 'Người dùng có quyền báo cáo và chặn người vi phạm. Tài khoản vi phạm quy tắc cộng đồng sẽ bị quản trị viên xem xét khóa vĩnh viễn.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      {user ? (
        <Navbar />
      ) : (
        <header className="border-b border-[#E2E8F0] bg-white">
          <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
            <Logo to="/login" />
            <Link to="/register" className="text-sm font-medium text-[#2563EB] hover:underline">
              Quay lại đăng ký
            </Link>
          </div>
        </header>
      )}

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <div className="rounded-[12px] border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-[12px] bg-blue-50 text-[#2563EB]">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[#0F172A]">Quy tắc cộng đồng StudyMate</h1>
              <p className="text-sm text-[#64748B]">
                Xây dựng môi trường học tập an toàn, văn minh và cùng tiến bộ.
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            {rules.map((rule) => (
              <div
                key={rule.title}
                className="rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-4"
              >
                <h2 className="font-semibold text-[#0F172A]">{rule.title}</h2>
                <p className="mt-1 text-sm leading-relaxed text-[#64748B]">{rule.desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 flex justify-end">
            <Link
              to={user ? '/' : '/register'}
              className="rounded-[12px] bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1D4ED8]"
            >
              {user ? 'Về trang chủ' : 'Quay lại đăng ký'}
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

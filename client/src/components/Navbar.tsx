import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  ChevronDown,
  Home,
  KeyRound,
  LogOut,
  Menu,
  Shield,
  User,
  Users,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '../stores/useAuthStore';
import { Avatar } from './Avatar';
import { Logo } from './Logo';

export function Navbar() {
  const { user, logout } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) return null;

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  const navItems = [
    { to: '/', label: 'Trang chủ', icon: Home },
    { to: '/subjects', label: 'Môn học', icon: BookOpen },
    { to: '/find-mate', label: 'Tìm bạn học', icon: Users },
    ...(user.role === 'ADMIN' ? [{ to: '/admin', label: 'Quản trị', icon: Shield }] : []),
  ];

  const handleLogout = async () => {
    setMenuOpen(false);
    setMobileOpen(false);
    await logout();
    toast.success('Đã đăng xuất.');
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3 lg:gap-6">
          <Logo to="/" />
          <nav aria-label="Điều hướng chính" className="hidden md:flex items-center gap-0.5 lg:gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-[10px] px-2.5 py-2 text-sm font-medium transition-colors duration-150 lg:gap-2 lg:px-3 ${
                    active
                      ? 'bg-blue-50 text-[#2563EB]'
                      : 'text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Menu tài khoản trên desktop */}
          <div className="relative hidden md:block">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="true"
              className="inline-flex items-center gap-2 rounded-[12px] border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-sm font-medium text-[#0F172A] hover:bg-slate-50 transition-colors"
            >
              <Avatar fullName={user.fullName} avatarUrl={user.avatarUrl} size="sm" />
              <span className="max-w-[92px] truncate lg:max-w-[140px]">{user.fullName}</span>
              <ChevronDown className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
            </button>

            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setMenuOpen(false)}
                  aria-hidden="true"
                />
                <div className="absolute right-0 z-20 mt-2 w-56 rounded-[12px] border border-[#E2E8F0] bg-white p-1.5 shadow-lg">
                  <div className="border-b border-[#E2E8F0] px-3 py-2 mb-1">
                    <p className="text-sm font-semibold text-[#0F172A] truncate">{user.fullName}</p>
                    <p className="text-xs text-[#64748B] truncate">@{user.username}</p>
                  </div>
                  <Link
                    to="/profile"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[#0F172A] hover:bg-slate-100"
                  >
                    <User className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                    Hồ sơ cá nhân
                  </Link>
                  <Link
                    to="/change-password"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[#0F172A] hover:bg-slate-100"
                  >
                    <KeyRound className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
                    Đổi mật khẩu
                  </Link>
                  {user.role === 'ADMIN' && (
                    <Link
                      to="/admin"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-[#0F172A] hover:bg-slate-100"
                    >
                      <Shield className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                      Trang quản trị
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-[#DC2626] hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Đăng xuất
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Nút menu trên điện thoại */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Đóng menu' : 'Mở menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[#E2E8F0] text-[#0F172A] md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Điều hướng di động"
          className="border-t border-[#E2E8F0] bg-white px-4 py-3 md:hidden space-y-1"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-sm font-medium ${
                  active ? 'bg-blue-50 text-[#2563EB]' : 'text-[#0F172A] hover:bg-slate-100'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
          <Link
            to="/profile"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-sm font-medium text-[#0F172A] hover:bg-slate-100"
          >
            <User className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
            Hồ sơ cá nhân
          </Link>
          <Link
            to="/change-password"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-sm font-medium text-[#0F172A] hover:bg-slate-100"
          >
            <KeyRound className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
            Đổi mật khẩu
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-sm font-medium text-[#DC2626] hover:bg-red-50"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Đăng xuất
          </button>
        </nav>
      )}
    </header>
  );
}

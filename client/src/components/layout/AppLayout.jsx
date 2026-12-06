import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  Database,
  PlusCircle,
  ClipboardCheck,
  BarChart3,
  ShieldAlert,
  Users,
  Layers,
  UserCog,
  LogOut,
  Menu,
  X,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Badge from '../common/Badge';

const NAV_BY_ROLE = {
  student: [
    { to: '/student', label: 'My Assessments', icon: LayoutDashboard, end: true },
    { to: '/profile', label: 'Profile & Security', icon: UserCog },
  ],
  teacher: [
    { to: '/teacher', label: 'Examiner Overview', icon: LayoutDashboard, end: true },
    { to: '/teacher/questions', label: 'Question Bank', icon: Database },
    { to: '/teacher/exams/new', label: 'Exam Builder', icon: PlusCircle },
    { to: '/teacher/grading', label: 'Grading Queue', icon: ClipboardCheck },
    { to: '/teacher/audit-logs', label: 'Integrity Logs', icon: ShieldAlert },
    { to: '/profile', label: 'Profile & Security', icon: UserCog },
  ],
  admin: [
    { to: '/admin', label: 'Command Center', icon: LayoutDashboard, end: true },
    { to: '/admin/users', label: 'User Management', icon: Users },
    { to: '/admin/classes', label: 'Classes & Batches', icon: Layers },
    { to: '/teacher/questions', label: 'Question Bank', icon: Database },
    { to: '/teacher/exams/new', label: 'Exam Builder', icon: FileText },
    { to: '/teacher/grading', label: 'Grading Queue', icon: ClipboardCheck },
    { to: '/admin/audit-logs', label: 'Audit Timeline', icon: ShieldAlert },
    { to: '/profile', label: 'Profile & Security', icon: UserCog },
  ],
};

const ROLE_BADGE_TONE = {
  admin: 'purple',
  teacher: 'indigo',
  student: 'emerald',
};

export default function AppLayout({ children, title, subtitle, actions }) {
  const { user, logout, getHomeRoute } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = NAV_BY_ROLE[user?.role] || [];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
        <Link to={getHomeRoute()} className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              ExamPulse
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-indigo-600 -mt-1">
              Assessment Engine
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="p-4 border-b border-slate-100 bg-slate-50/70">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-slate-900 truncate">{user?.name}</p>
          <Badge tone={ROLE_BADGE_TONE[user?.role] || 'slate'} className="capitalize">
            {user?.role}
          </Badge>
        </div>
        <p className="text-xs text-slate-500 truncate mt-0.5">{user?.email}</p>
        {user?.classId?.name && (
          <p className="text-xs font-medium text-indigo-700 mt-1.5 bg-indigo-50 border border-indigo-100 rounded-md px-2 py-1 truncate">
            {user.classId.name} ({user.classId.code})
          </p>
        )}
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700 font-semibold border border-indigo-100'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200">
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sticky top-0 z-20 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              {title && (
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                  {title}
                </h1>
              )}
              {subtitle && (
                <p className="text-xs sm:text-sm text-slate-500 truncate">{subtitle}</p>
              )}
            </div>
          </div>
          {actions && <div className="flex items-center gap-2.5 shrink-0">{actions}</div>}
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

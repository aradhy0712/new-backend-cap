import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  Mail,
  Lock,
  Shield,
  BookOpen,
  UserCheck,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/common/ToastProvider';

const DEMO_ACCOUNTS = [
  {
    role: 'Admin',
    email: 'admin@exampulse.edu',
    password: 'Admin@123',
    icon: Shield,
    accent: 'border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-800',
    desc: 'Users, Classes & Audit Timeline',
  },
  {
    role: 'Teacher',
    email: 'teacher@exampulse.edu',
    password: 'Teacher@123',
    icon: BookOpen,
    accent: 'border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800',
    desc: 'Question Bank, Builder & Grading',
  },
  {
    role: 'Student',
    email: 'student@exampulse.edu',
    password: 'Student@123',
    icon: UserCheck,
    accent: 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800',
    desc: 'Live Exam Engine & Results',
  },
];

export default function LoginPage() {
  const { login, getHomeRoute } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const performLogin = async (loginEmail, loginPassword) => {
    setError('');
    setSubmitting(true);
    try {
      const loggedUser = await login(loginEmail, loginPassword);
      showToast({
        type: 'success',
        title: `Welcome back, ${loggedUser.name}`,
        message: `Signed in as ${loggedUser.role}.`,
      });
      navigate(getHomeRoute(loggedUser.role), { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed. Check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }
    performLogin(email.trim(), password);
  };

  const handleDemoLogin = (acc) => {
    setEmail(acc.email);
    setPassword(acc.password);
    performLogin(acc.email, acc.password);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link to="/" className="inline-flex items-center gap-2.5 justify-center">
          <div className="h-10 w-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm">
            <GraduationCap className="h-6 w-6" />
          </div>
          <span className="text-2xl font-extrabold tracking-tight text-slate-900">
            ExamPulse
          </span>
        </Link>
        <h1 className="mt-5 text-2xl font-extrabold text-slate-900">
          Sign in to your portal
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Authenticate with your institutional credentials or use a 1-click demo role below.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md space-y-6">
        <div className="bg-white py-8 px-6 shadow-sm border border-slate-200 rounded-2xl sm:px-8">
          {error && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@exampulse.edu"
                  required
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-semibold text-slate-700">Password</label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-60"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* 1-Click Demo Login Buttons */}
          <div className="mt-7 pt-6 border-t border-slate-200">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 text-center">
              1-Click Viva Demo Access
            </p>
            <div className="space-y-2.5">
              {DEMO_ACCOUNTS.map((acc) => {
                const Icon = acc.icon;
                return (
                  <button
                    key={acc.role}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDemoLogin(acc)}
                    className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl border text-left transition-colors disabled:opacity-50 ${acc.accent}`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="h-4 w-4 shrink-0" />
                      <div>
                        <p className="text-sm font-bold leading-none">
                          Login as {acc.role}
                        </p>
                        <p className="text-[11px] opacity-80 mt-1">{acc.desc}</p>
                      </div>
                    </div>
                    <span className="text-xs font-mono opacity-75">{acc.email}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <p className="text-center text-sm text-slate-600">
          New student?{' '}
          <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">
            Create your student account
          </Link>
        </p>
      </div>
    </div>
  );
}

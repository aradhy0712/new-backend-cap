import { Link } from 'react-router-dom';
import {
  GraduationCap,
  ShieldCheck,
  Clock,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  ArrowRight,
  Lock,
  Sparkles,
  FileCheck2,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function LandingPage() {
  const { isAuthenticated, getHomeRoute } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Navbar */}
      <header className="bg-white/90 backdrop-blur border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <span className="text-xl font-extrabold tracking-tight text-slate-900">
              ExamPulse
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-slate-900 transition-colors">
              Platform Modules
            </a>
            <a href="#roles" className="hover:text-slate-900 transition-colors">
              Role Workflows
            </a>
            <a href="#integrity" className="hover:text-slate-900 transition-colors">
              Integrity Engine
            </a>
          </nav>

          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link
                to={getHomeRoute()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shadow-sm transition-colors"
              >
                Go to Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shadow-sm transition-colors"
                >
                  Student Sign Up
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-semibold">
              <Sparkles className="h-3.5 w-3.5" />
              Mettl &amp; GATE-Grade Online Examination Suite
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.12]">
              High-stakes assessments with zero guesswork.
            </h1>
            <p className="text-lg text-slate-600 leading-relaxed max-w-xl">
              ExamPulse unites a filterable question bank, smart exam builder, distraction-free
              3-zone timed test runner, hybrid subjective evaluation queue, and real-time
              anti-cheating audit timelines—persisted end-to-end in MongoDB.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shadow-md shadow-indigo-600/20 transition-all"
              >
                Launch 1-Click Role Demo
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-all"
              >
                Register as Student
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-100 max-w-lg">
              <div>
                <p className="text-2xl font-extrabold font-mono text-slate-900">3 Zones</p>
                <p className="text-xs text-slate-500 mt-0.5">Live Palette &amp; Timer</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold font-mono text-slate-900">100%</p>
                <p className="text-xs text-slate-500 mt-0.5">Server-Synced Clock</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold font-mono text-slate-900">RBAC</p>
                <p className="text-xs text-slate-500 mt-0.5">Admin · Teacher · Student</p>
              </div>
            </div>
          </div>

          {/* Live Exam Runner Preview Card */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-slate-200 bg-slate-900 p-2 shadow-2xl shadow-slate-900/15">
              <div className="rounded-xl bg-white overflow-hidden border border-slate-200">
                {/* Preview Top Bar */}
                <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    <span className="font-semibold">
                      Mid-Semester Full-Stack &amp; DBMS Assessment
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-bold px-2.5 py-1 rounded bg-slate-800 text-amber-300">
                      24:18
                    </span>
                    <span className="px-2.5 py-1 rounded bg-indigo-600 font-semibold">
                      Submit Exam
                    </span>
                  </div>
                </div>

                {/* Preview Body */}
                <div className="p-5 grid grid-cols-12 gap-4 bg-slate-50">
                  <div className="col-span-8 bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-indigo-600">
                        Question 3 of 10 · DBMS
                      </span>
                      <span className="font-mono text-slate-500">+2.0 / -0.5 Marks</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 leading-snug">
                      Why do relational databases prefer B+ Trees over standard B-Trees for
                      disk-based indexes?
                    </p>
                    <div className="space-y-2 text-xs">
                      <div className="p-2.5 rounded-lg border-2 border-indigo-600 bg-indigo-50 font-medium text-indigo-900">
                        ● B+ Trees store row pointers in sequentially linked leaf nodes
                      </div>
                      <div className="p-2.5 rounded-lg border border-slate-200 text-slate-600">
                        ○ B+ Trees guarantee O(1) lookup without traversal
                      </div>
                      <div className="p-2.5 rounded-lg border border-slate-200 text-slate-600">
                        ○ B+ Trees cannot experience node splits
                      </div>
                    </div>
                  </div>

                  {/* Preview Palette */}
                  <div className="col-span-4 bg-white rounded-xl border border-slate-200 p-3.5 space-y-3">
                    <p className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                      Question Palette
                    </p>
                    <div className="grid grid-cols-4 gap-1.5 text-[11px] font-mono font-bold">
                      <span className="h-7 rounded flex items-center justify-center bg-red-600 text-white">
                        1
                      </span>
                      <span className="h-7 rounded flex items-center justify-center bg-red-600 text-white">
                        2
                      </span>
                      <span className="h-7 rounded flex items-center justify-center bg-blue-600 text-white ring-2 ring-indigo-300">
                        3
                      </span>
                      <span className="h-7 rounded flex items-center justify-center bg-purple-600 text-white">
                        4
                      </span>
                      <span className="h-7 rounded flex items-center justify-center bg-red-600 text-white">
                        5
                      </span>
                      <span className="h-7 rounded flex items-center justify-center bg-slate-200 text-slate-700">
                        6
                      </span>
                      <span className="h-7 rounded flex items-center justify-center bg-slate-200 text-slate-700">
                        7
                      </span>
                      <span className="h-7 rounded flex items-center justify-center bg-slate-200 text-slate-700">
                        8
                      </span>
                    </div>
                    <div className="space-y-1 text-[10px] text-slate-600 pt-1 border-t border-slate-100">
                      <div className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded bg-red-600" /> Answered
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded bg-purple-600" /> Marked Review
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded bg-blue-600" /> Answered &amp; Review
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded bg-slate-300" /> Not Visited
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Modules */}
      <section id="features" className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="max-w-2xl mb-10">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Built for academic rigor from creation to evaluation
          </h2>
          <p className="mt-2 text-slate-600">
            Every workflow runs against authenticated Express REST endpoints and MongoDB
            persistence—never static arrays or browser-only storage.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            {
              icon: Clock,
              title: 'Server-Authoritative Timer',
              desc: 'Countdown syncs against MongoDB startedAt and expiresAt timestamps. Page refreshes never reset the clock, and expired attempts auto-submit.',
            },
            {
              icon: ShieldCheck,
              title: 'Anti-Cheat Integrity Monitor',
              desc: 'Detects tab switches, window blurs, and copy attempts during live exams, updating each candidate Credibility Score and AuditLog timeline.',
            },
            {
              icon: ClipboardList,
              title: 'Smart Dual-Pane Exam Builder',
              desc: 'Filter questions by subject, topic, type, and difficulty, reorder exam items, configure negative marking, and publish to targeted batches.',
            },
            {
              icon: FileCheck2,
              title: 'Hybrid Auto + Manual Evaluation',
              desc: 'MCQs and True/False grade instantaneously with negative marking support, while subjective Short Answers flow into the Teacher Grading Queue.',
            },
            {
              icon: BarChart3,
              title: 'Recharts Analytics & CSV Export',
              desc: 'Inspect score distributions, pass/fail ratios, question-wise accuracy alerts, and download full exam result reports in CSV format.',
            },
            {
              icon: Lock,
              title: 'Strict JWT & Backend RBAC',
              desc: 'Bcrypt password hashing, role middleware, and ownership validation prevent answer-key exposure during active attempts.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs hover:shadow-md transition-shadow"
              >
                <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Role Workflows */}
      <section id="roles" className="py-16 bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-8">
            Three dedicated role portals
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                role: 'Student Portal',
                badge: 'Candidate',
                color: 'border-emerald-200 bg-emerald-50/40',
                points: [
                  'View upcoming, active, and completed class exams',
                  'Pre-exam rules lobby & system check',
                  '3-zone exam runner with auto-save & palette',
                  'Detailed scorecard & question solution review',
                ],
              },
              {
                role: 'Teacher / Examiner',
                badge: 'Author & Grader',
                color: 'border-indigo-200 bg-indigo-50/40',
                points: [
                  'Manage MCQ, True/False & Short Answer bank',
                  'Build timed exams with negative marking & shuffle',
                  'Grade subjective answers side-by-side with model keys',
                  'Analyze question difficulty & export CSV summaries',
                ],
              },
              {
                role: 'System Admin',
                badge: 'Governance',
                color: 'border-purple-200 bg-purple-50/40',
                points: [
                  'Create, promote, or deactivate platform users',
                  'Manage academic classes & cohort batches',
                  'Monitor live/completed exam attempts globally',
                  'Inspect timestamped security AuditLog timelines',
                ],
              },
            ].map((card) => (
              <div
                key={card.role}
                className={`rounded-2xl border p-6 ${card.color} flex flex-col justify-between`}
              >
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    {card.badge}
                  </span>
                  <h3 className="text-xl font-bold text-slate-900 mt-1">{card.role}</h3>
                  <ul className="mt-4 space-y-2.5">
                    {card.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2 text-sm text-slate-700">
                        <CheckCircle2 className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Integrity CTA Footer */}
      <section id="integrity" className="py-14 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="rounded-2xl bg-slate-900 text-white p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-indigo-300 text-xs font-semibold uppercase tracking-wider">
              <Users className="h-4 w-4" />
              Ready for Live Evaluation &amp; Viva Demo
            </div>
            <h2 className="text-2xl font-extrabold mt-2">
              Test every role instantly with pre-seeded academic data.
            </h2>
            <p className="text-slate-300 text-sm mt-1.5 max-w-2xl">
              Use the 1-click demo accounts on the login page to switch seamlessly between
              Student, Teacher, and Admin workflows.
            </p>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-sm shrink-0 transition-colors"
          >
            Open Demo Login
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <footer className="mt-auto border-t border-slate-200 bg-white py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} ExamPulse Online Examination &amp; Assessment Platform.</p>
          <div className="flex items-center gap-5">
            <Link to="/login" className="hover:text-slate-900">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-slate-900">
              Register
            </Link>
            <Link to="/forgot-password" className="hover:text-slate-900">
              Reset Password
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

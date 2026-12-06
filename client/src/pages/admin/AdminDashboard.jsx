import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Layers,
  FileText,
  ShieldCheck,
  ShieldAlert,
  BarChart3,
  ClipboardCheck,
  ArrowRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import api from '../../services/api';
import AppLayout from '../../components/layout/AppLayout';
import Badge from '../../components/common/Badge';
import { TableSkeleton } from '../../components/common/Skeleton';
import { useToast } from '../../components/common/ToastProvider';

const SEVERITY_TONE = {
  info: 'slate',
  warning: 'amber',
  critical: 'rose',
};

export default function AdminDashboard() {
  const { showToast } = useToast();
  const [overview, setOverview] = useState(null);
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([api.get('/analytics/overview'), api.get('/exams')])
      .then(([ovRes, exRes]) => {
        if (!active) return;
        setOverview(ovRes.data.overview);
        setExams(exRes.data.exams || []);
      })
      .catch((err) => {
        if (active) {
          showToast({ type: 'error', title: 'Error loading admin metrics', message: err.message });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  const roleChartData = (overview?.usersByRole || []).map((r) => ({
    role: r._id.charAt(0).toUpperCase() + r._id.slice(1),
    count: r.count,
  }));

  return (
    <AppLayout
      title="Admin Command Center"
      subtitle="Platform governance, exam monitoring, cohort oversight, and security telemetry"
      actions={
        <div className="flex items-center gap-2">
          <Link
            to="/admin/users"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Users className="h-4 w-4" />
            Manage Users
          </Link>
          <Link
            to="/admin/audit-logs"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm"
          >
            <ShieldAlert className="h-4 w-4" />
            Audit Timeline
          </Link>
        </div>
      }
    >
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Link
          to="/admin/users"
          className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-indigo-300 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Total Users</span>
            <Users className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold font-mono text-slate-900">
            {overview ? overview.totalUsers : '—'}
          </p>
        </Link>

        <Link
          to="/admin/classes"
          className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-indigo-300 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Active Batches</span>
            <Layers className="h-4 w-4 text-purple-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold font-mono text-slate-900">
            {overview ? overview.totalClasses : '—'}
          </p>
        </Link>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Exams &amp; Attempts</span>
            <FileText className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold font-mono text-slate-900">
            {overview ? `${overview.totalExams} / ${overview.totalAttempts}` : '—'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>System Credibility</span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold font-mono text-emerald-700">
            {overview ? `${overview.averageCredibility}%` : '—'}
          </p>
        </div>
      </div>

      {/* Charts + Audit Snapshot */}
      <div className="grid lg:grid-cols-12 gap-6 mb-6">
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">Users by Role</h2>
          <p className="text-xs text-slate-500 mb-4">
            Role distribution across the platform
          </p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={roleChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="role" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip contentStyle={{ borderRadius: '12px', borderColor: '#e2e8f0' }} />
                <Bar dataKey="count" fill="#4f46e5" radius={[8, 8, 0, 0]} maxBarSize={52} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Latest Security &amp; Exam Events</h2>
              <p className="text-xs text-slate-500">Live feed from AuditLog collection</p>
            </div>
            <Link
              to="/admin/audit-logs"
              className="text-xs font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1"
            >
              Full Timeline <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {(overview?.recentLogs || []).slice(0, 6).map((log) => (
              <div
                key={log._id}
                className="py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge tone={SEVERITY_TONE[log.severity] || 'slate'}>{log.action}</Badge>
                    <span className="font-semibold text-slate-900 truncate">
                      {log.userId?.name || 'System'}
                    </span>
                  </div>
                  {log.examId?.title && (
                    <p className="text-xs text-slate-500 truncate mt-0.5">{log.examId.title}</p>
                  )}
                </div>
                <span className="font-mono text-xs text-slate-400 shrink-0">
                  {new Date(log.timestamp).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Global Exam Monitoring Table */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">All Platform Assessments</h2>
          <Link
            to="/teacher/grading"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:underline"
          >
            <ClipboardCheck className="h-4 w-4" />
            Grading Queue ({overview?.pendingGrading || 0})
          </Link>
        </div>

        {loading ? (
          <TableSkeleton rows={5} />
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                    <th className="py-3.5 px-5">Exam Title</th>
                    <th className="py-3.5 px-4">Examiner</th>
                    <th className="py-3.5 px-4">Batch</th>
                    <th className="py-3.5 px-4">Attempts</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-5 text-right">Monitor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {exams.map((ex) => (
                    <tr key={ex._id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5">
                        <p className="font-bold text-slate-900">{ex.title}</p>
                        <p className="text-xs text-slate-500">
                          {ex.questionCount} Qs · {ex.totalMarks} Marks · {ex.durationMinutes} min
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">{ex.createdBy?.name}</td>
                      <td className="py-3.5 px-4">
                        <Badge tone="indigo">{ex.classId?.code}</Badge>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs">
                        {ex.stats?.totalAttempts || 0} total
                        {ex.stats?.pendingGrading > 0 && (
                          <span className="block text-amber-600 font-semibold">
                            {ex.stats.pendingGrading} pending
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge
                          tone={
                            ex.status === 'published'
                              ? 'emerald'
                              : ex.status === 'completed'
                              ? 'indigo'
                              : 'slate'
                          }
                          className="capitalize"
                        >
                          {ex.status}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <Link
                          to={`/teacher/exams/${ex._id}/analytics`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-indigo-600 hover:bg-indigo-50"
                        >
                          <BarChart3 className="h-3.5 w-3.5" />
                          Inspect
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

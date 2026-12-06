import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  Printer,
  AlertTriangle,
  Users,
  Award,
  TrendingUp,
  ShieldCheck,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import api from '../../services/api';
import AppLayout from '../../components/layout/AppLayout';
import Badge from '../../components/common/Badge';
import { useToast } from '../../components/common/ToastProvider';
import { useAuth } from '../../context/AuthContext';

const PIE_COLORS = ['#10b981', '#f43f5e', '#f59e0b'];

export default function ExamAnalyticsPage() {
  const { examId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get(`/analytics/exam/${examId}`)
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (active) {
          showToast({ type: 'error', title: 'Failed to load analytics', message: err.message });
          navigate(user?.role === 'admin' ? '/admin' : '/teacher');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [examId, navigate, showToast, user?.role]);

  const handleExportCsv = async () => {
    setDownloading(true);
    try {
      const response = await api.get(`/analytics/exam/${examId}/export`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `exampulse-results-${examId}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast({ type: 'success', title: 'CSV Exported' });
    } catch (err) {
      showToast({ type: 'error', title: 'Export failed', message: err.message });
    } finally {
      setDownloading(false);
    }
  };

  if (loading || !data) {
    return (
      <AppLayout title="Exam Analytics" subtitle="Crunching scores and item difficulty...">
        <div className="h-96 rounded-2xl border border-slate-200 bg-white animate-pulse" />
      </AppLayout>
    );
  }

  const { exam, summary, scoreDistribution, outcomeBreakdown, questionAnalysis, attempts } = data;
  const nonZeroOutcome = outcomeBreakdown.filter((o) => o.value > 0);

  return (
    <AppLayout
      title="Exam Performance & Analytics"
      subtitle={`${exam.title} · ${exam.classId?.name || ''}`}
      actions={
        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            disabled={downloading}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold shadow-sm"
          >
            <Download className="h-4 w-4" />
            {downloading ? 'Exporting...' : 'Download CSV'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Print
          </button>
          <Link
            to={user?.role === 'admin' ? '/admin' : '/teacher'}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
        </div>
      }
    >
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Total Attempts</span>
            <Users className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold font-mono text-slate-900">
            {summary.totalAttempts}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {summary.evaluatedCount} evaluated · {summary.pendingCount} pending
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Class Average</span>
            <TrendingUp className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold font-mono text-slate-900">
            {summary.averagePercentage}%
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            High: {summary.highestScore} · Low: {summary.lowestScore} / {exam.totalMarks}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Pass Rate</span>
            <Award className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold font-mono text-emerald-700">
            {summary.passRate}%
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            Cutoff: {exam.passingPercentage}% ({summary.passCount} passed)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Avg Credibility</span>
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold font-mono text-slate-900">
            {summary.averageCredibility}%
          </p>
          <p className="text-xs text-slate-500 mt-0.5">Anti-cheat integrity index</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-12 gap-6 mb-6">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">Score Distribution</h2>
          <p className="text-xs text-slate-500 mb-4">
            Number of evaluated candidates per percentage bracket
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scoreDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="range" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip contentStyle={{ borderRadius: '12px', borderColor: '#e2e8f0' }} />
                <Bar dataKey="count" name="Students" fill="#4f46e5" radius={[8, 8, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">Outcome Breakdown</h2>
          <p className="text-xs text-slate-500 mb-4">
            Pass, Fail, and Pending Evaluation split
          </p>
          <div className="h-64 flex items-center justify-center">
            {nonZeroOutcome.length === 0 ? (
              <p className="text-sm text-slate-400">No submissions recorded yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={nonZeroOutcome}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={84}
                    paddingAngle={4}
                  >
                    {nonZeroOutcome.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={
                          entry.name === 'Passed'
                            ? PIE_COLORS[0]
                            : entry.name === 'Failed'
                            ? PIE_COLORS[1]
                            : PIE_COLORS[2]
                        }
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Question-Wise Difficulty Analysis */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs mb-6">
        <div className="p-5 border-b border-slate-200">
          <h2 className="text-base font-bold text-slate-900">
            Question-Wise Difficulty &amp; Accuracy Analysis
          </h2>
          <p className="text-xs text-slate-500">
            Questions with under 45% accuracy are flagged for curriculum review
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <th className="py-3 px-5">#</th>
                <th className="py-3 px-4">Question</th>
                <th className="py-3 px-4">Correct / Total</th>
                <th className="py-3 px-4">Accuracy Rate</th>
                <th className="py-3 px-5">Flag</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {questionAnalysis.map((q) => (
                <tr key={q.questionId} className="hover:bg-slate-50/70">
                  <td className="py-3.5 px-5 font-mono font-bold text-slate-600">Q{q.order}</td>
                  <td className="py-3.5 px-4 max-w-md">
                    <p className="font-medium text-slate-900 line-clamp-2">{q.prompt}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {q.subject} · {q.topic} · {q.difficulty} ({q.maxMarks}m)
                    </p>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs">
                    {q.correctCount} / {q.totalResponses}
                  </td>
                  <td className="py-3.5 px-4 w-48">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            q.accuracyRate >= 65
                              ? 'bg-emerald-500'
                              : q.accuracyRate >= 45
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                          }`}
                          style={{ width: `${q.accuracyRate}%` }}
                        />
                      </div>
                      <span className="font-mono text-xs font-bold text-slate-700 w-12 text-right">
                        {q.accuracyRate}%
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-5">
                    {q.needsAttention ? (
                      <Badge tone="rose">
                        <AlertTriangle className="h-3.5 w-3.5" /> High Miss Rate
                      </Badge>
                    ) : (
                      <Badge tone="emerald">Balanced</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Candidate Attempts Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="p-5 border-b border-slate-200">
          <h2 className="text-base font-bold text-slate-900">Candidate Results &amp; Proctoring</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <th className="py-3 px-5">Candidate</th>
                <th className="py-3 px-4">Score</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Credibility</th>
                <th className="py-3 px-5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {attempts.map((a) => (
                <tr key={a._id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 px-5">
                    <p className="font-bold text-slate-900">{a.student?.name}</p>
                    <p className="text-xs text-slate-500">{a.student?.email}</p>
                  </td>
                  <td className="py-3.5 px-4 font-mono">
                    <span className="font-bold text-slate-900">
                      {a.totalScore} / {a.maxScore}
                    </span>{' '}
                    <span className="text-xs text-slate-500">({a.percentage}%)</span>
                  </td>
                  <td className="py-3.5 px-4">
                    {a.status === 'evaluated' ? (
                      <Badge tone={a.passed ? 'emerald' : 'rose'}>
                        {a.passed ? 'PASS' : 'FAIL'}
                      </Badge>
                    ) : a.status === 'submitted' ? (
                      <Badge tone="amber">Pending Grading</Badge>
                    ) : (
                      <Badge tone="indigo">In Progress</Badge>
                    )}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs">
                    <span
                      className={`font-bold ${
                        a.credibilityScore >= 85 ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {a.credibilityScore}%
                    </span>{' '}
                    <span className="text-slate-400">
                      ({a.tabSwitchCount}T / {a.windowBlurCount}B / {a.copyAttemptCount}C)
                    </span>
                  </td>
                  <td className="py-3.5 px-5 text-right">
                    {a.status === 'submitted' ? (
                      <Link
                        to={`/teacher/grading/${a._id}`}
                        className="text-xs font-semibold text-amber-600 hover:underline"
                      >
                        Grade Attempt →
                      </Link>
                    ) : a.status === 'evaluated' ? (
                      <Link
                        to={`/student/attempt/${a._id}/result`}
                        className="text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        View Script →
                      </Link>
                    ) : (
                      <span className="text-xs text-slate-400">Live</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}

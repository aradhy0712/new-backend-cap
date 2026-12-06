import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  Calendar,
  Play,
  CheckCircle2,
  Award,
  TrendingUp,
  FileText,
  AlertCircle,
  BookOpen,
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
import EmptyState from '../../components/common/EmptyState';
import { CardGridSkeleton } from '../../components/common/Skeleton';
import { useToast } from '../../components/common/ToastProvider';

export default function StudentDashboard() {
  const { showToast } = useToast();
  const [exams, setExams] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    let active = true;
    Promise.all([api.get('/exams'), api.get('/analytics/student')])
      .then(([examsRes, analyticsRes]) => {
        if (!active) return;
        setExams(examsRes.data.exams || []);
        setAnalytics(analyticsRes.data.analytics || null);
      })
      .catch((err) => {
        if (active) {
          showToast({ type: 'error', title: 'Failed to load dashboard', message: err.message });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [showToast]);

  const filteredExams = exams.filter((ex) => {
    if (filter === 'all') return true;
    if (filter === 'active') return ex.phase === 'active' && ex.myAttempt?.status !== 'evaluated';
    if (filter === 'upcoming') return ex.phase === 'upcoming';
    if (filter === 'completed')
      return ex.phase === 'ended' || Boolean(ex.myAttempt && ex.myAttempt.status !== 'in_progress');
    return true;
  });

  const renderExamAction = (exam) => {
    const att = exam.myAttempt;
    if (att?.status === 'in_progress') {
      return (
        <Link
          to={`/student/attempt/${att._id}`}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-semibold transition-colors"
        >
          <Play className="h-4 w-4" />
          Resume Active Attempt
        </Link>
      );
    }

    if (att?.status === 'submitted' || att?.status === 'evaluated') {
      return (
        <Link
          to={`/student/attempt/${att._id}/result`}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors"
        >
          <CheckCircle2 className="h-4 w-4" />
          {att.status === 'evaluated' ? 'View Scorecard & Solutions' : 'View Submission Status'}
        </Link>
      );
    }

    if (exam.phase === 'active') {
      return (
        <Link
          to={`/student/exams/${exam._id}/instructions`}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm transition-colors"
        >
          <Play className="h-4 w-4" />
          Read Rules &amp; Start
        </Link>
      );
    }

    if (exam.phase === 'upcoming') {
      return (
        <button
          type="button"
          disabled
          className="w-full px-4 py-2.5 rounded-xl bg-slate-100 text-slate-500 text-sm font-semibold cursor-not-allowed"
        >
          Opens {new Date(exam.startWindow).toLocaleDateString()}
        </button>
      );
    }

    return (
      <button
        type="button"
        disabled
        className="w-full px-4 py-2.5 rounded-xl bg-slate-100 text-slate-500 text-sm font-semibold cursor-not-allowed"
      >
        Window Closed
      </button>
    );
  };

  return (
    <AppLayout
      title="Student Assessment Portal"
      subtitle="View scheduled tests, enter live exam sessions, and inspect evaluated scorecards"
    >
      {/* Performance KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Assessments Completed</span>
            <FileText className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold font-mono text-slate-900">
            {analytics ? analytics.totalCompleted : '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Average Score</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold font-mono text-slate-900">
            {analytics ? `${analytics.averagePercentage}%` : '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Best Performance</span>
            <Award className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold font-mono text-slate-900">
            {analytics ? `${analytics.bestPercentage}%` : '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Passed Exams</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold font-mono text-slate-900">
            {analytics ? `${analytics.passedCount}/${analytics.evaluatedCount}` : '—'}
          </p>
        </div>
      </div>

      {/* Subject Accuracy Chart when evaluated data exists */}
      {analytics?.subjectPerformance?.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 mb-7">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Subject-Wise Accuracy</h2>
              <p className="text-xs text-slate-500">
                Performance across evaluated assessments by academic subject
              </p>
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.subjectPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="subject" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} unit="%" />
                <Tooltip
                  formatter={(val) => [`${val}%`, 'Accuracy']}
                  contentStyle={{ borderRadius: '12px', borderColor: '#e2e8f0' }}
                />
                <Bar dataKey="accuracy" fill="#4f46e5" radius={[8, 8, 0, 0]} maxBarSize={52} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All Exams' },
            { id: 'active', label: 'Active Now' },
            { id: 'upcoming', label: 'Upcoming' },
            { id: 'completed', label: 'Completed & Results' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                filter === tab.id
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Exam Cards */}
      {loading ? (
        <CardGridSkeleton count={3} />
      ) : filteredExams.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No assessments in this category"
          description="Assessments assigned to your batch will appear here once published by your examiner."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredExams.map((exam) => {
            const att = exam.myAttempt;
            return (
              <div
                key={exam._id}
                className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between shadow-xs hover:shadow-md transition-shadow"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    {att?.status === 'evaluated' ? (
                      <Badge tone={att.passed ? 'emerald' : 'rose'}>
                        {att.passed ? 'Passed' : 'Needs Review'} · {att.percentage}%
                      </Badge>
                    ) : att?.status === 'submitted' ? (
                      <Badge tone="amber">Pending Subjective Grading</Badge>
                    ) : att?.status === 'in_progress' ? (
                      <Badge tone="amber">Session In Progress</Badge>
                    ) : exam.phase === 'active' ? (
                      <Badge tone="emerald">Live Now</Badge>
                    ) : exam.phase === 'upcoming' ? (
                      <Badge tone="indigo">Scheduled</Badge>
                    ) : (
                      <Badge tone="slate">Ended</Badge>
                    )}

                    <span className="font-mono text-xs font-semibold text-slate-500">
                      {exam.totalMarks} Marks
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 leading-snug">
                    {exam.title}
                  </h3>
                  {exam.description && (
                    <p className="mt-1.5 text-sm text-slate-600 line-clamp-2">
                      {exam.description}
                    </p>
                  )}

                  <div className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-slate-400" />
                        Duration: {exam.durationMinutes} mins
                      </span>
                      <span className="font-mono">{exam.questionCount} Questions</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        Closes {new Date(exam.endWindow).toLocaleDateString()} at{' '}
                        {new Date(exam.endWindow).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    {exam.negativeMarkingFactor > 0 && (
                      <div className="flex items-center gap-1.5 text-rose-600 font-medium">
                        <AlertCircle className="h-3.5 w-3.5" />
                        <span>
                          Negative marking: -{Math.round(exam.negativeMarkingFactor * 100)}% per
                          wrong objective
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-5 pt-2">{renderExamAction(exam)}</div>
              </div>
            );
          })}
        </div>
      )}
    </AppLayout>
  );
}

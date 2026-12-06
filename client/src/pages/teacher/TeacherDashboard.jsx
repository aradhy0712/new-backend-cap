import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Database,
  FileText,
  ClipboardCheck,
  TrendingUp,
  Plus,
  BarChart3,
  Edit3,
  Trash2,
  Globe,
  EyeOff,
  CheckCircle2,
} from 'lucide-react';
import api from '../../services/api';
import AppLayout from '../../components/layout/AppLayout';
import Badge from '../../components/common/Badge';
import ConfirmModal from '../../components/common/ConfirmModal';
import EmptyState from '../../components/common/EmptyState';
import { TableSkeleton } from '../../components/common/Skeleton';
import { useToast } from '../../components/common/ToastProvider';

const STATUS_TONE = {
  draft: 'slate',
  published: 'emerald',
  completed: 'indigo',
};

export default function TeacherDashboard() {
  const { showToast } = useToast();
  const [overview, setOverview] = useState(null);
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ovRes, exRes] = await Promise.all([
        api.get('/analytics/overview'),
        api.get('/exams'),
      ]);
      setOverview(ovRes.data.overview);
      setExams(exRes.data.exams || []);
    } catch (err) {
      showToast({ type: 'error', title: 'Error loading examiner data', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleTogglePublish = async (exam) => {
    const nextStatus = exam.status === 'published' ? 'draft' : 'published';
    try {
      await api.patch(`/exams/${exam._id}/publish`, { status: nextStatus });
      showToast({
        type: 'success',
        title: nextStatus === 'published' ? 'Exam Published' : 'Moved to Draft',
        message: `"${exam.title}" is now ${nextStatus}.`,
      });
      loadData();
    } catch (err) {
      showToast({ type: 'error', title: 'Cannot update status', message: err.message });
    }
  };

  const handleDeleteExam = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/exams/${deleteTarget._id}`);
      showToast({
        type: 'success',
        title: 'Exam Deleted',
        message: `"${deleteTarget.title}" was deleted.`,
      });
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      showToast({ type: 'error', title: 'Cannot delete exam', message: err.message });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppLayout
      title="Examiner Workspace"
      subtitle="Build question banks, publish timed assessments, grade responses, and monitor analytics"
      actions={
        <div className="flex items-center gap-2">
          <Link
            to="/teacher/questions/new"
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-4 w-4" />
            New Question
          </Link>
          <Link
            to="/teacher/exams/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Build Exam
          </Link>
        </div>
      }
    >
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>My Questions</span>
            <Database className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold font-mono text-slate-900">
            {overview ? overview.myQuestionsCount : '—'}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Published Exams</span>
            <FileText className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold font-mono text-slate-900">
            {overview ? `${overview.publishedExamsCount}/${overview.myExamsCount}` : '—'}
          </p>
        </div>
        <Link
          to="/teacher/grading"
          className="rounded-2xl border border-slate-200 bg-white p-5 hover:border-indigo-300 transition-colors"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Pending Grading</span>
            <ClipboardCheck className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <p className="text-2xl font-extrabold font-mono text-slate-900">
              {overview ? overview.pendingGrading : '—'}
            </p>
            {overview?.pendingGrading > 0 && <Badge tone="amber">Action Needed</Badge>}
          </div>
        </Link>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 uppercase">
            <span>Average Pass Rate</span>
            <TrendingUp className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold font-mono text-slate-900">
            {overview ? `${overview.passRate}%` : '—'}
          </p>
        </div>
      </div>

      {/* Exams Management Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Your Examinations</h2>
          <Link
            to="/teacher/grading"
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Open Grading Queue →
          </Link>
        </div>

        {loading ? (
          <TableSkeleton rows={4} />
        ) : exams.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No exams created yet"
            description="Create your first timed exam from the Question Bank using the interactive Exam Builder."
            action={
              <Link
                to="/teacher/exams/new"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold"
              >
                <Plus className="h-4 w-4" />
                Create Exam
              </Link>
            }
          />
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 px-5">Assessment Title</th>
                    <th className="py-3.5 px-4">Target Batch</th>
                    <th className="py-3.5 px-4">Schedule &amp; Specs</th>
                    <th className="py-3.5 px-4">Attempts</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {exams.map((exam) => (
                    <tr key={exam._id} className="hover:bg-slate-50/60">
                      <td className="py-4 px-5">
                        <p className="font-bold text-slate-900">{exam.title}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {exam.questionCount} questions · {exam.totalMarks} marks ·{' '}
                          {exam.durationMinutes} min
                        </p>
                      </td>
                      <td className="py-4 px-4">
                        <Badge tone="indigo">{exam.classId?.code || 'N/A'}</Badge>
                      </td>
                      <td className="py-4 px-4 text-xs text-slate-600">
                        <p>{new Date(exam.startWindow).toLocaleDateString()}</p>
                        <p className="text-slate-400">
                          to {new Date(exam.endWindow).toLocaleDateString()}
                        </p>
                      </td>
                      <td className="py-4 px-4 font-mono text-xs">
                        <span className="font-bold text-slate-900">
                          {exam.stats?.totalAttempts || 0}
                        </span>{' '}
                        total
                        {exam.stats?.pendingGrading > 0 && (
                          <span className="block text-amber-600 font-semibold">
                            {exam.stats.pendingGrading} pending grade
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        <Badge tone={STATUS_TONE[exam.status] || 'slate'} className="capitalize">
                          {exam.status}
                        </Badge>
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center justify-end gap-1.5">
                          {exam.status !== 'completed' && (
                            <button
                              type="button"
                              onClick={() => handleTogglePublish(exam)}
                              title={
                                exam.status === 'published' ? 'Unpublish to Draft' : 'Publish Exam'
                              }
                              className={`p-2 rounded-lg border text-xs font-semibold transition-colors ${
                                exam.status === 'published'
                                  ? 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              }`}
                            >
                              {exam.status === 'published' ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Globe className="h-4 w-4" />
                              )}
                            </button>
                          )}
                          <Link
                            to={`/teacher/exams/${exam._id}/analytics`}
                            title="Analytics & Results"
                            className="p-2 rounded-lg border border-slate-200 text-indigo-600 hover:bg-indigo-50"
                          >
                            <BarChart3 className="h-4 w-4" />
                          </Link>
                          <Link
                            to={`/teacher/exams/${exam._id}/edit`}
                            title="Edit Exam"
                            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                          >
                            <Edit3 className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(exam)}
                            title="Delete Exam"
                            className="p-2 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Recent Submissions Quick Feed */}
      {overview?.recentAttempts?.length > 0 && (
        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-slate-900 mb-4">Recent Student Submissions</h2>
          <div className="divide-y divide-slate-100">
            {overview.recentAttempts.map((att) => (
              <div
                key={att._id}
                className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {att.studentId?.name}{' '}
                    <span className="font-normal text-slate-500">in</span>{' '}
                    <span className="text-indigo-700">{att.examId?.title}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Credibility: {att.credibilityScore}% · Score: {att.totalScore}/{att.maxScore}
                  </p>
                </div>
                {att.status === 'submitted' ? (
                  <Link
                    to={`/teacher/grading/${att._id}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
                  >
                    <ClipboardCheck className="h-3.5 w-3.5" />
                    Grade Subjective
                  </Link>
                ) : (
                  <Link
                    to={`/student/attempt/${att._id}/result`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Evaluated ({att.percentage}%)
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Examination?"
        description={`Are you sure you want to permanently delete "${deleteTarget?.title}"? Exams with existing student attempts cannot be deleted.`}
        confirmLabel="Delete Exam"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDeleteExam}
      />
    </AppLayout>
  );
}

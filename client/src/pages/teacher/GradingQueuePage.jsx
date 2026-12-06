import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, ShieldAlert, CheckCircle2, ArrowRight } from 'lucide-react';
import api from '../../services/api';
import AppLayout from '../../components/layout/AppLayout';
import Badge from '../../components/common/Badge';
import EmptyState from '../../components/common/EmptyState';
import { TableSkeleton } from '../../components/common/Skeleton';
import { useToast } from '../../components/common/ToastProvider';

export default function GradingQueuePage() {
  const { showToast } = useToast();
  const [statusFilter, setStatusFilter] = useState('submitted');
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .get(`/attempts/grading-queue?status=${statusFilter}`)
      .then(({ data }) => {
        if (active) setAttempts(data.attempts || []);
      })
      .catch((err) => {
        if (active) {
          showToast({ type: 'error', title: 'Error loading queue', message: err.message });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter, showToast]);

  return (
    <AppLayout
      title="Subjective Grading Queue"
      subtitle="Review short-answer responses side-by-side with model keys and finalize candidate scores"
    >
      <div className="flex flex-wrap gap-2 mb-6">
        {[
          { id: 'submitted', label: 'Pending Subjective Review' },
          { id: 'evaluated', label: 'Evaluated Submissions' },
          { id: 'all', label: 'All Submissions' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              statusFilter === tab.id
                ? 'bg-indigo-600 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : attempts.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No submissions in this queue"
          description={
            statusFilter === 'submitted'
              ? 'All submitted subjective assessments have been evaluated.'
              : 'No student attempts match this filter yet.'
          }
        />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-5">Student</th>
                  <th className="py-3.5 px-4">Examination</th>
                  <th className="py-3.5 px-4">Current Score</th>
                  <th className="py-3.5 px-4">Integrity</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {attempts.map((att) => (
                  <tr key={att._id} className="hover:bg-slate-50/70">
                    <td className="py-4 px-5">
                      <p className="font-bold text-slate-900">{att.studentId?.name}</p>
                      <p className="text-xs text-slate-500">{att.studentId?.email}</p>
                    </td>
                    <td className="py-4 px-4">
                      <p className="font-semibold text-slate-800">{att.examId?.title}</p>
                      <p className="text-xs text-slate-500">
                        {att.examId?.classId?.code} · Submitted{' '}
                        {att.submittedAt ? new Date(att.submittedAt).toLocaleString() : '—'}
                      </p>
                    </td>
                    <td className="py-4 px-4 font-mono">
                      <span className="font-bold text-slate-900">
                        {att.totalScore} / {att.maxScore}
                      </span>
                      <span className="block text-xs text-slate-500">{att.percentage}%</span>
                    </td>
                    <td className="py-4 px-4">
                      <Badge tone={att.credibilityScore >= 85 ? 'emerald' : 'amber'}>
                        <ShieldAlert className="h-3.5 w-3.5" />
                        {att.credibilityScore}% Credibility
                      </Badge>
                      {(att.tabSwitchCount > 0 || att.copyAttemptCount > 0) && (
                        <p className="text-[11px] text-rose-600 mt-1">
                          {att.tabSwitchCount} tab · {att.windowBlurCount} blur ·{' '}
                          {att.copyAttemptCount} copy
                        </p>
                      )}
                    </td>
                    <td className="py-4 px-4">
                      {att.status === 'submitted' ? (
                        <Badge tone="amber">
                          {att.pendingSubjectiveCount || 1} Short Answer Pending
                        </Badge>
                      ) : (
                        <Badge tone="emerald">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Evaluated
                        </Badge>
                      )}
                    </td>
                    <td className="py-4 px-5 text-right">
                      <Link
                        to={`/teacher/grading/${att._id}`}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                          att.status === 'submitted'
                            ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                            : 'border border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        {att.status === 'submitted' ? 'Evaluate Now' : 'Review / Adjust'}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

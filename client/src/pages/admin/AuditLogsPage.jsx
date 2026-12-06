import { useEffect, useState } from 'react';
import { ShieldAlert, ChevronLeft, ChevronRight } from 'lucide-react';
import api from '../../services/api';
import AppLayout from '../../components/layout/AppLayout';
import Badge from '../../components/common/Badge';
import EmptyState from '../../components/common/EmptyState';
import { TableSkeleton } from '../../components/common/Skeleton';
import { useToast } from '../../components/common/ToastProvider';

const ACTION_OPTIONS = [
  'EXAM_STARTED',
  'TAB_SWITCH',
  'WINDOW_BLUR',
  'COPY_ATTEMPT',
  'AUTO_SUBMITTED',
  'MANUAL_SUBMITTED',
  'EVALUATED',
  'EXAM_PUBLISHED',
  'LOGIN',
  'REGISTER',
  'USER_UPDATED',
  'CLASS_UPDATED',
];

const SEVERITY_TONE = {
  info: 'slate',
  warning: 'amber',
  critical: 'rose',
};

export default function AuditLogsPage() {
  const { showToast } = useToast();
  const [logs, setLogs] = useState([]);
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [filters, setFilters] = useState({
    action: '',
    severity: '',
    examId: '',
  });

  useEffect(() => {
    api
      .get('/exams')
      .then(({ data }) => setExams(data.exams || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), limit: '25' });
    if (filters.action) params.append('action', filters.action);
    if (filters.severity) params.append('severity', filters.severity);
    if (filters.examId) params.append('examId', filters.examId);

    api
      .get(`/audit-logs?${params.toString()}`)
      .then(({ data }) => {
        if (!active) return;
        setLogs(data.logs || []);
        setPages(data.pages || 1);
        setTotal(data.total || 0);
      })
      .catch((err) => {
        if (active) {
          showToast({ type: 'error', title: 'Error loading audit logs', message: err.message });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filters, page, showToast]);

  return (
    <AppLayout
      title="Security & Integrity Audit Timeline"
      subtitle="Immutable chronological log of exam launches, tab switches, submissions, and grading actions"
    >
      {/* Filter Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 mb-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select
          value={filters.action}
          onChange={(e) => {
            setPage(1);
            setFilters({ ...filters, action: e.target.value });
          }}
          className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white outline-none"
        >
          <option value="">All Event Actions</option>
          {ACTION_OPTIONS.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>

        <select
          value={filters.severity}
          onChange={(e) => {
            setPage(1);
            setFilters({ ...filters, severity: e.target.value });
          }}
          className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white outline-none"
        >
          <option value="">All Severities</option>
          <option value="info">Info</option>
          <option value="warning">Warning</option>
          <option value="critical">Critical</option>
        </select>

        <select
          value={filters.examId}
          onChange={(e) => {
            setPage(1);
            setFilters({ ...filters, examId: e.target.value });
          }}
          className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white outline-none"
        >
          <option value="">All Assessments</option>
          {exams.map((ex) => (
            <option key={ex._id} value={ex._id}>
              {ex.title}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <TableSkeleton rows={8} />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="No audit events match filters"
          description="Try clearing the selected filters to inspect all recorded security events."
        />
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                    <th className="py-3.5 px-5">Timestamp</th>
                    <th className="py-3.5 px-4">Action</th>
                    <th className="py-3.5 px-4">Actor</th>
                    <th className="py-3.5 px-4">Exam Context</th>
                    <th className="py-3.5 px-5">Metadata</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {logs.map((log) => (
                    <tr key={log._id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-5 font-mono text-xs text-slate-500 whitespace-nowrap">
                        {new Date(log.timestamp).toLocaleString()}
                      </td>
                      <td className="py-3 px-4">
                        <Badge tone={SEVERITY_TONE[log.severity] || 'slate'}>
                          {log.action}
                        </Badge>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">
                          {log.userId?.name || 'System'}
                        </p>
                        <p className="text-xs text-slate-500 capitalize">
                          {log.userId?.role || ''} · {log.userId?.email || ''}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        {log.examId?.title || '—'}
                      </td>
                      <td className="py-3 px-5 font-mono text-xs text-slate-600 max-w-xs truncate">
                        {log.metadata && Object.keys(log.metadata).length > 0
                          ? JSON.stringify(log.metadata)
                          : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>
              Showing page {page} of {pages} ({total} total events)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> Prev
              </button>
              <button
                type="button"
                disabled={page >= pages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white disabled:opacity-40"
              >
                Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

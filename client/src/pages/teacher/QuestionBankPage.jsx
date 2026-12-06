import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Edit3, Trash2, Database } from 'lucide-react';
import api from '../../services/api';
import AppLayout from '../../components/layout/AppLayout';
import Badge from '../../components/common/Badge';
import ConfirmModal from '../../components/common/ConfirmModal';
import EmptyState from '../../components/common/EmptyState';
import { TableSkeleton } from '../../components/common/Skeleton';
import { useToast } from '../../components/common/ToastProvider';

const DIFF_TONE = { Easy: 'emerald', Medium: 'amber', Hard: 'rose' };
const TYPE_LABEL = {
  mcq: 'MCQ',
  true_false: 'True / False',
  short_answer: 'Short Answer',
};

export default function QuestionBankPage() {
  const { showToast } = useToast();
  const [questions, setQuestions] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    search: '',
    subject: '',
    type: '',
    difficulty: '',
  });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchMeta = async () => {
    try {
      const { data } = await api.get('/questions/meta');
      setSubjects(data.subjects || []);
    } catch {
      // ignore meta error
    }
  };

  const fetchQuestions = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.search.trim()) params.append('search', filters.search.trim());
      if (filters.subject) params.append('subject', filters.subject);
      if (filters.type) params.append('type', filters.type);
      if (filters.difficulty) params.append('difficulty', filters.difficulty);

      const { data } = await api.get(`/questions?${params.toString()}`);
      setQuestions(data.questions || []);
    } catch (err) {
      showToast({ type: 'error', title: 'Failed to load questions', message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMeta();
  }, []);

  useEffect(() => {
    const timer = setTimeout(fetchQuestions, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/questions/${deleteTarget._id}`);
      showToast({
        type: 'success',
        title: 'Question deleted',
        message: 'Removed from Question Bank.',
      });
      setDeleteTarget(null);
      fetchQuestions();
      fetchMeta();
    } catch (err) {
      showToast({ type: 'error', title: 'Delete blocked', message: err.message });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppLayout
      title="Question Bank Manager"
      subtitle="Create, filter, edit, and organize MCQ, True/False, and Short Answer items"
      actions={
        <Link
          to="/teacher/questions/new"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm"
        >
          <Plus className="h-4 w-4" />
          Add Question
        </Link>
      }
    >
      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 mb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            placeholder="Search prompt or topic..."
            className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-indigo-500 outline-none"
          />
        </div>

        <select
          value={filters.subject}
          onChange={(e) => setFilters({ ...filters, subject: e.target.value })}
          className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:border-indigo-500 outline-none"
        >
          <option value="">All Subjects</option>
          {subjects.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={filters.type}
          onChange={(e) => setFilters({ ...filters, type: e.target.value })}
          className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:border-indigo-500 outline-none"
        >
          <option value="">All Question Types</option>
          <option value="mcq">MCQ (Single / Multi)</option>
          <option value="true_false">True / False</option>
          <option value="short_answer">Short Answer (Subjective)</option>
        </select>

        <select
          value={filters.difficulty}
          onChange={(e) => setFilters({ ...filters, difficulty: e.target.value })}
          className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:border-indigo-500 outline-none"
        >
          <option value="">All Difficulties</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>
      </div>

      {/* Questions List */}
      {loading ? (
        <TableSkeleton rows={6} />
      ) : questions.length === 0 ? (
        <EmptyState
          icon={Database}
          title="No matching questions found"
          description="Try clearing filters or create a new question in the bank."
          action={
            <Link
              to="/teacher/questions/new"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold"
            >
              <Plus className="h-4 w-4" />
              Create Question
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
            Showing {questions.length} question{questions.length !== 1 ? 's' : ''}
          </p>
          {questions.map((q) => (
            <div
              key={q._id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col sm:flex-row sm:items-start justify-between gap-4"
            >
              <div className="space-y-2 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="indigo">{q.subject}</Badge>
                  <Badge tone="slate">{q.topic}</Badge>
                  <Badge tone="blue">
                    {TYPE_LABEL[q.type]}
                    {q.type === 'mcq' && q.allowMultiple ? ' (Multi)' : ''}
                  </Badge>
                  <Badge tone={DIFF_TONE[q.difficulty] || 'slate'}>{q.difficulty}</Badge>
                  <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                    {q.marks} Marks
                  </span>
                </div>

                <p className="text-sm sm:text-base font-semibold text-slate-900 leading-snug">
                  {q.prompt}
                </p>

                {q.type === 'mcq' && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {q.options.map((o, idx) => (
                      <span
                        key={o._id || idx}
                        className={`text-xs px-2.5 py-1 rounded-lg border ${
                          o.isCorrect
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800 font-semibold'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        {o.text}
                      </span>
                    ))}
                  </div>
                )}

                {q.type !== 'mcq' && q.correctAnswer && (
                  <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 line-clamp-2">
                    <span className="font-semibold text-emerald-700">Answer Key: </span>
                    {q.correctAnswer}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Link
                  to={`/teacher/questions/${q._id}/edit`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </Link>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(q)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Question?"
        description="This permanently removes the question from the Question Bank. Questions currently linked to existing exams cannot be deleted."
        confirmLabel="Delete Question"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </AppLayout>
  );
}

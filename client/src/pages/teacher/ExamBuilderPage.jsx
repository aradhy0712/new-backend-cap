import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Search,
  Save,
  Globe,
  Check,
} from 'lucide-react';
import api from '../../services/api';
import AppLayout from '../../components/layout/AppLayout';
import Badge from '../../components/common/Badge';
import { useToast } from '../../components/common/ToastProvider';
import { useAuth } from '../../context/AuthContext';

function toLocalDateTimeInput(dateInput) {
  const d = dateInput ? new Date(dateInput) : new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function ExamBuilderPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [classes, setClasses] = useState([]);
  const [bankQuestions, setBankQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [bankFilter, setBankFilter] = useState({ search: '', subject: '', type: '' });

  const defaultStart = toLocalDateTimeInput(new Date());
  const defaultEnd = toLocalDateTimeInput(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));

  const [form, setForm] = useState({
    title: '',
    description: '',
    instructions:
      '1. Read every question carefully before answering.\n2. Answers are auto-saved continuously to the database.\n3. Tab switches, window blurs, and copy attempts are monitored.\n4. Exam submits automatically when the countdown timer expires.',
    durationMinutes: 30,
    startWindow: defaultStart,
    endWindow: defaultEnd,
    classId: '',
    passingPercentage: 40,
    negativeMarkingFactor: 0.25,
    shuffleQuestions: false,
    shuffleOptions: false,
    status: 'draft',
  });

  // Array of { question: fullDoc, marks: number }
  const [selectedQuestions, setSelectedQuestions] = useState([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get('/classes'),
      api.get('/questions'),
      isEditing ? api.get(`/exams/${id}`) : Promise.resolve(null),
    ])
      .then(([clsRes, qRes, exRes]) => {
        if (!active) return;
        const clsList = clsRes.data.classes || [];
        setClasses(clsList);
        setBankQuestions(qRes.data.questions || []);

        if (exRes?.data?.exam) {
          const ex = exRes.data.exam;
          setForm({
            title: ex.title || '',
            description: ex.description || '',
            instructions: ex.instructions || '',
            durationMinutes: ex.durationMinutes || 30,
            startWindow: toLocalDateTimeInput(ex.startWindow),
            endWindow: toLocalDateTimeInput(ex.endWindow),
            classId: ex.classId?._id || ex.classId || '',
            passingPercentage: ex.passingPercentage ?? 40,
            negativeMarkingFactor: ex.negativeMarkingFactor ?? 0,
            shuffleQuestions: Boolean(ex.shuffleQuestions),
            shuffleOptions: Boolean(ex.shuffleOptions),
            status: ex.status || 'draft',
          });
          setSelectedQuestions(
            (ex.questions || [])
              .filter((item) => item.questionId)
              .map((item) => ({
                question: item.questionId,
                marks: item.marks || item.questionId.marks || 1,
              }))
          );
        } else if (clsList.length > 0) {
          setForm((prev) => ({ ...prev, classId: clsList[0]._id }));
        }
      })
      .catch((err) => {
        if (active) {
          showToast({ type: 'error', title: 'Failed to load builder', message: err.message });
          navigate(user?.role === 'admin' ? '/admin' : '/teacher');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, isEditing, navigate, showToast, user?.role]);

  const subjects = useMemo(() => {
    return [...new Set(bankQuestions.map((q) => q.subject))].sort();
  }, [bankQuestions]);

  const selectedIdSet = useMemo(
    () => new Set(selectedQuestions.map((s) => s.question._id)),
    [selectedQuestions]
  );

  const filteredBank = useMemo(() => {
    return bankQuestions.filter((q) => {
      if (bankFilter.subject && q.subject !== bankFilter.subject) return false;
      if (bankFilter.type && q.type !== bankFilter.type) return false;
      if (bankFilter.search.trim()) {
        const s = bankFilter.search.trim().toLowerCase();
        if (
          !q.prompt.toLowerCase().includes(s) &&
          !q.topic.toLowerCase().includes(s) &&
          !q.subject.toLowerCase().includes(s)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [bankQuestions, bankFilter]);

  const totalMarks = useMemo(
    () => selectedQuestions.reduce((sum, s) => sum + Number(s.marks || 0), 0),
    [selectedQuestions]
  );

  const addQuestion = (q) => {
    if (selectedIdSet.has(q._id)) return;
    setSelectedQuestions((prev) => [...prev, { question: q, marks: q.marks || 1 }]);
  };

  const removeQuestion = (idx) => {
    setSelectedQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const moveQuestion = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= selectedQuestions.length) return;
    setSelectedQuestions((prev) => {
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  const updateQuestionMarks = (idx, marksVal) => {
    setSelectedQuestions((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, marks: marksVal } : item))
    );
  };

  const handleSave = async (targetStatus) => {
    if (!form.title.trim()) {
      return showToast({ type: 'error', title: 'Validation', message: 'Exam title is required.' });
    }
    if (!form.classId) {
      return showToast({
        type: 'error',
        title: 'Validation',
        message: 'Select a target class/batch.',
      });
    }
    if (new Date(form.endWindow) <= new Date(form.startWindow)) {
      return showToast({
        type: 'error',
        title: 'Invalid schedule',
        message: 'End window must be after start window.',
      });
    }
    if (targetStatus === 'published' && selectedQuestions.length === 0) {
      return showToast({
        type: 'error',
        title: 'No questions selected',
        message: 'Add at least one question before publishing.',
      });
    }

    const payload = {
      ...form,
      title: form.title.trim(),
      durationMinutes: Number(form.durationMinutes),
      passingPercentage: Number(form.passingPercentage),
      negativeMarkingFactor: Number(form.negativeMarkingFactor),
      startWindow: new Date(form.startWindow).toISOString(),
      endWindow: new Date(form.endWindow).toISOString(),
      status: targetStatus,
      questions: selectedQuestions.map((s, idx) => ({
        questionId: s.question._id,
        order: idx + 1,
        marks: Number(s.marks) || 1,
      })),
    };

    setSaving(true);
    try {
      if (isEditing) {
        await api.put(`/exams/${id}`, payload);
        showToast({ type: 'success', title: 'Exam Updated' });
      } else {
        await api.post('/exams', payload);
        showToast({
          type: 'success',
          title: targetStatus === 'published' ? 'Exam Published!' : 'Draft Saved',
        });
      }
      navigate(user?.role === 'admin' ? '/admin' : '/teacher');
    } catch (err) {
      showToast({ type: 'error', title: 'Save failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout
      title={isEditing ? 'Edit Exam Blueprint' : 'Smart Exam Builder'}
      subtitle="Configure assessment schedule, negative marking, and select questions interactively"
      actions={
        <Link
          to={user?.role === 'admin' ? '/admin' : '/teacher'}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
      }
    >
      {loading ? (
        <div className="h-96 rounded-2xl border border-slate-200 bg-white animate-pulse" />
      ) : (
        <div className="space-y-6">
          {/* Exam Settings Panel */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
            <h2 className="text-base font-bold text-slate-900">1. Assessment Configuration</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
                  Exam Title *
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. End-Semester Database Systems Assessment"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
                  Target Class / Batch *
                </label>
                <select
                  value={form.classId}
                  onChange={(e) => setForm({ ...form, classId: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:border-indigo-500 outline-none"
                >
                  {classes.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
                  Duration (min)
                </label>
                <input
                  type="number"
                  min="1"
                  max="360"
                  value={form.durationMinutes}
                  onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:border-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
                  Passing %
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={form.passingPercentage}
                  onChange={(e) => setForm({ ...form, passingPercentage: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:border-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
                  Negative Marking
                </label>
                <select
                  value={form.negativeMarkingFactor}
                  onChange={(e) => setForm({ ...form, negativeMarkingFactor: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:border-indigo-500 outline-none"
                >
                  <option value={0}>None (0)</option>
                  <option value={0.25}>-25% (-0.25x marks)</option>
                  <option value={0.33}>-33% (-0.33x marks)</option>
                  <option value={0.5}>-50% (-0.50x marks)</option>
                </select>
              </div>

              <div className="flex flex-col justify-center gap-2 pt-4">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.shuffleQuestions}
                    onChange={(e) => setForm({ ...form, shuffleQuestions: e.target.checked })}
                    className="rounded text-indigo-600"
                  />
                  Shuffle Questions
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.shuffleOptions}
                    onChange={(e) => setForm({ ...form, shuffleOptions: e.target.checked })}
                    className="rounded text-indigo-600"
                  />
                  Shuffle MCQ Options
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
                  Start Availability Window
                </label>
                <input
                  type="datetime-local"
                  value={form.startWindow}
                  onChange={(e) => setForm({ ...form, startWindow: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:border-indigo-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
                  End Availability Window
                </label>
                <input
                  type="datetime-local"
                  value={form.endWindow}
                  onChange={(e) => setForm({ ...form, endWindow: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:border-indigo-500 outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Short summary shown on the student assessment card..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-indigo-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
                  Candidate Instructions
                </label>
                <textarea
                  rows={2}
                  value={form.instructions}
                  onChange={(e) => setForm({ ...form, instructions: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-indigo-500 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Dual-Pane Question Selector */}
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Left Pane: Filterable Bank */}
            <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  2. Question Bank ({filteredBank.length})
                </h2>
                <Link
                  to="/teacher/questions/new"
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  + Create Question
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={bankFilter.search}
                    onChange={(e) => setBankFilter({ ...bankFilter, search: e.target.value })}
                    placeholder="Search..."
                    className="w-full pl-8 pr-2.5 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:border-indigo-500"
                  />
                </div>
                <select
                  value={bankFilter.subject}
                  onChange={(e) => setBankFilter({ ...bankFilter, subject: e.target.value })}
                  className="px-2.5 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
                >
                  <option value="">All Subjects</option>
                  {subjects.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <select
                  value={bankFilter.type}
                  onChange={(e) => setBankFilter({ ...bankFilter, type: e.target.value })}
                  className="px-2.5 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
                >
                  <option value="">All Types</option>
                  <option value="mcq">MCQ</option>
                  <option value="true_false">True/False</option>
                  <option value="short_answer">Short Answer</option>
                </select>
              </div>

              <div className="max-h-[460px] overflow-y-auto space-y-2.5 pr-1">
                {filteredBank.map((q) => {
                  const added = selectedIdSet.has(q._id);
                  return (
                    <div
                      key={q._id}
                      className={`p-3.5 rounded-xl border transition-colors flex items-start justify-between gap-3 ${
                        added ? 'border-emerald-200 bg-emerald-50/40' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge tone="slate">{q.subject}</Badge>
                          <Badge tone="indigo">{q.type.replace('_', ' ')}</Badge>
                          <span className="font-mono text-[11px] font-semibold text-slate-600">
                            {q.marks}m · {q.difficulty}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm font-medium text-slate-800 line-clamp-2">
                          {q.prompt}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={added}
                        onClick={() => addQuestion(q)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 inline-flex items-center gap-1 ${
                          added
                            ? 'bg-emerald-100 text-emerald-700 cursor-default'
                            : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                        }`}
                      >
                        {added ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> Added
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" /> Add
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right Pane: Selected Questions & Live Totals */}
            <div className="lg:col-span-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">3. Exam Blueprint</h2>
                  <p className="text-xs text-slate-500">
                    Reorder items or customize marks per question
                  </p>
                </div>
                <div className="text-right font-mono">
                  <p className="text-sm font-bold text-indigo-700">
                    {selectedQuestions.length} Questions
                  </p>
                  <p className="text-xs font-semibold text-slate-600">
                    Total: {totalMarks} Marks
                  </p>
                </div>
              </div>

              {selectedQuestions.length === 0 ? (
                <div className="py-12 text-center border border-dashed border-slate-300 rounded-xl text-sm text-slate-500">
                  Click <span className="font-semibold text-indigo-600">+ Add</span> on questions
                  from the left pane to assemble your exam.
                </div>
              ) : (
                <div className="max-h-[460px] overflow-y-auto space-y-2.5 pr-1">
                  {selectedQuestions.map((item, idx) => (
                    <div
                      key={item.question._id}
                      className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <span className="font-mono text-xs font-bold bg-indigo-600 text-white h-6 w-6 rounded-md flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-semibold text-slate-800 line-clamp-2">
                            {item.question.prompt}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {item.question.subject} · {item.question.type.replace('_', ' ')}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="number"
                          min="0.5"
                          max="100"
                          step="0.5"
                          value={item.marks}
                          onChange={(e) => updateQuestionMarks(idx, e.target.value)}
                          className="w-16 px-2 py-1 rounded-lg border border-slate-300 bg-white text-xs font-mono text-center"
                          title="Marks"
                        />
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveQuestion(idx, -1)}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === selectedQuestions.length - 1}
                          onClick={() => moveQuestion(idx, 1)}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeQuestion(idx)}
                          className="p-1.5 rounded-lg border border-slate-200 bg-white text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave('draft')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave('published')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm disabled:opacity-60"
                >
                  <Globe className="h-4 w-4" />
                  {saving ? 'Saving...' : 'Publish Assessment'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}

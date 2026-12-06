import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2, Save, CheckCircle2 } from 'lucide-react';
import api from '../../services/api';
import AppLayout from '../../components/layout/AppLayout';
import { useToast } from '../../components/common/ToastProvider';

const EMPTY_FORM = {
  subject: '',
  topic: '',
  type: 'mcq',
  allowMultiple: false,
  prompt: '',
  options: [
    { text: '', isCorrect: true },
    { text: '', isCorrect: false },
    { text: '', isCorrect: false },
    { text: '', isCorrect: false },
  ],
  correctAnswer: 'True',
  explanation: '',
  marks: 2,
  difficulty: 'Medium',
};

export default function QuestionFormPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [form, setForm] = useState(EMPTY_FORM);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get('/questions/meta')
      .then(({ data }) => setSubjects(data.subjects || []))
      .catch(() => {});

    if (isEditing) {
      api
        .get(`/questions/${id}`)
        .then(({ data }) => {
          const q = data.question;
          setForm({
            subject: q.subject || '',
            topic: q.topic || '',
            type: q.type || 'mcq',
            allowMultiple: Boolean(q.allowMultiple),
            prompt: q.prompt || '',
            options:
              q.options?.length >= 2
                ? q.options.map((o) => ({ text: o.text, isCorrect: Boolean(o.isCorrect) }))
                : EMPTY_FORM.options,
            correctAnswer: q.correctAnswer || (q.type === 'true_false' ? 'True' : ''),
            explanation: q.explanation || '',
            marks: q.marks || 1,
            difficulty: q.difficulty || 'Medium',
          });
        })
        .catch((err) => {
          showToast({ type: 'error', title: 'Cannot load question', message: err.message });
          navigate('/teacher/questions');
        })
        .finally(() => setLoading(false));
    }
  }, [id, isEditing, navigate, showToast]);

  const handleOptionCorrectToggle = (idx) => {
    setForm((prev) => ({
      ...prev,
      options: prev.options.map((opt, i) => {
        if (prev.allowMultiple) {
          return i === idx ? { ...opt, isCorrect: !opt.isCorrect } : opt;
        }
        return { ...opt, isCorrect: i === idx };
      }),
    }));
  };

  const handleOptionTextChange = (idx, text) => {
    setForm((prev) => ({
      ...prev,
      options: prev.options.map((opt, i) => (i === idx ? { ...opt, text } : opt)),
    }));
  };

  const handleAddOption = () => {
    if (form.options.length >= 6) return;
    setForm((prev) => ({
      ...prev,
      options: [...prev.options, { text: '', isCorrect: false }],
    }));
  };

  const handleRemoveOption = (idx) => {
    if (form.options.length <= 2) return;
    setForm((prev) => ({
      ...prev,
      options: prev.options.filter((_, i) => i !== idx),
    }));
  };

  const handleTypeChange = (nextType) => {
    setForm((prev) => ({
      ...prev,
      type: nextType,
      correctAnswer:
        nextType === 'true_false'
          ? 'True'
          : nextType === 'short_answer' && (prev.correctAnswer === 'True' || prev.correctAnswer === 'False')
          ? ''
          : prev.correctAnswer,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (form.prompt.trim().length < 5) {
      return showToast({
        type: 'error',
        title: 'Invalid prompt',
        message: 'Question prompt must be at least 5 characters.',
      });
    }

    const payload = {
      subject: form.subject.trim(),
      topic: form.topic.trim(),
      type: form.type,
      allowMultiple: form.type === 'mcq' ? form.allowMultiple : false,
      prompt: form.prompt.trim(),
      explanation: form.explanation.trim(),
      marks: Number(form.marks),
      difficulty: form.difficulty,
    };

    if (form.type === 'mcq') {
      const cleanedOpts = form.options.map((o) => ({
        text: o.text.trim(),
        isCorrect: Boolean(o.isCorrect),
      }));
      if (cleanedOpts.some((o) => !o.text)) {
        return showToast({
          type: 'error',
          title: 'Empty option',
          message: 'Fill out all option text fields or remove unused options.',
        });
      }
      if (!cleanedOpts.some((o) => o.isCorrect)) {
        return showToast({
          type: 'error',
          title: 'Missing answer key',
          message: 'Mark at least one option as correct.',
        });
      }
      payload.options = cleanedOpts;
    } else if (form.type === 'true_false') {
      payload.correctAnswer = form.correctAnswer === 'False' ? 'False' : 'True';
    } else {
      payload.correctAnswer = form.correctAnswer.trim();
    }

    setSaving(true);
    try {
      if (isEditing) {
        await api.put(`/questions/${id}`, payload);
        showToast({ type: 'success', title: 'Question Updated' });
      } else {
        await api.post('/questions', payload);
        showToast({ type: 'success', title: 'Question Added to Bank' });
      }
      navigate('/teacher/questions');
    } catch (err) {
      showToast({ type: 'error', title: 'Save failed', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout
      title={isEditing ? 'Edit Question' : 'Create Question'}
      subtitle="Configure prompt, answer key, difficulty, marks, and solution explanation"
      actions={
        <Link
          to="/teacher/questions"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Bank
        </Link>
      }
    >
      {loading ? (
        <div className="max-w-3xl mx-auto rounded-2xl border border-slate-200 bg-white p-8 animate-pulse h-96" />
      ) : (
        <form
          onSubmit={handleSubmit}
          className="max-w-3xl mx-auto rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-6"
        >
          {/* Taxonomy Row */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
                Subject *
              </label>
              <input
                type="text"
                list="subject-suggestions"
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                placeholder="e.g. Database Management Systems"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-indigo-500 outline-none"
              />
              <datalist id="subject-suggestions">
                {subjects.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
                Topic *
              </label>
              <input
                type="text"
                value={form.topic}
                onChange={(e) => setForm({ ...form, topic: e.target.value })}
                placeholder="e.g. B+ Tree Indexing"
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-indigo-500 outline-none"
              />
            </div>
          </div>

          {/* Type, Difficulty, Marks */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
                Question Type
              </label>
              <select
                value={form.type}
                onChange={(e) => handleTypeChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:border-indigo-500 outline-none"
              >
                <option value="mcq">Multiple Choice (MCQ)</option>
                <option value="true_false">True / False</option>
                <option value="short_answer">Short Answer (Subjective)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
                Difficulty
              </label>
              <select
                value={form.difficulty}
                onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:border-indigo-500 outline-none"
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
                Marks *
              </label>
              <input
                type="number"
                min="0.5"
                max="100"
                step="0.5"
                value={form.marks}
                onChange={(e) => setForm({ ...form, marks: e.target.value })}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:border-indigo-500 outline-none"
              />
            </div>
          </div>

          {/* Prompt */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
              Question Prompt *
            </label>
            <textarea
              rows={3}
              value={form.prompt}
              onChange={(e) => setForm({ ...form, prompt: e.target.value })}
              placeholder="Write a clear, unambiguous question prompt..."
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-indigo-500 outline-none"
            />
          </div>

          {/* Dynamic Answer Configuration */}
          {form.type === 'mcq' && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  Options &amp; Correct Key
                </p>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.allowMultiple}
                    onChange={(e) => {
                      const allow = e.target.checked;
                      setForm((prev) => ({
                        ...prev,
                        allowMultiple: allow,
                        options: !allow
                          ? prev.options.map((o, idx) => ({ ...o, isCorrect: idx === 0 }))
                          : prev.options,
                      }));
                    }}
                    className="rounded text-indigo-600"
                  />
                  Allow multiple correct answers
                </label>
              </div>

              <div className="space-y-2.5">
                {form.options.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleOptionCorrectToggle(idx)}
                      title="Mark as correct"
                      className={`h-9 w-9 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                        opt.isCorrect
                          ? 'bg-emerald-600 border-emerald-700 text-white'
                          : 'bg-white border-slate-300 text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </button>
                    <input
                      type="text"
                      value={opt.text}
                      onChange={(e) => handleOptionTextChange(idx, e.target.value)}
                      placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                      required
                      className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:border-indigo-500 outline-none"
                    />
                    {form.options.length > 2 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveOption(idx)}
                        className="p-2 rounded-lg text-rose-500 hover:bg-rose-50"
                        title="Remove option"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {form.options.length < 6 && (
                <button
                  type="button"
                  onClick={handleAddOption}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700 pt-1"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add another option
                </button>
              )}
            </div>
          )}

          {form.type === 'true_false' && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-700">
                Correct Answer
              </p>
              <div className="flex gap-3">
                {['True', 'False'].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setForm({ ...form, correctAnswer: val })}
                    className={`px-5 py-2 rounded-xl border text-sm font-bold transition-colors ${
                      form.correctAnswer === val
                        ? 'bg-emerald-600 border-emerald-700 text-white'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>
          )}

          {form.type === 'short_answer' && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
                Model Reference Answer (shown side-by-side during grading)
              </label>
              <textarea
                rows={3}
                value={form.correctAnswer}
                onChange={(e) => setForm({ ...form, correctAnswer: e.target.value })}
                placeholder="Key points or model answer expected from candidates..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-indigo-500 outline-none"
              />
            </div>
          )}

          {/* Explanation */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
              Solution Explanation (shown to students after evaluation)
            </label>
            <textarea
              rows={2}
              value={form.explanation}
              onChange={(e) => setForm({ ...form, explanation: e.target.value })}
              placeholder="Optional explanation of why the answer is correct..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-indigo-500 outline-none"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <Link
              to="/teacher/questions"
              className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : isEditing ? 'Update Question' : 'Save Question'}
            </button>
          </div>
        </form>
      )}
    </AppLayout>
  );
}

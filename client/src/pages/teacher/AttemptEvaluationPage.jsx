import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ShieldAlert, Save } from 'lucide-react';
import api from '../../services/api';
import AppLayout from '../../components/layout/AppLayout';
import Badge from '../../components/common/Badge';
import { useToast } from '../../components/common/ToastProvider';

export default function AttemptEvaluationPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [data, setData] = useState(null);
  const [grades, setGrades] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get(`/attempts/${attemptId}`)
      .then((res) => {
        if (!active) return;
        setData(res.data);
        const initialGrades = {};
        for (const item of res.data.items || []) {
          if (item.type === 'short_answer' && item.answer) {
            initialGrades[item.answer._id] = {
              marksAwarded: item.answer.marksAwarded ?? 0,
              teacherFeedback: item.answer.teacherFeedback || '',
              maxMarks: item.maxMarks,
            };
          }
        }
        setGrades(initialGrades);
      })
      .catch((err) => {
        if (active) {
          showToast({ type: 'error', title: 'Cannot load attempt', message: err.message });
          navigate('/teacher/grading');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attemptId, navigate, showToast]);

  const handleFinalize = async (e) => {
    e.preventDefault();
    const payloadGrades = Object.entries(grades).map(([answerId, g]) => ({
      answerId,
      marksAwarded: Number(g.marksAwarded),
      teacherFeedback: g.teacherFeedback,
    }));

    for (const g of Object.values(grades)) {
      const m = Number(g.marksAwarded);
      if (Number.isNaN(m) || m < 0 || m > g.maxMarks) {
        return showToast({
          type: 'error',
          title: 'Invalid marks',
          message: `Marks must be between 0 and ${g.maxMarks}.`,
        });
      }
    }

    setSubmitting(true);
    try {
      await api.post(`/attempts/${attemptId}/evaluate`, { grades: payloadGrades });
      showToast({
        type: 'success',
        title: 'Evaluation Finalized',
        message: 'Student scorecard and pass status updated in MongoDB.',
      });
      navigate('/teacher/grading');
    } catch (err) {
      showToast({ type: 'error', title: 'Evaluation failed', message: err.message });
      setSubmitting(false);
    }
  };

  if (loading || !data) {
    return (
      <AppLayout title="Subjective Evaluation" subtitle="Loading response sheet...">
        <div className="h-96 rounded-2xl border border-slate-200 bg-white animate-pulse" />
      </AppLayout>
    );
  }

  const { attempt, exam, items, auditEvents } = data;
  const subjectiveItems = items.filter((i) => i.type === 'short_answer');
  const objectiveItems = items.filter((i) => i.type !== 'short_answer');

  return (
    <AppLayout
      title="Evaluate Candidate Submission"
      subtitle={`${attempt.studentId?.name} · ${exam.title}`}
      actions={
        <Link
          to="/teacher/grading"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Queue
        </Link>
      }
    >
      {/* Candidate Overview + Integrity Audit Timeline */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 mb-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{attempt.studentId?.name}</h2>
            <p className="text-sm text-slate-500">{attempt.studentId?.email}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone={attempt.credibilityScore >= 85 ? 'emerald' : 'amber'}>
              <ShieldAlert className="h-3.5 w-3.5" />
              Credibility {attempt.credibilityScore}% ({attempt.tabSwitchCount} Tab /{' '}
              {attempt.windowBlurCount} Blur / {attempt.copyAttemptCount} Copy)
            </Badge>
            <div className="px-3.5 py-1.5 rounded-xl bg-slate-100 font-mono text-sm font-bold text-slate-900">
              Current Score: {attempt.totalScore} / {attempt.maxScore}
            </div>
          </div>
        </div>

        {auditEvents?.length > 0 && (
          <div className="pt-3 border-t border-slate-100">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">
              Session Audit Timeline ({auditEvents.length} events)
            </p>
            <div className="flex flex-wrap gap-2">
              {auditEvents.map((ev) => (
                <span
                  key={ev._id}
                  className={`text-xs font-mono px-2.5 py-1 rounded-lg border ${
                    ev.severity === 'critical'
                      ? 'bg-rose-50 border-rose-200 text-rose-700'
                      : ev.severity === 'warning'
                      ? 'bg-amber-50 border-amber-200 text-amber-800'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  {ev.action} · {new Date(ev.timestamp).toLocaleTimeString()}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Subjective Grading Form */}
      <form onSubmit={handleFinalize} className="space-y-5">
        <h3 className="text-base font-bold text-slate-900">
          Short Answer Responses ({subjectiveItems.length})
        </h3>

        {subjectiveItems.map((item) => {
          const ansId = item.answer?._id;
          const gState = grades[ansId] || {
            marksAwarded: 0,
            teacherFeedback: '',
            maxMarks: item.maxMarks,
          };

          return (
            <div
              key={item.questionId}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-lg">
                    Q{item.order}
                  </span>
                  <Badge tone="slate">{item.subject}</Badge>
                  <Badge tone="indigo">{item.topic}</Badge>
                </div>
                <span className="font-mono text-xs font-bold text-slate-600">
                  Max Marks: {item.maxMarks}
                </span>
              </div>

              <p className="text-base font-semibold text-slate-900">{item.prompt}</p>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">
                    Candidate Answer
                  </p>
                  <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                    {item.answer?.textResponse || 'No answer submitted by student.'}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-emerald-700 mb-2">
                    Model Reference Answer
                  </p>
                  <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                    {item.correctAnswer || 'No model answer specified.'}
                  </p>
                </div>
              </div>

              {ansId && (
                <div className="grid sm:grid-cols-12 gap-4 pt-2 border-t border-slate-100 items-start">
                  <div className="sm:col-span-4 space-y-2">
                    <label className="block text-xs font-bold uppercase tracking-wide text-slate-600">
                      Marks Awarded (0 – {item.maxMarks})
                    </label>
                    <input
                      type="number"
                      min="0"
                      max={item.maxMarks}
                      step="0.5"
                      value={gState.marksAwarded}
                      onChange={(e) =>
                        setGrades((prev) => ({
                          ...prev,
                          [ansId]: { ...gState, marksAwarded: e.target.value },
                        }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold focus:border-indigo-500 outline-none"
                    />
                    <div className="flex gap-1.5">
                      {[0, item.maxMarks / 2, item.maxMarks].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            setGrades((prev) => ({
                              ...prev,
                              [ansId]: { ...gState, marksAwarded: preset },
                            }))
                          }
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-mono font-semibold text-slate-700"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="sm:col-span-8">
                    <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-2">
                      Examiner Feedback Note
                    </label>
                    <textarea
                      rows={2}
                      value={gState.teacherFeedback}
                      onChange={(e) =>
                        setGrades((prev) => ({
                          ...prev,
                          [ansId]: { ...gState, teacherFeedback: e.target.value },
                        }))
                      }
                      placeholder="Constructive feedback visible on student scorecard..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:border-indigo-500 outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}

        <div className="flex justify-end gap-3 pt-2">
          <Link
            to="/teacher/grading"
            className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {submitting ? 'Finalizing...' : 'Finalize & Publish Evaluation'}
          </button>
        </div>
      </form>

      {/* Auto-graded Objective Summary */}
      {objectiveItems.length > 0 && (
        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-600">
            Auto-Graded Objective Questions ({objectiveItems.length})
          </h3>
          <div className="divide-y divide-slate-100 text-sm">
            {objectiveItems.map((item) => (
              <div key={item.questionId} className="py-3 flex items-center justify-between gap-4">
                <p className="text-slate-800 truncate">
                  <span className="font-mono font-bold mr-2">Q{item.order}.</span>
                  {item.prompt}
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  {item.answer?.isCorrect ? (
                    <Badge tone="emerald">
                      <CheckCircle2 className="h-3.5 w-3.5" /> +{item.answer?.marksAwarded}
                    </Badge>
                  ) : (
                    <Badge tone={item.answer?.isCorrect === false ? 'rose' : 'slate'}>
                      {item.answer?.marksAwarded || 0} / {item.maxMarks}
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </AppLayout>
  );
}

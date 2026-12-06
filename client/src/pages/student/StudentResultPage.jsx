import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  MinusCircle,
  Clock,
  ShieldCheck,
  Printer,
  MessageSquare,
  HelpCircle,
} from 'lucide-react';
import api from '../../services/api';
import AppLayout from '../../components/layout/AppLayout';
import Badge from '../../components/common/Badge';
import { useToast } from '../../components/common/ToastProvider';
import { formatDurationClock } from '../../hooks/useExamTimer';
import { useAuth } from '../../context/AuthContext';

export default function StudentResultPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    let active = true;
    api
      .get(`/attempts/${attemptId}/result`)
      .then(({ data }) => {
        if (active) setResult(data);
      })
      .catch((err) => {
        if (active) {
          showToast({ type: 'error', title: 'Could not load result', message: err.message });
          navigate(user?.role === 'student' ? '/student' : '/teacher');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attemptId, navigate, showToast, user?.role]);

  if (loading || !result) {
    return (
      <AppLayout title="Assessment Scorecard" subtitle="Loading evaluated breakdown...">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 animate-pulse space-y-4">
          <div className="h-8 w-1/2 bg-slate-200 rounded" />
          <div className="h-24 bg-slate-100 rounded-xl" />
        </div>
      </AppLayout>
    );
  }

  const { attempt, exam, breakdown, timeTakenSeconds } = result;
  const correctCount = breakdown.filter((b) => b.isCorrect === true).length;
  const wrongCount = breakdown.filter((b) => b.isCorrect === false).length;
  const accuracy =
    correctCount + wrongCount > 0
      ? Math.round((correctCount / (correctCount + wrongCount)) * 100)
      : 0;

  const filteredItems = breakdown.filter((item) => {
    if (filter === 'all') return true;
    if (filter === 'correct') return item.isCorrect === true;
    if (filter === 'wrong') return item.isCorrect === false;
    if (filter === 'subjective') return item.type === 'short_answer';
    return true;
  });

  const backTo = user?.role === 'student' ? '/student' : `/teacher/exams/${exam._id}/analytics`;

  return (
    <AppLayout
      title="Scorecard & Solution Review"
      subtitle={`${exam.title} · ${attempt.studentId?.name || ''}`}
      actions={
        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Print / PDF
          </button>
          <Link
            to={backTo}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>
        </div>
      }
    >
      {/* Top Scorecard Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs mb-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-6">
          <div>
            <div className="flex items-center gap-2 mb-2">
              {attempt.status === 'submitted' ? (
                <Badge tone="amber">Pending Subjective Grading</Badge>
              ) : attempt.passed ? (
                <Badge tone="emerald">PASSED</Badge>
              ) : (
                <Badge tone="rose">BELOW PASS CUTOFF ({exam.passingPercentage}%)</Badge>
              )}
              <Badge tone="slate">{exam.classId?.name}</Badge>
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900">{exam.title}</h2>
            <p className="text-sm text-slate-500 mt-1">
              Candidate: <span className="font-semibold text-slate-800">{attempt.studentId?.name}</span>{' '}
              ({attempt.studentId?.email})
            </p>
          </div>

          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Final Percentage
            </p>
            <p className="text-4xl font-extrabold font-mono text-indigo-600">
              {attempt.percentage}%
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <p className="text-xs text-slate-500">Total Score</p>
            <p className="font-mono text-xl font-bold text-slate-900 mt-1">
              {attempt.totalScore} / {attempt.maxScore}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <p className="text-xs text-slate-500">Attempt Accuracy</p>
            <p className="font-mono text-xl font-bold text-slate-900 mt-1">
              {accuracy}% ({correctCount}/{correctCount + wrongCount})
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <p className="text-xs text-slate-500 flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" /> Time Taken
            </p>
            <p className="font-mono text-xl font-bold text-slate-900 mt-1">
              {formatDurationClock(timeTakenSeconds)}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <p className="text-xs text-slate-500 flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Credibility
            </p>
            <p className="font-mono text-xl font-bold text-slate-900 mt-1">
              {attempt.credibilityScore}%
            </p>
          </div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 mb-5 no-print">
        {[
          { id: 'all', label: `All Questions (${breakdown.length})` },
          { id: 'correct', label: `Correct (${correctCount})` },
          { id: 'wrong', label: `Incorrect (${wrongCount})` },
          {
            id: 'subjective',
            label: `Short Answer (${breakdown.filter((b) => b.type === 'short_answer').length})`,
          },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
              filter === tab.id
                ? 'bg-indigo-600 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Question-by-Question Review */}
      <div className="space-y-5">
        {filteredItems.map((item) => {
          const isPendingSubj = item.type === 'short_answer' && !item.isGraded;
          return (
            <div
              key={item.questionId}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold bg-slate-100 text-slate-800 px-2.5 py-1 rounded-lg">
                    Q{item.order}
                  </span>
                  <Badge tone="slate">{item.subject}</Badge>
                  <Badge tone="indigo">{item.topic}</Badge>
                  {isPendingSubj ? (
                    <Badge tone="amber">Pending Examiner Review</Badge>
                  ) : item.isCorrect === true ? (
                    <Badge tone="emerald">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                    </Badge>
                  ) : item.isCorrect === false ? (
                    <Badge tone="rose">
                      <XCircle className="h-3.5 w-3.5" /> Incorrect
                    </Badge>
                  ) : (
                    <Badge tone="slate">
                      <MinusCircle className="h-3.5 w-3.5" /> Unattempted
                    </Badge>
                  )}
                </div>

                <span
                  className={`font-mono text-sm font-bold px-3 py-1 rounded-lg border ${
                    item.marksAwarded > 0
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : item.marksAwarded < 0
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {item.marksAwarded > 0 ? `+${item.marksAwarded}` : item.marksAwarded} /{' '}
                  {item.maxMarks} Marks
                </span>
              </div>

              <p className="text-base font-semibold text-slate-900 leading-relaxed">
                {item.prompt}
              </p>

              {/* Options comparison for Objective */}
              {item.type !== 'short_answer' ? (
                <div className="space-y-2">
                  {item.options.map((opt) => {
                    const isPicked =
                      item.selectedOptions.includes(opt._id) ||
                      item.selectedOptions.includes(opt.text);
                    const isKey = opt.isCorrect;

                    let cardCls = 'border-slate-200 bg-white text-slate-700';
                    if (isKey && isPicked) {
                      cardCls = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-medium';
                    } else if (isKey) {
                      cardCls = 'border-emerald-300 bg-emerald-50/50 text-emerald-900';
                    } else if (isPicked && !isKey) {
                      cardCls = 'border-rose-400 bg-rose-50 text-rose-900';
                    }

                    return (
                      <div
                        key={opt._id || opt.text}
                        className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border text-sm ${cardCls}`}
                      >
                        <span>{opt.text}</span>
                        <div className="flex items-center gap-2 shrink-0 text-xs font-semibold">
                          {isPicked && (
                            <span className="px-2 py-0.5 rounded bg-slate-900/10">
                              Your Choice
                            </span>
                          )}
                          {isKey && (
                            <span className="text-emerald-700 flex items-center gap-1">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Correct Key
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      Student Response
                    </p>
                    <p className="text-sm text-slate-800 whitespace-pre-wrap">
                      {item.textResponse || 'No response submitted.'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-1.5">
                      Model Reference Answer
                    </p>
                    <p className="text-sm text-slate-800 whitespace-pre-wrap">
                      {item.correctAnswer || 'Graded based on conceptual accuracy.'}
                    </p>
                  </div>
                </div>
              )}

              {/* Teacher Feedback */}
              {item.teacherFeedback && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-3.5 flex items-start gap-2.5 text-sm">
                  <MessageSquare className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-indigo-900 text-xs uppercase tracking-wide">
                      Examiner Feedback
                    </p>
                    <p className="text-indigo-950 mt-0.5">{item.teacherFeedback}</p>
                  </div>
                </div>
              )}

              {/* Solution Explanation */}
              {item.explanation && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex items-start gap-2.5 text-sm text-slate-700">
                  <HelpCircle className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-slate-900">Explanation: </span>
                    {item.explanation}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </AppLayout>
  );
}

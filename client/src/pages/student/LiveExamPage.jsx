import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Clock,
  ShieldAlert,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  Eraser,
  Send,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import api from '../../services/api';
import useExamTimer from '../../hooks/useExamTimer';
import useIntegrityMonitor from '../../hooks/useIntegrityMonitor';
import QuestionRenderer from '../../components/exam/QuestionRenderer';
import QuestionPalette, { isQuestionAnswered } from '../../components/exam/QuestionPalette';
import IntegrityBanner from '../../components/exam/IntegrityBanner';
import ConfirmModal from '../../components/common/ConfirmModal';
import { useToast } from '../../components/common/ToastProvider';

export default function LiveExamPage() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [exam, setExam] = useState(null);
  const [attempt, setAttempt] = useState(null);
  const [serverNow, setServerNow] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  const [saveState, setSaveState] = useState('saved'); // 'saved' | 'saving' | 'error'
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [warningMsg, setWarningMsg] = useState('');
  const [integrityStats, setIntegrityStats] = useState({
    credibilityScore: 100,
    violationsCount: 0,
  });

  const debounceRef = useRef(null);

  useEffect(() => {
    let active = true;
    api
      .get(`/attempts/${attemptId}`)
      .then(({ data }) => {
        if (!active) return;
        if (data.alreadySubmitted) {
          navigate(`/student/attempt/${attemptId}/submitted`, { replace: true });
          return;
        }
        setExam(data.exam);
        setAttempt(data.attempt);
        setServerNow(data.serverNow);
        setQuestions(data.questions || []);
        setIntegrityStats({
          credibilityScore: data.attempt.credibilityScore ?? 100,
          violationsCount:
            (data.attempt.tabSwitchCount || 0) +
            (data.attempt.windowBlurCount || 0) +
            (data.attempt.copyAttemptCount || 0),
        });
      })
      .catch((err) => {
        if (active) {
          showToast({ type: 'error', title: 'Could not open exam session', message: err.message });
          navigate('/student', { replace: true });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [attemptId, navigate, showToast]);

  const persistAnswerToServer = useCallback(
    async (questionItem) => {
      if (!questionItem) return;
      setSaveState('saving');
      try {
        await api.patch(`/attempts/${attemptId}/answer`, {
          questionId: questionItem.questionId,
          selectedOptions: questionItem.answer?.selectedOptions || [],
          textResponse: questionItem.answer?.textResponse || '',
          isMarkedForReview: Boolean(questionItem.answer?.isMarkedForReview),
          isVisited: true,
        });
        setSaveState('saved');
      } catch (err) {
        if (err.message?.toLowerCase().includes('closed')) {
          navigate(`/student/attempt/${attemptId}/submitted`, {
            replace: true,
            state: { reason: 'AUTO_SUBMITTED' },
          });
          return;
        }
        setSaveState('error');
      }
    },
    [attemptId, navigate]
  );

  const handleSubmitExam = useCallback(
    async (reason = 'MANUAL_SUBMITTED') => {
      if (submitting) return;
      setSubmitting(true);
      try {
        // Flush current question answer before submitting
        const currentQ = questions[currentIndex];
        if (currentQ) {
          await persistAnswerToServer(currentQ);
        }
        await api.post(`/attempts/${attemptId}/submit`, { reason });
        navigate(`/student/attempt/${attemptId}/submitted`, {
          replace: true,
          state: { reason },
        });
      } catch (err) {
        showToast({ type: 'error', title: 'Submission error', message: err.message });
        setSubmitting(false);
      }
    },
    [attemptId, currentIndex, navigate, persistAnswerToServer, questions, showToast, submitting]
  );

  const { remainingSeconds, formattedTime } = useExamTimer({
    expiresAt: attempt?.expiresAt,
    serverNow,
    active: Boolean(attempt && attempt.status === 'in_progress' && !submitting),
    onExpire: () => {
      showToast({
        type: 'warning',
        title: 'Time Expired',
        message: 'Your exam is being automatically submitted.',
      });
      handleSubmitExam('AUTO_SUBMITTED');
    },
  });

  const handleIntegrityViolation = useCallback(
    async (type, details) => {
      setWarningMsg(details?.reason || `Detected ${type}`);
      try {
        const { data } = await api.post(`/attempts/${attemptId}/integrity`, {
          type,
          details,
        });
        setIntegrityStats({
          credibilityScore: data.credibilityScore,
          violationsCount:
            (data.tabSwitchCount || 0) +
            (data.windowBlurCount || 0) +
            (data.copyAttemptCount || 0),
        });
      } catch {
        // Silent fallback if network drops briefly
      }
    },
    [attemptId]
  );

  useIntegrityMonitor({
    enabled: Boolean(attempt && attempt.status === 'in_progress' && !loading && !submitting),
    onViolation: handleIntegrityViolation,
  });

  const updateCurrentQuestionState = (patch, immediateSave = false) => {
    let updatedItem = null;
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== currentIndex) return q;
        updatedItem = {
          ...q,
          answer: {
            ...q.answer,
            isVisited: true,
            ...patch,
          },
        };
        return updatedItem;
      })
    );

    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (immediateSave) {
      setTimeout(() => {
        if (updatedItem) persistAnswerToServer(updatedItem);
      }, 0);
    } else {
      debounceRef.current = setTimeout(() => {
        if (updatedItem) persistAnswerToServer(updatedItem);
      }, 450);
    }
  };

  const navigateToQuestion = async (targetIdx) => {
    if (targetIdx < 0 || targetIdx >= questions.length) return;
    const leavingQ = questions[currentIndex];
    if (leavingQ) {
      await persistAnswerToServer(leavingQ);
    }
    setQuestions((prev) =>
      prev.map((q, idx) =>
        idx === targetIdx ? { ...q, answer: { ...q.answer, isVisited: true } } : q
      )
    );
    setCurrentIndex(targetIdx);
  };

  const handleSaveAndNext = async () => {
    const currentQ = questions[currentIndex];
    if (currentQ) {
      await persistAnswerToServer(currentQ);
    }
    if (currentIndex < questions.length - 1) {
      navigateToQuestion(currentIndex + 1);
    }
  };

  const handleMarkForReviewAndNext = async () => {
    const currentQ = questions[currentIndex];
    if (!currentQ) return;
    const nextMark = !currentQ.answer?.isMarkedForReview;
    const updatedQ = {
      ...currentQ,
      answer: {
        ...currentQ.answer,
        isVisited: true,
        isMarkedForReview: nextMark,
      },
    };
    setQuestions((prev) => prev.map((q, idx) => (idx === currentIndex ? updatedQ : q)));
    await persistAnswerToServer(updatedQ);
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setQuestions((prev) =>
        prev.map((q, idx) =>
          idx === currentIndex + 1 ? { ...q, answer: { ...q.answer, isVisited: true } } : q
        )
      );
    }
  };

  const handleClearResponse = () => {
    updateCurrentQuestionState(
      {
        selectedOptions: [],
        textResponse: '',
        isMarkedForReview: false,
      },
      true
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 text-indigo-600 animate-spin" />
          <p className="text-sm font-semibold text-slate-600">
            Loading synchronized exam workspace...
          </p>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];
  const answeredCount = questions.filter((q) => isQuestionAnswered(q, q.answer)).length;
  const markedCount = questions.filter((q) => q.answer?.isMarkedForReview).length;
  const timerUrgent = remainingSeconds !== null && remainingSeconds <= 60;
  const timerWarning =
    remainingSeconds !== null && remainingSeconds > 60 && remainingSeconds <= 300;

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Zone 1: Sticky Top Bar */}
      <header className="bg-slate-900 text-white sticky top-0 z-30 border-b border-slate-800 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-bold truncate">{exam?.title}</h1>
            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span>{exam?.classId?.name}</span>
              <span className="hidden sm:inline">•</span>
              <span className="hidden sm:inline-flex items-center gap-1">
                {saveState === 'saving' ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin text-amber-300" />
                    Saving to DB...
                  </>
                ) : saveState === 'error' ? (
                  <span className="text-rose-400">Save retry pending</span>
                ) : (
                  <>
                    <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                    Synced to MongoDB
                  </>
                )}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-mono"
              title="Exam Integrity Credibility Score"
            >
              <ShieldAlert
                className={`h-3.5 w-3.5 ${
                  integrityStats.credibilityScore >= 85
                    ? 'text-emerald-400'
                    : 'text-amber-400'
                }`}
              />
              <span>Credibility {integrityStats.credibilityScore}%</span>
            </div>

            <div
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl font-mono text-sm sm:text-base font-bold border ${
                timerUrgent
                  ? 'bg-rose-600/20 border-rose-500 text-rose-300 animate-pulse'
                  : timerWarning
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                  : 'bg-slate-800 border-slate-700 text-white'
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>{formattedTime}</span>
            </div>

            <button
              type="button"
              onClick={() => setSubmitModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
              Submit Exam
            </button>
          </div>
        </div>
      </header>

      {/* Anti-Cheat Integrity Banner */}
      <IntegrityBanner
        warningMessage={warningMsg}
        credibilityScore={integrityStats.credibilityScore}
        violationsCount={integrityStats.violationsCount}
        onDismiss={() => setWarningMsg('')}
      />

      {/* Zone 2 & Zone 3 Workspace */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Zone 2: Center Stage Question + Action Bar */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-4">
          <QuestionRenderer
            question={currentQuestion}
            index={currentIndex}
            total={questions.length}
            negativeMarkingFactor={exam?.negativeMarkingFactor || 0}
            onChangeAnswer={(patch) =>
              updateCurrentQuestionState(
                patch,
                currentQuestion?.type !== 'short_answer'
              )
            }
          />

          {/* Action Controls */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => navigateToQuestion(currentIndex - 1)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </button>

              <button
                type="button"
                onClick={handleClearResponse}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors"
              >
                <Eraser className="h-4 w-4" />
                Clear Response
              </button>

              <button
                type="button"
                onClick={handleMarkForReviewAndNext}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-purple-300 bg-purple-50 text-sm font-semibold text-purple-800 hover:bg-purple-100 transition-colors"
              >
                <Bookmark className="h-4 w-4" />
                {currentQuestion?.answer?.isMarkedForReview
                  ? 'Unmark Review & Next'
                  : 'Mark for Review & Next'}
              </button>
            </div>

            <button
              type="button"
              onClick={handleSaveAndNext}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm transition-colors"
            >
              {currentIndex === questions.length - 1 ? 'Save Response' : 'Save & Next'}
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Zone 3: Right-Hand Interactive Question Palette */}
        <aside className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-24 space-y-4">
          <QuestionPalette
            questions={questions}
            currentIndex={currentIndex}
            onSelect={navigateToQuestion}
          />
        </aside>
      </div>

      {/* Confirm Final Submission Modal */}
      <ConfirmModal
        open={submitModalOpen}
        title="Submit Final Examination?"
        description="Once submitted, you cannot change your answers or re-enter this attempt."
        confirmLabel="Yes, Submit Exam"
        variant="primary"
        loading={submitting}
        onCancel={() => setSubmitModalOpen(false)}
        onConfirm={() => handleSubmitExam('MANUAL_SUBMITTED')}
      >
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 grid grid-cols-3 gap-2 text-center text-xs">
          <div>
            <p className="font-mono text-lg font-bold text-slate-900">{answeredCount}</p>
            <p className="text-slate-500">Answered</p>
          </div>
          <div>
            <p className="font-mono text-lg font-bold text-slate-900">
              {questions.length - answeredCount}
            </p>
            <p className="text-slate-500">Unanswered</p>
          </div>
          <div>
            <p className="font-mono text-lg font-bold text-purple-700">{markedCount}</p>
            <p className="text-slate-500">Marked Review</p>
          </div>
        </div>
      </ConfirmModal>
    </div>
  );
}

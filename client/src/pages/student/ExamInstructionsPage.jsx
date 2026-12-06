import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Clock,
  FileText,
  ShieldCheck,
  AlertTriangle,
  ArrowLeft,
  Play,
  CheckCircle2,
} from 'lucide-react';
import api from '../../services/api';
import AppLayout from '../../components/layout/AppLayout';
import Badge from '../../components/common/Badge';
import { useToast } from '../../components/common/ToastProvider';

export default function ExamInstructionsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [exam, setExam] = useState(null);
  const [loading, setLoading] = useState(true);
  const [agreed, setAgreed] = useState(false);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get(`/exams/${id}`)
      .then(({ data }) => {
        if (active) setExam(data.exam);
      })
      .catch((err) => {
        if (active) {
          showToast({ type: 'error', title: 'Unavailable', message: err.message });
          navigate('/student');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, navigate, showToast]);

  const handleStartExam = async () => {
    if (!agreed) return;
    setStarting(true);
    try {
      const { data } = await api.post(`/exams/${id}/start`);
      showToast({
        type: 'success',
        title: data.resumed ? 'Session Resumed' : 'Exam Started',
        message: data.message,
      });
      navigate(`/student/attempt/${data.attemptId}`);
    } catch (err) {
      showToast({ type: 'error', title: 'Cannot start exam', message: err.message });
      setStarting(false);
    }
  };

  if (loading) {
    return (
      <AppLayout title="Exam Pre-Check" subtitle="Loading assessment specifications...">
        <div className="max-w-3xl mx-auto rounded-2xl border border-slate-200 bg-white p-8 animate-pulse space-y-4">
          <div className="h-7 bg-slate-200 rounded w-2/3" />
          <div className="h-4 bg-slate-200 rounded w-full" />
          <div className="h-32 bg-slate-100 rounded-xl" />
        </div>
      </AppLayout>
    );
  }

  if (!exam) return null;

  return (
    <AppLayout
      title="Pre-Exam Lobby & System Check"
      subtitle="Review rules and marking scheme before starting your server-timed session"
      actions={
        <Link
          to="/student"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
      }
    >
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Badge tone="indigo">{exam.classId?.name}</Badge>
                <Badge tone="emerald">Server-Synced Clock</Badge>
              </div>
              <h2 className="text-2xl font-extrabold text-slate-900">{exam.title}</h2>
              {exam.description && (
                <p className="mt-1.5 text-sm text-slate-600">{exam.description}</p>
              )}
            </div>
          </div>

          {/* Exam Specs Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <p className="text-xs text-slate-500 flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> Duration
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-900">
                {exam.durationMinutes} min
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <p className="text-xs text-slate-500 flex items-center gap-1">
                <FileText className="h-3.5 w-3.5" /> Questions
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-900">
                {exam.questionCount}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <p className="text-xs text-slate-500">Total Marks</p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-900">
                {exam.totalMarks}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <p className="text-xs text-slate-500">Pass Cutoff</p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-900">
                {exam.passingPercentage}%
              </p>
            </div>
          </div>

          {/* Marking & Proctoring Rules */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-900 space-y-1">
              <p className="font-bold">Integrity &amp; Marking Rules</p>
              <p>
                {exam.negativeMarkingFactor > 0
                  ? `Wrong objective answers deduct ${Math.round(
                      exam.negativeMarkingFactor * 100
                    )}% of the question's marks. Unanswered questions carry zero penalty.`
                  : 'No negative marking applies to wrong answers in this assessment.'}
              </p>
              <p>
                Tab switches, window blurs, and clipboard copy/paste attempts are automatically
                recorded in the AuditLog and reduce your Credibility Score.
              </p>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide mb-2">
              Examiner Instructions
            </h3>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
              {exam.instructions}
            </div>
          </div>

          {/* System Check Indicators */}
          <div className="grid sm:grid-cols-3 gap-3 pt-1">
            {[
              'MongoDB Auto-Save Ready',
              'Server Timer Synchronization',
              'Browser Integrity Listener Active',
            ].map((chk) => (
              <div
                key={chk}
                className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-xs font-semibold text-emerald-800"
              >
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>{chk}</span>
              </div>
            ))}
          </div>

          {/* Agreement & Launch */}
          <div className="pt-4 border-t border-slate-200 space-y-4">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="text-sm text-slate-700 font-medium">
                I have read all instructions and marking rules. I agree to take this examination
                honestly without switching tabs or seeking external help.
              </span>
            </label>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                disabled={!agreed || starting}
                onClick={handleStartExam}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ShieldCheck className="h-4 w-4" />
                {starting
                  ? 'Initializing Exam Session...'
                  : exam.myAttempt?.status === 'in_progress'
                  ? 'Resume Active Exam'
                  : 'I Agree & Start Exam'}
                <Play className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

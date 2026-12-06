import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, ShieldCheck, ArrowRight, FileCheck2 } from 'lucide-react';
import api from '../../services/api';
import AppLayout from '../../components/layout/AppLayout';
import Badge from '../../components/common/Badge';

export default function SubmissionConfirmationPage() {
  const { attemptId } = useParams();
  const location = useLocation();
  const reason = location.state?.reason;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .get(`/attempts/${attemptId}/result`)
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attemptId]);

  const attempt = data?.attempt;
  const exam = data?.exam;

  return (
    <AppLayout
      title="Submission Confirmation"
      subtitle="Your answers have been recorded in MongoDB"
    >
      <div className="max-w-2xl mx-auto">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm space-y-6">
          <div className="mx-auto h-16 w-16 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="h-9 w-9" />
          </div>

          <div>
            <Badge tone={reason === 'AUTO_SUBMITTED' ? 'amber' : 'emerald'}>
              {reason === 'AUTO_SUBMITTED'
                ? 'Timer Expired · Auto-Submitted'
                : 'Successfully Submitted'}
            </Badge>
            <h2 className="mt-3 text-2xl font-extrabold text-slate-900">
              {exam?.title || 'Examination Submitted'}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              {attempt?.hasPendingSubjective
                ? 'Objective questions were auto-graded immediately. Short-answer responses are queued for manual examiner evaluation.'
                : 'All questions have been automatically evaluated and your official scorecard is ready.'}
            </p>
          </div>

          {!loading && attempt && (
            <div className="grid grid-cols-3 gap-3 text-left bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div>
                <p className="text-xs text-slate-500">Objective / Current</p>
                <p className="font-mono text-lg font-bold text-slate-900 mt-0.5">
                  {attempt.totalScore} / {attempt.maxScore}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Credibility
                </p>
                <p className="font-mono text-lg font-bold text-slate-900 mt-0.5">
                  {attempt.credibilityScore}%
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-indigo-600" /> Status
                </p>
                <p className="text-sm font-bold text-slate-900 mt-1 capitalize">
                  {attempt.status === 'submitted' ? 'Pending Grading' : 'Evaluated'}
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to={`/student/attempt/${attemptId}/result`}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm transition-colors"
            >
              <FileCheck2 className="h-4 w-4" />
              View Scorecard &amp; Review
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/student"
              className="px-5 py-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors"
            >
              Return to Dashboard
            </Link>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

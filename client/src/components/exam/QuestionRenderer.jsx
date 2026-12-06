import Badge from '../common/Badge';

const DIFFICULTY_TONE = {
  Easy: 'emerald',
  Medium: 'amber',
  Hard: 'rose',
};

export default function QuestionRenderer({
  question,
  index,
  total,
  negativeMarkingFactor = 0,
  onChangeAnswer,
}) {
  if (!question) return null;

  const selected = question.answer?.selectedOptions || [];
  const textResponse = question.answer?.textResponse || '';
  const negativePenalty =
    question.type !== 'short_answer' && negativeMarkingFactor > 0
      ? Math.round(question.marks * negativeMarkingFactor * 100) / 100
      : 0;

  const handleOptionToggle = (optId) => {
    if (question.allowMultiple) {
      const next = selected.includes(optId)
        ? selected.filter((id) => id !== optId)
        : [...selected, optId];
      onChangeAnswer({ selectedOptions: next });
    } else {
      onChangeAnswer({ selectedOptions: [optId] });
    }
  };

  return (
    <div
      className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Question Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-3 py-1 rounded-lg">
            Q{index + 1} / {total}
          </span>
          <Badge tone="slate">{question.subject}</Badge>
          <Badge tone={DIFFICULTY_TONE[question.difficulty] || 'slate'}>
            {question.difficulty}
          </Badge>
          {question.type === 'mcq' && question.allowMultiple && (
            <Badge tone="purple">Multiple Choice</Badge>
          )}
          {question.type === 'short_answer' && <Badge tone="blue">Subjective</Badge>}
        </div>

        <div className="flex items-center gap-2 font-mono text-xs font-semibold">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
            +{question.marks} Mark{question.marks !== 1 ? 's' : ''}
          </span>
          {negativePenalty > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200">
              -{negativePenalty} Wrong
            </span>
          )}
        </div>
      </div>

      {/* Topic & Prompt */}
      <div className="mt-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Topic: {question.topic}
        </p>
        <h2 className="mt-2 text-lg sm:text-xl font-semibold text-slate-900 leading-relaxed whitespace-pre-wrap">
          {question.prompt}
        </h2>
      </div>

      {/* Input Area */}
      <div className="mt-6">
        {question.type === 'short_answer' ? (
          <div className="select-text">
            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">
              Your Descriptive Answer
            </label>
            <textarea
              rows={7}
              value={textResponse}
              onChange={(e) => onChangeAnswer({ textResponse: e.target.value })}
              placeholder="Write a clear, structured explanation here..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50/40 p-4 text-sm text-slate-900 leading-relaxed focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none"
            />
            <div className="mt-1.5 flex items-center justify-between text-xs text-slate-400">
              <span>Evaluated manually by your examiner after submission.</span>
              <span className="font-mono">{textResponse.length} chars</span>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {question.allowMultiple && (
              <p className="text-xs font-medium text-indigo-700 mb-1">
                Select all correct options that apply.
              </p>
            )}
            {question.options.map((opt, oIdx) => {
              const isSelected = selected.includes(opt._id);
              const letter = String.fromCharCode(65 + oIdx);
              return (
                <label
                  key={opt._id}
                  className={`flex items-start gap-3.5 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    isSelected
                      ? 'border-indigo-600 bg-indigo-50/70 shadow-xs'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                  }`}
                >
                  <input
                    type={question.allowMultiple ? 'checkbox' : 'radio'}
                    name={`question-${question.questionId}`}
                    checked={isSelected}
                    onChange={() => handleOptionToggle(opt._id)}
                    className="mt-1 h-4 w-4 text-indigo-600 border-slate-300 focus:ring-indigo-500 shrink-0"
                  />
                  <div className="flex items-start gap-2.5 flex-1">
                    {question.type === 'mcq' && (
                      <span
                        className={`font-mono text-xs font-bold h-6 w-6 rounded-md flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {letter}
                      </span>
                    )}
                    <span className="text-sm sm:text-base text-slate-800 leading-relaxed">
                      {opt.text}
                    </span>
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

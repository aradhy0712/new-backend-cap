export function isQuestionAnswered(question, answer) {
  if (!answer) return false;
  if (question.type === 'short_answer') {
    return Boolean(answer.textResponse && answer.textResponse.trim().length > 0);
  }
  return Array.isArray(answer.selectedOptions) && answer.selectedOptions.length > 0;
}

export function getPaletteStatus(question, answer) {
  const answered = isQuestionAnswered(question, answer);
  const marked = Boolean(answer?.isMarkedForReview);
  const visited = Boolean(answer?.isVisited);

  if (answered && marked) return 'answered_marked';
  if (marked) return 'marked';
  if (answered) return 'answered';
  if (visited) return 'visited';
  return 'not_visited';
}

const STATUS_BUTTON_CLASSES = {
  not_visited: 'bg-slate-200 text-slate-700 border-slate-300 hover:bg-slate-300/80',
  visited: 'bg-white text-slate-800 border-2 border-slate-400 hover:bg-slate-100',
  answered: 'bg-red-600 text-white border-red-700 hover:bg-red-700',
  marked: 'bg-purple-600 text-white border-purple-700 hover:bg-purple-700',
  answered_marked: 'bg-blue-600 text-white border-blue-700 hover:bg-blue-700',
};

export default function QuestionPalette({ questions, currentIndex, onSelect }) {
  const counts = {
    answered: 0,
    marked: 0,
    answered_marked: 0,
    not_visited: 0,
    visited: 0,
  };

  questions.forEach((q) => {
    const status = getPaletteStatus(q, q.answer);
    counts[status] += 1;
  });

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col gap-4 shadow-xs">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h3 className="text-sm font-bold text-slate-900">Question Palette</h3>
        <span className="text-xs font-mono font-semibold text-slate-500">
          {counts.answered + counts.answered_marked}/{questions.length} Answered
        </span>
      </div>

      <div className="grid grid-cols-5 gap-2">
        {questions.map((q, idx) => {
          const status = getPaletteStatus(q, q.answer);
          const isCurrent = idx === currentIndex;
          return (
            <button
              key={q.questionId}
              type="button"
              onClick={() => onSelect(idx)}
              className={`h-10 rounded-lg border text-sm font-mono font-bold transition-all ${
                STATUS_BUTTON_CLASSES[status]
              } ${isCurrent ? 'ring-2 ring-offset-2 ring-indigo-600 scale-105' : ''}`}
              title={`Question ${idx + 1}`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      {/* Legend matching exact GATE/Mettl requested colors */}
      <div className="border-t border-slate-100 pt-3 grid grid-cols-2 gap-2.5 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <span className="h-4 w-4 rounded bg-red-600 shrink-0" />
          <span>Answered ({counts.answered})</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-4 w-4 rounded bg-purple-600 shrink-0" />
          <span>Review ({counts.marked})</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-4 w-4 rounded bg-blue-600 shrink-0" />
          <span>Ans &amp; Review ({counts.answered_marked})</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-4 w-4 rounded bg-slate-200 border border-slate-300 shrink-0" />
          <span>Not Visited ({counts.not_visited})</span>
        </div>
        <div className="flex items-center gap-2 col-span-2">
          <span className="h-4 w-4 rounded bg-white border-2 border-slate-400 shrink-0" />
          <span>Visited / Unanswered ({counts.visited})</span>
        </div>
      </div>
    </div>
  );
}

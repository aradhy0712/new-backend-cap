import { AlertTriangle, X } from 'lucide-react';

export default function IntegrityBanner({
  warningMessage,
  credibilityScore,
  violationsCount,
  onDismiss,
}) {
  if (!warningMessage) return null;

  return (
    <div className="bg-amber-50 border-b border-amber-300 px-4 sm:px-6 py-2.5">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-1.5 rounded-lg bg-amber-100 text-amber-700 shrink-0">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <p className="text-xs sm:text-sm font-medium text-amber-900 truncate">
            <span className="font-bold">Integrity Alert:</span> {warningMessage} (Recorded
            in audit log · Violations: {violationsCount} · Credibility: {credibilityScore}%)
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="p-1 rounded text-amber-700 hover:bg-amber-100 shrink-0"
          aria-label="Dismiss warning"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

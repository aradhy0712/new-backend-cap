import { useEffect, useRef } from 'react';

export default function useIntegrityMonitor({ enabled, onViolation }) {
  const lastVisibilityTriggerRef = useRef(0);
  const lastCopyTriggerRef = useRef(0);
  const onViolationRef = useRef(onViolation);

  useEffect(() => {
    onViolationRef.current = onViolation;
  }, [onViolation]);

  useEffect(() => {
    if (!enabled) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        lastVisibilityTriggerRef.current = Date.now();
        onViolationRef.current?.('TAB_SWITCH', {
          reason: 'Browser tab switched or window minimized',
        });
      }
    };

    const handleWindowBlur = () => {
      const now = Date.now();
      // Avoid double-counting when tab switch triggers both blur & visibilitychange simultaneously
      if (now - lastVisibilityTriggerRef.current < 900) {
        return;
      }
      lastVisibilityTriggerRef.current = now;
      onViolationRef.current?.('WINDOW_BLUR', {
        reason: 'Browser window lost focus',
      });
    };

    const handleClipboard = (e) => {
      e.preventDefault();
      const now = Date.now();
      if (now - lastCopyTriggerRef.current < 1000) return;
      lastCopyTriggerRef.current = now;
      onViolationRef.current?.('COPY_ATTEMPT', {
        reason: `Blocked ${e.type} attempt during live exam`,
      });
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('copy', handleClipboard);
    document.addEventListener('cut', handleClipboard);
    document.addEventListener('paste', handleClipboard);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('copy', handleClipboard);
      document.removeEventListener('cut', handleClipboard);
      document.removeEventListener('paste', handleClipboard);
    };
  }, [enabled]);
}

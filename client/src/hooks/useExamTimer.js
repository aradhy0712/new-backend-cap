import { useEffect, useRef, useState } from 'react';

export function formatDurationClock(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

export default function useExamTimer({ expiresAt, serverNow, active, onExpire }) {
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const expiredFiredRef = useRef(false);
  const onExpireRef = useRef(onExpire);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    if (!active || !expiresAt) return;

    expiredFiredRef.current = false;
    const expiresMs = new Date(expiresAt).getTime();
    const serverMs = serverNow ? new Date(serverNow).getTime() : Date.now();
    const offsetMs = serverMs - Date.now();

    const computeRemaining = () => {
      const serverAlignedNow = Date.now() + offsetMs;
      return Math.max(0, Math.floor((expiresMs - serverAlignedNow) / 1000));
    };

    const initial = computeRemaining();
    setRemainingSeconds(initial);

    if (initial <= 0 && !expiredFiredRef.current) {
      expiredFiredRef.current = true;
      onExpireRef.current?.();
      return;
    }

    const interval = setInterval(() => {
      const secs = computeRemaining();
      setRemainingSeconds(secs);
      if (secs <= 0 && !expiredFiredRef.current) {
        expiredFiredRef.current = true;
        clearInterval(interval);
        onExpireRef.current?.();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [expiresAt, serverNow, active]);

  return {
    remainingSeconds,
    formattedTime: remainingSeconds !== null ? formatDurationClock(remainingSeconds) : '--:--',
  };
}

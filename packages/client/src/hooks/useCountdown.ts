import { useEffect, useState } from "react";

export function useCountdown(endsAt: number | null): number {
  const [remainingMs, setRemainingMs] = useState(() => (endsAt ? Math.max(endsAt - Date.now(), 0) : 0));

  useEffect(() => {
    if (!endsAt) {
      setRemainingMs(0);
      return;
    }
    setRemainingMs(Math.max(endsAt - Date.now(), 0));
    const interval = setInterval(() => {
      setRemainingMs(Math.max(endsAt - Date.now(), 0));
    }, 100);
    return () => clearInterval(interval);
  }, [endsAt]);

  return remainingMs;
}

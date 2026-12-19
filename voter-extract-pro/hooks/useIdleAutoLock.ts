"use client";

import { useEffect, useRef } from "react";

interface UseIdleAutoLockOptions {
  enabled: boolean;
  timeoutMs?: number; // ডিফল্ট ১০ মিনিট
  onLock: () => void;
}

export function useIdleAutoLock({
  enabled,
  timeoutMs = 10 * 60 * 1000,
  onLock,
}: UseIdleAutoLockOptions) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const resetTimer = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        onLock();
      }, timeoutMs);
    };

    const events: (keyof WindowEventMap)[] = [
      "mousemove",
      "mousedown",
      "keydown",
      "touchstart",
      "scroll",
    ];

    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [enabled, timeoutMs, onLock]);
}
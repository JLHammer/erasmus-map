import { useEffect, useState } from "react";

import { msToNextMinute } from "../lib/sky/clock";

/**
 * The real time, for the clock (ui/SkyCalendar.tsx): re-renders on the turn of every
 * minute, so the clock changes when a wall clock would. The timer is set again from the
 * time each time it fires, so it never drifts, and it catches up after the screen sleeps.
 */
export function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(() => {
        setNow(new Date());
        schedule();
      }, msToNextMinute(Date.now()));
    };
    schedule();
    return () => clearTimeout(timer);
  }, []);
  return now;
}

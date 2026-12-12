'use client';

import { useEffect, useState } from 'react';
import { getCountdown } from '@/lib/season';

export default function Countdown() {
  const [now, setNow] = useState<number>();

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      if (timer && !getCountdown(time)) clearInterval(timer);
    };
    timer = setInterval(tick, 1000);
    tick();
    return () => clearInterval(timer);
  }, []);

  const remaining = now === undefined ? undefined : getCountdown(now);

  return (
    <p
      className='min-h-[1.5em] text-sm tracking-wide text-gray-400 tabular-nums sm:text-base'
      role='timer'
    >
      {remaining === null
        ? 'The countdown is over'
        : remaining &&
          `${remaining.days}d ${remaining.hours}h ${remaining.minutes}m ${remaining.seconds}s`}
    </p>
  );
}

import React, { useEffect, useState } from 'react';
import { Clock, Hourglass } from 'lucide-react';
import { getBookingCountdown } from '../utils/bookingReminder';

const TONE_CLASSES = {
  rose: 'border-rose-300 bg-rose-50 text-rose-950',
  amber: 'border-amber-300 bg-amber-50 text-amber-950',
  emerald: 'border-emerald-300 bg-emerald-50 text-emerald-950'
};

export default function LiveCountdownBadge({ booking, compact = false, className = '' }) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const info = getBookingCountdown(booking, nowMs);
  const shouldTick = Boolean(info && info.kind !== 'waiting_payment');

  useEffect(() => {
    if (!shouldTick) return undefined;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [shouldTick]);

  if (!info) return null;

  const toneClass = TONE_CLASSES[info.tone] || TONE_CLASSES.amber;
  const Icon = info.kind === 'waiting_payment' ? Clock : Hourglass;

  return (
    <div
      className={`inline-flex flex-wrap items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold ${toneClass} ${className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{info.label}:</span>
      {info.formatted && (
        <span className="font-mono text-xs font-extrabold tracking-tight">
          {info.isOverdue ? 'DUE NOW' : info.formatted}
        </span>
      )}
      {!compact && info.targetMs && !info.isOverdue && (
        <span className="text-[10px] font-medium opacity-80">
          (Live)
        </span>
      )}
    </div>
  );
}

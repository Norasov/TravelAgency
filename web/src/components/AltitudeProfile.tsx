import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { cn } from '@/lib/cn';

/** Точки профиля в координатах эталона (viewBox 0 0 900 90). */
const POINTS = [
  { key: 'dushanbe', x: 30, y: 78, meters: 800 },
  { key: 'khorog', x: 310, y: 56, meters: 2200 },
  { key: 'murghab', x: 600, y: 32, meters: 3650 },
  { key: 'akBaital', x: 870, y: 12, meters: 4655 },
] as const;

const DURATION = 1200;
const LINE = `M ${POINTS.map((p) => `${p.x} ${p.y}`).join(' L ')}`;

// Доля длины линии до каждой точки: точка загорается, когда линия до неё доходит.
const SEGMENTS = POINTS.slice(1).map((p, i) => Math.hypot(p.x - POINTS[i].x, p.y - POINTS[i].y));
const TOTAL = SEGMENTS.reduce((a, b) => a + b, 0);
const REACH = POINTS.map((_, i) => SEGMENTS.slice(0, i).reduce((a, b) => a + b, 0) / TOTAL);

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function useDrawProgress(delayMs: number) {
  const [progress, setProgress] = useState(() => (prefersReducedMotion() ? 1 : 0));
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let frame = 0;
    let start = 0;
    const timer = window.setTimeout(() => {
      const tick = (now: number) => {
        start ||= now;
        const linear = Math.min(1, (now - start) / DURATION);
        setProgress(1 - (1 - linear) ** 3); // ease-out
        if (linear < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, delayMs);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [delayMs]);
  return progress;
}

/** Профиль высот Памирского тракта (11.3, 11.6). */
export function AltitudeProfile({ className, style }: { className?: string; style?: React.CSSProperties }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const progress = useDrawProgress(400);

  return (
    <section aria-labelledby="altitude-title" className={cn('w-full max-w-5xl rounded-pill border border-white/20 bg-white/10 p-6', className)} style={style}>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id="altitude-title" className="font-label text-label-md uppercase tracking-wider text-ice-blue">
          {t('profile.title')}
        </h2>
        <span className="font-mono text-mono-sm text-on-lapis/80 tabular-nums">{t('profile.route')}</span>
      </div>
      <p className="sr-only">{t('profile.summary')}</p>
      <div className="relative" aria-hidden>
        <svg viewBox="0 0 900 90" className="h-20 w-full max-w-full overflow-visible">
          <path d={`${LINE} L 870 86 L 30 86 Z`} fill="#9FD8FF" fillOpacity={0.16 * progress} />
          <path
            d={LINE}
            fill="none"
            stroke="#9FD8FF"
            strokeWidth={3.5}
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="1 1"
            strokeDashoffset={1 - progress}
          />
          {POINTS.map((p, i) => {
            const lit = progress >= REACH[i] - 0.001;
            const last = i === POINTS.length - 1;
            return (
              <circle
                key={p.key}
                cx={p.x}
                cy={p.y}
                r={last ? 7 : 6}
                fill={last ? '#FFFFFF' : '#9FD8FF'}
                stroke={last ? '#9FD8FF' : '#102C54'}
                strokeWidth={last ? 3 : 2.5}
                style={{ opacity: lit ? 1 : 0, transition: 'opacity 240ms cubic-bezier(0.2,0,0,1)' }}
              />
            );
          })}
        </svg>
        <div className="mt-2 grid grid-cols-4 gap-4">
          {POINTS.map((p, i) => {
            const share = REACH[i] === 0 ? 1 : Math.min(1, progress / REACH[i]);
            return (
              <div key={p.key} className={cn('flex min-w-0 flex-col', i === POINTS.length - 1 && 'text-right')}>
                <span className="font-title text-title-md text-on-lapis">{t(`profile.${p.key}`)}</span>
                <span className="font-headline text-headline-sm text-ice-blue tabular-nums">
                  {t('profile.meters', { value: formatNumber(Math.round((p.meters * share) / 5) * 5, language) })}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

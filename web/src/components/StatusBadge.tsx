import { Check, CheckCheck, Clock, Flag, Hourglass, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';

export type BookingStatus = 'New' | 'Confirmed' | 'Paid' | 'Completed' | 'Cancelled' | 'Expired';

/**
 * Статус брони словом, иконкой и видом метки (ТЗ 6.2): без жёлтого и красного,
 * поэтому статусы различаются заливкой, обводкой и пунктиром.
 */
const LOOK: Record<BookingStatus, { className: string; Icon: typeof Check }> = {
  New: { className: 'border border-ice-blue text-ice-blue', Icon: Clock },
  Confirmed: { className: 'bg-sky-light text-on-sky-light', Icon: Check },
  Paid: { className: 'bg-success text-on-success', Icon: CheckCheck },
  Completed: { className: 'bg-glacier-slate text-on-glacier-slate', Icon: Flag },
  Cancelled: { className: 'border border-white/40 text-on-lapis', Icon: X },
  Expired: { className: 'border border-dashed border-dark-outline text-dark-on-surface-variant', Icon: Hourglass },
};

export function StatusBadge({ status, className }: { status: BookingStatus; className?: string }) {
  const { t } = useTranslation();
  const { className: look, Icon } = LOOK[status];
  return (
    <span className={cn('inline-flex min-h-7 items-center gap-1.5 rounded-full px-3 py-0.5 font-label text-label-md', look, className)}>
      <Icon className="size-4 shrink-0" strokeWidth={2} aria-hidden />
      {t(`status.${status}`)}
    </span>
  );
}

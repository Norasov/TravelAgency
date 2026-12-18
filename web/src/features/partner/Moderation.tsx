import { Check, Hourglass, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ModerationStatus } from '@/api/partner';
import { cn } from '@/lib/cn';

/** Статус проверки словом и видом метки, как статус брони: без жёлтого и красного (ТЗ 6.2). */
const LOOK: Record<ModerationStatus, { className: string; Icon: typeof Check }> = {
  Pending: { className: 'border border-dashed border-ice-blue text-ice-blue', Icon: Hourglass },
  Approved: { className: 'bg-success text-on-success', Icon: Check },
  Rejected: { className: 'border border-white/40 text-on-lapis', Icon: X },
};

export function ModerationBadge({ status, className }: { status: ModerationStatus; className?: string }) {
  const { t } = useTranslation();
  const { className: look, Icon } = LOOK[status];
  return (
    <span className={cn('inline-flex min-h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-0.5 font-label text-label-md', look, className)}>
      <Icon className="size-4 shrink-0" strokeWidth={2} aria-hidden />
      {t(`partner.moderation.${status}`)}
    </span>
  );
}

/**
 * Полоса над формой тура или дома партнёра: что значит статус проверки и, при отказе, причина администратора
 * (ФФ-4.2). Исправленный объект сервер сам отправляет на проверку снова.
 */
export function ModerationNote({ status, comment, kind }: { status?: ModerationStatus; comment?: string | null; kind: 'tour' | 'stay' }) {
  const { t } = useTranslation();
  if (!status) return <p className="font-body text-body-md text-dark-on-surface-variant">{t(`partner.note.${kind}.New`)}</p>;
  return (
    <div className={cn('flex flex-col gap-2 rounded-pill border p-5', status === 'Rejected' ? 'border-white/40 bg-dark-surface-container' : 'border-dark-outline-variant bg-dark-surface-container-low')} role={status === 'Rejected' ? 'alert' : undefined}>
      <span className="flex flex-wrap items-center gap-3">
        <ModerationBadge status={status} />
        <span className="font-body text-body-md">{t(`partner.note.${kind}.${status}`)}</span>
      </span>
      {status === 'Rejected' && comment ? (
        <p className="font-body text-body-lg">
          <span className="font-label text-label-lg">{t('partner.reason')}</span> {comment}
        </p>
      ) : null}
    </div>
  );
}

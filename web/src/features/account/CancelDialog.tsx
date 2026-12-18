import { useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '@/api/client';
import { MY_BOOKINGS_KEY, previewBookingCancel, type CancelResult } from '@/api/bookings';
import { queryClient } from '@/api/queryClient';
import { useMoney } from '@/components/Money';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { FieldError, fieldShellClass } from '@/components/ui/Field';
import { cn } from '@/lib/cn';

/**
 * Отмена (ФФ-2.6): диалог заранее показывает штраф и возврат цифрами и просит причину.
 * Цифры до подтверждения приходят из backend. При самой отмене сервер пересчитывает их заново.
 */
interface Props {
  id: string;
  stay?: boolean;
  number: string;
  isNew: boolean;
  cancel: (reason: string) => Promise<CancelResult>;
  /** Что перечитать после отмены: сама бронь. */
  queryKey: readonly unknown[];
  onDone: (r: CancelResult) => void;
}

export function CancelDialog({ id, stay = false, number, isNew, cancel, queryKey, onDone }: Props) {
  const { t } = useTranslation();
  const money = useMoney();
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState('');
  const [agree, setAgree] = useState(false);
  const [touched, setTouched] = useState(false);
  const [open, setOpen] = useState(false);
  const preview = useQuery({
    queryKey: ['cancel-preview', stay ? 'stay' : 'tour', id],
    queryFn: () => previewBookingCancel(id, stay),
    enabled: open,
    retry: false,
  });
  const estimate = preview.isFetching ? null : preview.data;
  const send = useMutation({
    mutationFn: () => cancel(reason.trim()),
    onSuccess: async (result) => {
      ref.current?.close();
      onDone(result);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({ queryKey: MY_BOOKINGS_KEY }),
      ]);
    },
  });
  const reasonError = touched && !reason.trim() ? t('myBookings.reasonRequired') : undefined;

  return (
    <>
      <Button variant="secondary" icon={<X strokeWidth={2} />} onClick={() => { setOpen(true); ref.current?.showModal(); }}>
        {t('myBookings.cancel')}
      </Button>
      <dialog
        ref={ref}
        aria-labelledby="cancel-title"
        onClose={() => setOpen(false)}
        className="m-auto w-[min(600px,calc(100vw-48px))] rounded-pill border border-dark-outline-variant bg-dark-surface-container-high p-0 text-dark-on-surface backdrop:bg-black/60"
      >
        <form
          method="dialog"
          className="flex flex-col gap-4 p-6"
          onSubmit={(e) => {
            e.preventDefault();
            setTouched(true);
            if (reason.trim() && agree && estimate) send.mutate();
          }}
        >
          <h2 id="cancel-title" className="font-headline text-headline-sm uppercase">
            {t('myBookings.cancelTitle', { number })}
          </h2>
          {estimate ? (
            <dl
              className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-field bg-dark-surface-container p-4 font-body text-body-md"
              data-testid="cancel-estimate"
            >
              <dt className="text-dark-on-surface-variant">{t('myBookings.daysLeft')}</dt>
              <dd className="text-right tabular-nums">{estimate.daysBeforeStart}</dd>
              <dt className="text-dark-on-surface-variant">{t('myBookings.penalty')}</dt>
              <dd className="text-right tabular-nums">
                {estimate.penaltyPercent} % · {money.short(estimate.penaltyAmount ?? 0)}
              </dd>
              <dt className="text-dark-on-surface-variant">{t('myBookings.paid')}</dt>
              <dd className="text-right tabular-nums">{money.short(estimate.paidAmount ?? 0)}</dd>
              <dt className="font-label text-label-lg">{t('myBookings.refund')}</dt>
              <dd className="text-right font-label text-label-lg tabular-nums">{money.short(estimate.refundAmount ?? 0)}</dd>
            </dl>
          ) : !preview.isError ? (
            <div className="h-28 animate-pulse rounded-field bg-dark-surface-container" aria-busy />
          ) : null}
          {preview.isError ? (
            <div role="alert" className="flex items-center gap-3 font-body text-body-md">
              <span>{preview.error instanceof ApiError && preview.error.status < 500 ? preview.error.message : t('errors.generic')}</span>
              <Button variant="secondary" onClick={() => void preview.refetch()}>{t('errors.retry')}</Button>
            </div>
          ) : null}
          <p className="font-body text-body-sm text-dark-on-surface-variant">
            {isNew ? t('myBookings.newNoPenalty') : t('myBookings.estimateHint')}
          </p>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-dark-on-surface-variant">{t('myBookings.reason')}</span>
            <textarea
              value={reason}
              maxLength={1000}
              rows={3}
              required
              aria-invalid={reasonError ? true : undefined}
              aria-describedby={reasonError ? 'reason-error' : undefined}
              onChange={(e) => setReason(e.target.value)}
              onBlur={() => setTouched(true)}
              className={cn(
                fieldShellClass(Boolean(reasonError), 'h-auto py-3'),
                'w-full resize-y font-body text-body-md text-on-lapis outline-none',
              )}
            />
            <FieldError id="reason-error" message={reasonError} />
          </label>
          <Checkbox label={t('myBookings.cancelAgree')} checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          {send.isError ? (
            <p role="alert" className="font-body text-body-md">
              {send.error instanceof ApiError && send.error.status < 500 && !send.error.isNetwork
                ? send.error.message
                : t('errors.generic')}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-end gap-3 [&>*]:grow">
            <Button variant="secondary" onClick={() => ref.current?.close()}>
              {t('myBookings.keep')}
            </Button>
            <Button type="submit" disabled={send.isPending || !agree || !estimate}>
              {estimate && (estimate.refundAmount ?? 0) > 0
                ? t('myBookings.cancelRefund', { amount: money.short(estimate.refundAmount ?? 0) })
                : t('myBookings.cancelConfirm')}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}

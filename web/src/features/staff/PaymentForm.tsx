import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Banknote } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Envelope } from '@/api/client';
import { queryClient } from '@/api/queryClient';
import { PAYMENT_METHODS, refreshStaff, type PaymentInput } from '@/api/staff';
import { useMoney } from '@/components/Money';
import { toast } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { Panel, SaveError, TextArea, useReportDirty } from './ui';

/** «2026-12-18T09:30» для поля даты и времени — по местному времени. */
const localNow = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

/**
 * Внесение оплаты (ФФ-3.5, ФТ-7.1): сумма по умолчанию — остаток, способ, дата.
 * Кнопка блокируется до ответа: двойное нажатие не создаёт две оплаты (ТЗ 6.4).
 */
export function PaymentForm({ debt, prepayment, isNew, queryKey, pay }: { debt: number; prepayment: number; isNew: boolean; queryKey: readonly unknown[]; pay: (body: PaymentInput) => Promise<Envelope<unknown>> }) {
  const { t } = useTranslation();
  const money = useMoney();
  const [amount, setAmount] = useState(String(debt));
  const [method, setMethod] = useState<PaymentInput['method']>('Cash');
  const [paidAt, setPaidAt] = useState(localNow);
  const [comment, setComment] = useState('');
  const value = Number(amount.replace(',', '.').replace(/\s/g, ''));
  const invalid = !(value > 0) || value > debt;
  useReportDirty('payment', amount !== String(debt) || comment !== '');
  const send = useMutation({
    mutationFn: () => pay({ amount: value, method, paidAt: new Date(paidAt).toISOString(), comment: comment.trim() || null }),
    onSuccess: async (r) => {
      toast(r.message);
      setComment('');
      await Promise.all([queryClient.invalidateQueries({ queryKey }), refreshStaff()]);
    },
  });

  return (
    <Panel title={t('staff.pay.title')}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!invalid) send.mutate();
        }}
      >
        <div className="grid grid-cols-2 gap-3 [&>:first-child]:col-span-2">
          <Field
            label={t('staff.pay.amount')}
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            error={amount && invalid ? t('staff.pay.amountError', { max: money.short(debt) }) : undefined}
            icon={<Banknote />}
          />
          <Select label={t('staff.pay.method')} value={method} onChange={(e) => setMethod(e.target.value as PaymentInput['method'])}>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {t(`myBookings.method.${m}`)}
              </option>
            ))}
          </Select>
          <Field label={t('staff.pay.date')} type="datetime-local" value={paidAt} max={localNow()} onChange={(e) => setPaidAt(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setAmount(String(debt))}>
            {t('staff.pay.all', { amount: money.short(debt) })}
          </Button>
          {isNew && prepayment > 0 && prepayment < debt ? (
            <Button variant="secondary" onClick={() => setAmount(String(prepayment))}>
              {t('staff.pay.prepayment', { amount: money.short(prepayment) })}
            </Button>
          ) : null}
        </div>
        <TextArea id="pay-comment" label={t('staff.pay.comment')} rows={2} value={comment} onChange={setComment} />
        <SaveError error={send.error} />
        <Button type="submit" className="self-end" disabled={invalid || send.isPending} aria-busy={send.isPending || undefined}>
          {t('staff.pay.submit', { amount: value > 0 ? money.short(value) : '' })}
        </Button>
      </form>
    </Panel>
  );
}

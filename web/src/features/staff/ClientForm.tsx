import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { createClient, refreshStaff, updateClient, useCurrencies, type Client, type ClientInput } from '@/api/staff';
import { toast } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { toDateOnly } from '@/lib/format';
import { SaveError, TextArea, useReportDirty } from './ui';

const empty: ClientInput = { lastName: '', firstName: '', middleName: '', birthDate: '', phone: '', email: '', passportNumber: '', passportExpiry: null, notes: '', preferredLanguage: 'ru', displayCurrency: null };

const fromClient = (c: Client): ClientInput => ({
  lastName: c.lastName ?? '',
  firstName: c.firstName ?? '',
  middleName: c.middleName ?? '',
  birthDate: c.birthDate ?? '',
  phone: c.phone ?? '',
  email: c.email ?? '',
  passportNumber: c.passportNumber ?? '',
  passportExpiry: c.passportExpiry ?? null,
  notes: c.notes ?? '',
  preferredLanguage: c.preferredLanguage ?? 'ru',
  displayCurrency: c.displayCurrency ?? null,
});

/** Пустые строки уходят как null: сервер не путает «не указано» с пустым значением. */
const toBody = (v: ClientInput): ClientInput => ({
  ...v,
  lastName: v.lastName.trim(),
  firstName: v.firstName.trim(),
  middleName: v.middleName?.trim() || null,
  phone: v.phone.trim(),
  email: v.email?.trim() || null,
  passportNumber: v.passportNumber?.trim().toUpperCase() || null,
  passportExpiry: v.passportExpiry || null,
  notes: v.notes?.trim() || null,
  displayCurrency: v.displayCurrency || null,
});

/**
 * Клиент (ФТ-2.1, ФТ-2.3): создание в офисе и правка карточки. Обязательные поля — как в backend:
 * фамилия, имя, дата рождения, телефон. Ошибки сервера показываются под формой, введённое не стирается.
 */
export function ClientForm({ client, onSaved, onCancel }: { client?: Client; onSaved: (c: Client) => void; onCancel?: () => void }) {
  const { t } = useTranslation();
  const currencies = useCurrencies();
  const [initial] = useState(() => (client ? fromClient(client) : empty));
  const [v, setV] = useState<ClientInput>(initial);
  const [touched, setTouched] = useState(false);
  useReportDirty('client', JSON.stringify(v) !== JSON.stringify(initial));
  const set = (patch: Partial<ClientInput>) => setV((prev) => ({ ...prev, ...patch }));
  const required = (value: string | null | undefined) => (touched && !value?.trim() ? t('staff.required') : undefined);
  const save = useMutation({
    mutationFn: async () => {
      const r = client ? await updateClient(client.id!, toBody(v)) : await createClient(toBody(v));
      return r;
    },
    onSuccess: async (r) => {
      toast(r.message);
      await refreshStaff();
      onSaved(r.data!);
    },
  });

  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (v.lastName.trim() && v.firstName.trim() && v.birthDate && v.phone.trim()) save.mutate();
      }}
    >
      <div className="grid grid-cols-3 gap-3">
        <Field label={t('staff.client.lastName')} autoComplete="family-name" value={v.lastName} onChange={(e) => set({ lastName: e.target.value })} error={required(v.lastName)} />
        <Field label={t('staff.client.firstName')} autoComplete="given-name" value={v.firstName} onChange={(e) => set({ firstName: e.target.value })} error={required(v.firstName)} />
        <Field label={t('staff.client.middleName')} autoComplete="additional-name" value={v.middleName ?? ''} onChange={(e) => set({ middleName: e.target.value })} />
        <Field label={t('staff.client.birthDate')} type="date" max={toDateOnly(new Date())} value={v.birthDate} onChange={(e) => set({ birthDate: e.target.value })} error={required(v.birthDate)} />
        <Field label={t('staff.client.phone')} type="tel" autoComplete="tel" placeholder="+992 90 123 4567" value={v.phone} onChange={(e) => set({ phone: e.target.value })} error={required(v.phone)} />
        <Field label={t('staff.client.email')} type="email" autoComplete="email" value={v.email ?? ''} onChange={(e) => set({ email: e.target.value })} />
        <Field label={t('booking.passport')} value={v.passportNumber ?? ''} onChange={(e) => set({ passportNumber: e.target.value })} />
        <Field label={t('staff.client.passportExpiry')} type="date" value={v.passportExpiry ?? ''} onChange={(e) => set({ passportExpiry: e.target.value || null })} />
        <Select label={t('staff.client.language')} value={v.preferredLanguage ?? 'ru'} onChange={(e) => set({ preferredLanguage: e.target.value })}>
          <option value="ru">Русский</option>
          <option value="tg">Тоҷикӣ</option>
          <option value="en">English</option>
        </Select>
        <Select label={t('staff.client.currency')} value={v.displayCurrency ?? ''} onChange={(e) => set({ displayCurrency: e.target.value || null })}>
          <option value="">{t('staff.client.noCurrency')}</option>
          {(currencies.data ?? []).map((c) => (
            <option key={c.code} value={c.code ?? ''}>
              {c.code} · {c.name}
            </option>
          ))}
        </Select>
      </div>
      <TextArea id="client-notes" label={t('staff.client.notes')} value={v.notes ?? ''} onChange={(notes) => set({ notes })} />
      <SaveError error={save.error} />
      <div className="flex flex-wrap justify-end gap-3">
        {onCancel ? (
          <Button variant="secondary" onClick={onCancel}>
            {t('myBookings.cancelEdit')}
          </Button>
        ) : null}
        <Button type="submit" disabled={save.isPending} aria-busy={save.isPending || undefined}>
          {client ? t('staff.save') : t('staff.client.create')}
        </Button>
      </div>
    </form>
  );
}

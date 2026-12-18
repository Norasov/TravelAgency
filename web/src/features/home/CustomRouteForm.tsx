import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';
import { isValidPhoneNumber, type Country } from 'react-phone-number-input';
import { z } from 'zod';
import { Field, fieldShellClass, inputClass } from '@/components/ui/Field';
import { PhoneField } from '@/components/ui/PhoneField';
import { Button } from '@/components/ui/Button';
import { ApiError, postData } from '@/api/client';
import { usePrefs } from '@/lib/prefs';
import { cn } from '@/lib/cn';

const schema = z.object({
  name: z.string().trim().min(1, 'customRoute.nameRequired').max(100),
  phone: z
    .string({ error: 'customRoute.phoneRequired' })
    .min(1, 'customRoute.phoneRequired')
    .refine((v) => isValidPhoneNumber(v), 'customRoute.phoneInvalid'),
  dateFrom: z.string(),
  dateTo: z.string(),
  wishes: z.string().max(2000, 'customRoute.wishesLong'),
}).refine((v) => (!v.dateFrom && !v.dateTo) || (Boolean(v.dateFrom) && Boolean(v.dateTo) && v.dateTo >= v.dateFrom), {
  message: 'customRoute.datesInvalid', path: ['dateTo'],
});

type FormValues = z.infer<typeof schema>;

/**
 * Форма «Свой маршрут по Памиру» (ФФ-1.7). Заявка уходит в POST /tour-requests без входа (Б-11).
 * Необязательные даты и пожелания передаются вместе с контактом; при ошибке введённое остаётся.
 */
export function CustomRouteForm({ className }: { className?: string }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const [country, setCountry] = useState<Country>('TJ');
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema), mode: 'onTouched', defaultValues: { name: '', phone: '', dateFrom: '', dateTo: '', wishes: '' } });

  const send = useMutation({
    mutationFn: (values: FormValues) => postData('/tour-requests', {
      name: values.name, phone: values.phone, language,
      dateFrom: values.dateFrom || null, dateTo: values.dateTo || null, wishes: values.wishes || null,
    }),
  });

  if (send.isSuccess) {
    return (
      <div className={cn('flex items-start gap-3 rounded-pill border border-white/20 bg-white/10 p-6 backdrop-blur-xs', className)} role="status">
        <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-ice-blue" aria-hidden />
        <p className="font-body text-body-lg">{t('customRoute.sent')}</p>
      </div>
    );
  }

  const sendError = send.error instanceof ApiError && send.error.status === 400 ? send.error.message : send.isError ? t('errors.generic') : undefined;

  return (
    <form
      noValidate
      onSubmit={handleSubmit((v) => send.mutate(v))}
      className={cn('grid grid-cols-2 gap-4 rounded-pill border border-white/20 bg-white/10 p-6 backdrop-blur-xs', className)}
    >
      <Field
        label={t('customRoute.name')}
        icon={<User strokeWidth={1.75} />}
        autoComplete="name"
        error={errors.name?.message ? t(errors.name.message) : undefined}
        {...register('name')}
      />
      <Controller
        control={control}
        name="phone"
        render={({ field }) => (
          <PhoneField
            label={t('customRoute.phone')}
            name={field.name}
            value={field.value}
            onChange={(v) => field.onChange(v ?? '')}
            onBlur={field.onBlur}
            country={country}
            onCountryChange={setCountry}
            placeholder={t('customRoute.phonePlaceholder')}
            error={errors.phone?.message ? t(errors.phone.message) : undefined}
          />
        )}
      />
      <Field type="date" label={t('customRoute.dateFrom')} min={new Date().toISOString().slice(0, 10)} error={errors.dateFrom?.message ? t(errors.dateFrom.message) : undefined} {...register('dateFrom')} />
      <Field type="date" label={t('customRoute.dateTo')} min={new Date().toISOString().slice(0, 10)} error={errors.dateTo?.message ? t(errors.dateTo.message) : undefined} {...register('dateTo')} />
      <label className="col-span-2 flex flex-col gap-1 font-label text-label-sm text-sky-light">
        {t('customRoute.wishes')}
        <textarea rows={3} maxLength={2000} className={fieldShellClass(Boolean(errors.wishes), `h-auto py-3 ${inputClass}`)} {...register('wishes')} />
      </label>
      <div className="col-span-2 pt-1">
        <Button type="submit" size="lg" className="w-full" disabled={send.isPending}>
          {send.isPending ? t('customRoute.sending') : t('customRoute.submit')}
        </Button>
        {sendError ? (
          <p className="mt-3 font-body text-body-sm text-sky-light" role="alert">
            {sendError}
          </p>
        ) : null}
      </div>
    </form>
  );
}

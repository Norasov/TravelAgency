import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';
import { isValidPhoneNumber, type Country } from 'react-phone-number-input';
import { z } from 'zod';
import { Field } from '@/components/ui/Field';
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
});

type FormValues = z.infer<typeof schema>;

/**
 * Форма «Свой маршрут по Памиру» (ФФ-1.7). Заявка уходит в POST /tour-requests без входа (Б-11).
 * Пока Б-11 не сделан в backend, форма показывает «Не получилось» с кнопкой повтора, а введённое остаётся.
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
  } = useForm<FormValues>({ resolver: zodResolver(schema), mode: 'onTouched', defaultValues: { name: '', phone: '' } });

  const send = useMutation({
    mutationFn: (values: FormValues) => postData('/tour-requests', { ...values, language }),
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

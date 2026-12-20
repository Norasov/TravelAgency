import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as Popover from '@radix-ui/react-popover';
import { DateRange, type Range } from '@/components/DateRange';
import { formatShortDay, toDateOnly } from '@/lib/format';
import { CheckCircle2, User, Compass, Users, CalendarDays, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';
import { isValidPhoneNumber, type Country } from 'react-phone-number-input';
import { z } from 'zod';

import { PhoneField } from '@/components/ui/PhoneField';
import { Button } from '@/components/ui/Button';
import { ApiError, postData } from '@/api/client';
import { usePrefs } from '@/lib/prefs';

const schema = z.object({
  name: z.string().trim().min(1, 'customRoute.nameRequired').max(100),
  phone: z
    .string({ error: 'customRoute.phoneRequired' })
    .min(1, 'customRoute.phoneRequired')
    .refine((v) => isValidPhoneNumber(v), 'customRoute.phoneInvalid'),
  destination: z.string().trim().max(140),
  guests: z.number().int().min(1).max(20),
  wishes: z.string().trim().max(1800, 'customRoute.wishesLong'),
});
type FormValues = z.infer<typeof schema>;

export function CustomRouteForm() {
  const [range, setRange] = useState<Range>({});
  const [open, setOpen] = useState(false);
  const [dateError, setDateError] = useState(false);
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const [country, setCountry] = useState<Country>('TJ');
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { name: '', phone: '', destination: '', guests: 4, wishes: '' },
  });

  const send = useMutation({
    mutationFn: (values: FormValues) =>
      postData('/tour-requests', {
        name: values.name,
        phone: values.phone,
        language,
        dateFrom: range.from ? toDateOnly(range.from) : null,
        dateTo: range.to ? toDateOnly(range.to) : null,
        wishes: [
          values.destination && t('customRoute.destination') + ' — ' + values.destination,
          t('customRoute.guests') + ' — ' + values.guests,
          values.wishes,
        ]
          .filter(Boolean)
          .join('\n'),
      }),
  });

  if (send.isSuccess) {
    return (
      <div className="flex items-center gap-3" role="status">
        <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-ice-blue" aria-hidden />
        <p className="font-body text-body-lg">{t('customRoute.sent')}</p>
      </div>
    );
  }

  const sendError =
    send.error instanceof ApiError && send.error.status === 400
      ? send.error.message
      : send.isError
        ? t('errors.generic')
        : undefined;

  return (
    <form
      className="trip-form"
      onSubmit={handleSubmit((v) => {
        if (range.from && !range.to) {
          setDateError(true);
          setOpen(true);
          return;
        }
        send.mutate(v);
      })}
    >
      <label>
        {t('customRoute.name')}
        <span>
          <User />
          <input required autoComplete="name" maxLength={100} placeholder={t('customRoute.person')} {...register('name')} />
        </span>
        {errors.name && <small role="alert">{t('customRoute.nameRequired')}</small>}
      </label>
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
            error={errors.phone?.message ? t(errors.phone.message) : undefined}
          />
        )}
      />
      <label>
        {t('customRoute.destination')}
        <span>
          <Compass />
          <input maxLength={140} placeholder={t('customRoute.example')} {...register('destination')} />
        </span>
      </label>
      <div className="trip-extra">
        <div>
          <span id="trip-date">{t('customRoute.dates')}</span>
          <Popover.Root open={open} onOpenChange={setOpen}>
            <Popover.Trigger type="button" aria-labelledby="trip-date trip-range">
              <CalendarDays />
              <span id="trip-range">
                {range.from
                  ? formatShortDay(range.from, language) + ' – ' + (range.to ? formatShortDay(range.to, language) : '…')
                  : t('customRoute.choose')}
              </span>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                sideOffset={8}
                collisionPadding={12}
                className="z-50 rounded-pill border border-dark-outline-variant bg-dark-surface-container-high p-5 text-on-lapis shadow-xl"
              >
                <DateRange
                  value={range}
                  onChange={(next) => {
                    setRange(next);
                    setDateError(false);
                  }}
                  onDone={() => setOpen(false)}
                />
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </div>
        <label>
          {t('customRoute.guests')}
          <span>
            <Users />
            <input type="number" min={1} max={20} required {...register('guests', { valueAsNumber: true })} />
          </span>
        </label>
      </div>
      {dateError && (
        <p role="alert" className="col-span-2">
          {t('customRoute.datesInvalid')}
        </p>
      )}
      <details>
        <summary>
          <Plus aria-hidden />
          {t('customRoute.more')}
        </summary>
        <textarea rows={3} aria-label={t('customRoute.wishes')} maxLength={1800} {...register('wishes')} />
      </details>
      <Button type="submit" disabled={send.isPending}>
        {send.isPending ? t('customRoute.sending') : t('customRoute.submit')}
      </Button>
      {sendError && (
        <p role="alert" className="col-span-2">
          {sendError}
        </p>
      )}
    </form>
  );
}

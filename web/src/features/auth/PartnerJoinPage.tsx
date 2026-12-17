import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { BedDouble, Building2, Clock3, Compass, Landmark, Mail, MapPin, Send, User } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router';
import { isValidPhoneNumber, type Country } from 'react-phone-number-input';
import { z } from 'zod';
import { PARTNER_TYPES, authRequest, homeFor, useMe, type PartnerType } from '@/api/auth';
import { useDestinations } from '@/api/tours';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { PhoneField } from '@/components/ui/PhoneField';
import { Select } from '@/components/ui/Select';
import { cn } from '@/lib/cn';
import { useToken } from '@/lib/token';
import { AuthShell, Benefits, PasswordField, ServerErrors, emailSchema, passwordSchema, useErrorText } from './parts';

const TYPE_ICONS: Record<PartnerType, typeof Compass> = { Guide: Compass, TourOperator: Building2, GuesthouseOwner: BedDouble };

const schema = z.object({
  type: z.enum(PARTNER_TYPES),
  companyName: z.string().trim().min(1, 'auth.err.companyName').max(200),
  fullName: z.string().trim().min(1, 'auth.err.fullName').max(200),
  phone: z
    .string()
    .min(1, 'auth.err.phone')
    .refine((v) => isValidPhoneNumber(v), 'auth.err.phoneInvalid'),
  destinationId: z.string(),
  payoutDetails: z.string().trim().max(500),
  email: emailSchema,
  password: passwordSchema,
});
type Values = z.infer<typeof schema>;

/** Регистрация партнёра Э-1.10 (ФТ-11.1, ФФ-1.6): гид, турфирма или хозяин гостевого дома. После неё — «Заявка на проверке». */
export function PartnerJoinPage() {
  const { t } = useTranslation();
  const err = useErrorText();
  const signedIn = useToken((s) => Boolean(s.token));
  const me = useMe();
  const destinations = useDestinations();
  const [country, setCountry] = useState<Country>('TJ');

  useEffect(() => {
    document.title = `${t('auth.partner.title')} — TravelAgency`;
  }, [t]);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { type: 'Guide', companyName: '', fullName: '', phone: '', destinationId: '', payoutDetails: '', email: '', password: '' },
  });
  const [password, type] = useWatch({ control, name: ['password', 'type'] });

  const send = useMutation({
    mutationFn: (v: Values) =>
      authRequest('/auth/register-partner', {
        ...v,
        email: v.email.trim(),
        destinationId: v.destinationId || null,
        payoutDetails: v.payoutDetails || null,
      }),
  });

  // Направления сгруппированы по странам: основной регион партнёра обычно в Таджикистане.
  const groups = useMemo(() => {
    const map = new Map<string, { id: string; name: string }[]>();
    for (const d of destinations.data ?? []) {
      const key = d.countryName ?? '';
      map.set(key, [...(map.get(key) ?? []), { id: d.id!, name: d.name ?? '' }]);
    }
    return [...map.entries()];
  }, [destinations.data]);

  if (send.isSuccess) return <PendingScreen />;
  if (signedIn && !send.isPending && me.data) return <Navigate to={homeFor(me.data)} replace />;

  return (
    <AuthShell
      wide
      title={t('auth.partner.title')}
      lead={t('auth.partner.lead')}
      aside={<Benefits items={[t('auth.partner.benefitCatalog'), t('auth.partner.benefitBookings'), t('auth.partner.benefitPayouts')]} />}
    >
      <form noValidate onSubmit={handleSubmit((v) => send.mutate(v))} className="grid grid-cols-2 gap-4">
        <fieldset className="col-span-2">
          <legend className="mb-2 font-label text-label-md text-sky-light">{t('auth.partner.who')}</legend>
          <div className="grid grid-cols-3 gap-3">
            {PARTNER_TYPES.map((value) => {
              const Icon = TYPE_ICONS[value];
              const active = type === value;
              return (
                <label
                  key={value}
                  className={cn(
                    'flex min-h-[88px] cursor-pointer flex-col gap-2 rounded-field border p-4 transition-colors duration-state-change',
                    'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-sky-accent',
                    active ? 'border-sky-accent bg-sky-accent/15' : 'border-white/25 bg-white/5 hover:bg-white/10',
                  )}
                >
                  <input type="radio" value={value} className="sr-only" {...register('type')} />
                  <Icon className={cn('size-6', active ? 'text-sky-accent' : 'text-ice-blue')} strokeWidth={1.75} aria-hidden />
                  <span className="font-label text-label-lg">{t(`auth.partnerType.${value}`)}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
        <Field
          label={type === 'Guide' ? t('auth.partner.nameGuide') : t('auth.partner.company')}
          icon={<Landmark strokeWidth={1.75} />}
          autoComplete="organization"
          error={err(errors.companyName?.message)}
          {...register('companyName')}
        />
        <Field label={t('auth.partner.contact')} icon={<User strokeWidth={1.75} />} autoComplete="name" error={err(errors.fullName?.message)} {...register('fullName')} />
        <Controller
          control={control}
          name="phone"
          render={({ field }) => (
            <PhoneField
              label={t('auth.phone')}
              name={field.name}
              value={field.value}
              onChange={(v) => field.onChange(v ?? '')}
              onBlur={field.onBlur}
              country={country}
              onCountryChange={setCountry}
              placeholder="93 000 00 00"
              error={err(errors.phone?.message)}
            />
          )}
        />
        <Select label={t('auth.partner.region')} icon={<MapPin strokeWidth={1.75} />} {...register('destinationId')}>
          <option value="">{t('auth.partner.regionAny')}</option>
          {groups.map(([countryName, items]) => (
            <optgroup key={countryName} label={countryName}>
              {items.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </optgroup>
          ))}
        </Select>
        <Field
          className="col-span-2"
          label={t('auth.partner.payoutOptional')}
          icon={<Landmark strokeWidth={1.75} />}
          error={err(errors.payoutDetails?.message)}
          {...register('payoutDetails')}
        />
        <Field
          label={t('auth.email')}
          icon={<Mail strokeWidth={1.75} />}
          type="email"
          autoComplete="email"
          inputMode="email"
          error={err(errors.email?.message)}
          {...register('email')}
        />
        <PasswordField label={t('auth.newPassword')} autoComplete="new-password" hints={password} error={err(errors.password?.message)} {...register('password')} />
        <div className="col-span-2 flex flex-col gap-4">
          <ServerErrors error={send.error} />
          <Button type="submit" size="lg" icon={<Send strokeWidth={2} />} disabled={send.isPending} aria-busy={send.isPending || undefined}>
            {send.isPending ? t('auth.register.sending') : t('auth.partner.submit')}
          </Button>
        </div>
      </form>
    </AuthShell>
  );
}

/** «Заявка на проверке» (ФФ-1.6): что будет дальше и что можно сделать уже сейчас. */
function PendingScreen() {
  const { t } = useTranslation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);
  const steps = [t('auth.pending.step1'), t('auth.pending.step2'), t('auth.pending.step3')];
  return (
    <section className="bg-lapis py-14 text-on-lapis xl:py-20">
      <div className="mx-auto flex w-full max-w-7xl flex-col items-start gap-6 px-6 xl:px-12" role="status">
        <Clock3 className="size-10 text-sky-accent" strokeWidth={1.75} aria-hidden />
        <h1 className="font-headline text-headline-lg uppercase">{t('auth.pending.title')}</h1>
        <p className="max-w-prose font-body text-body-lg text-sky-light">{t('auth.pending.lead')}</p>
        <ol className="flex flex-col gap-3">
          {steps.map((text, i) => (
            <li key={text} className="flex items-start gap-4 font-body text-body-md">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/10 font-label text-label-md text-sky-accent">{i + 1}</span>
              <span className="pt-1">{text}</span>
            </li>
          ))}
        </ol>
        <ButtonLink to="/partner" size="lg">
          {t('auth.pending.toCabinet')}
        </ButtonLink>
      </div>
    </section>
  );
}

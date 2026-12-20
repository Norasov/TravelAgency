import { useEffect, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { CalendarDays, Mail, User, UserPlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { isValidPhoneNumber, type Country } from 'react-phone-number-input';
import { z } from 'zod';
import { authRequest, homeFor, safeReturnTo, useMe } from '@/api/auth';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { PhoneField } from '@/components/ui/PhoneField';
import { toDateOnly } from '@/lib/format';
import { useToken } from '@/lib/token';
import { AuthShell, PasswordField, ServerErrors, emailSchema, passwordSchema, useErrorText } from './parts';

const today = () => toDateOnly(new Date());

const schema = z.object({
  lastName: z.string().trim().min(1, 'auth.err.lastName').max(100),
  firstName: z.string().trim().min(1, 'auth.err.firstName').max(100),
  middleName: z.string().trim().max(100),
  birthDate: z
    .string()
    .min(1, 'auth.err.birthDate')
    .refine((v) => v < today() && v > '1900-01-01', 'auth.err.birthDateInvalid'),
  phone: z
    .string()
    .min(1, 'auth.err.phone')
    .refine((v) => isValidPhoneNumber(v), 'auth.err.phoneInvalid'),
  email: emailSchema,
  password: passwordSchema,
});
type Values = z.infer<typeof schema>;

/** Регистрация клиента Э-1.9 (ФТ-1.1, ФФ-1.6): после неё сразу вход и возврат к выбранной брони. */
export function RegisterPage() {
  const { t } = useTranslation();
  const err = useErrorText();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const returnTo = safeReturnTo(params.get('returnTo'));
  const signedIn = useToken((s) => Boolean(s.token));
  const me = useMe();
  const [security, setSecurity] = useState(false);
  const [country, setCountry] = useState<Country>('TJ');

  useEffect(() => {
    document.title = `${t('auth.register.title')} — TravelAgency`;
  }, [t]);

  const {
    register,
    control,
    handleSubmit,
    trigger,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { lastName: '', firstName: '', middleName: '', birthDate: '', phone: '', email: '', password: '' },
  });
  const next = async () => {
    if (await trigger(['firstName', 'lastName', 'middleName', 'birthDate', 'phone', 'email'], { shouldFocus: true }))
      setSecurity(true);
  };
  const password = useWatch({ control, name: 'password' });

  const send = useMutation({
    mutationFn: (v: Values) => authRequest('/auth/register', { ...v, email: v.email.trim(), middleName: v.middleName || null }),
    onSuccess: (result) => void navigate(returnTo ?? homeFor(result.user), { replace: true }),
  });

  if (signedIn && !send.isPending && !send.isSuccess && me.data) {
    return <Navigate to={returnTo ?? homeFor(me.data)} replace />;
  }

  return (
    <AuthShell wide title={t('auth.register.title')} lead={t('auth.register.lead')}>
      <form
        noValidate
        onSubmit={
          security
            ? handleSubmit((v) => send.mutate(v))
            : (event) => {
                event.preventDefault();
                void next();
              }
        }
        className="grid grid-cols-2 gap-4"
      >
        <span className="col-span-2 text-sky-accent" aria-live="polite">
          {t('lake.step')} {security ? 2 : 1} / 2
        </span>
        <div hidden={security} className={security ? 'hidden' : 'col-span-2 grid grid-cols-2 gap-4 lake-switch'}>
          <Field
            label={t('auth.lastName')}
            icon={<User strokeWidth={1.75} />}
            autoComplete="family-name"
            error={err(errors.lastName?.message)}
            {...register('lastName')}
          />
          <Field
            label={t('auth.firstName')}
            icon={<User strokeWidth={1.75} />}
            autoComplete="given-name"
            error={err(errors.firstName?.message)}
            {...register('firstName')}
          />
          <Field
            label={t('auth.middleNameOptional')}
            icon={<User strokeWidth={1.75} />}
            autoComplete="additional-name"
            error={err(errors.middleName?.message)}
            {...register('middleName')}
          />
          <Field
            label={t('auth.birthDate')}
            icon={<CalendarDays strokeWidth={1.75} />}
            type="date"
            max={today()}
            autoComplete="bday"
            style={{ colorScheme: 'dark' }}
            error={err(errors.birthDate?.message)}
            {...register('birthDate')}
          />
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
                error={err(errors.phone?.message)}
              />
            )}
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
          <Button className="col-span-2" type="submit" disabled={security}>
            {t('lake.next')}
          </Button>
        </div>
        {security && (
          <>
            <PasswordField
              className="col-span-2"
              label={t('auth.newPassword')}
              autoComplete="new-password"
              hints={password}
              error={err(errors.password?.message)}
              {...register('password')}
            />
            <div className="col-span-2 flex flex-col gap-4">
              <ServerErrors error={send.error} />
              <p className="font-body text-body-sm text-sky-light">
                {t('auth.register.terms')}{' '}
                <Link to="/terms" className="underline underline-offset-4 hover:text-sky-accent">
                  {t('auth.register.termsLink')}
                </Link>
              </p>
              <Button
                type="submit"
                size="lg"
                icon={<UserPlus strokeWidth={2} />}
                disabled={send.isPending}
                aria-busy={send.isPending || undefined}
              >
                {send.isPending ? t('auth.register.sending') : t('auth.register.submit')}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setSecurity(false)}>
                {t('lake.back')}
              </Button>
            </div>
          </>
        )}
        <div className="col-span-2">
          <p className="font-body text-body-md text-sky-light">
            {t('auth.register.haveAccount')}{' '}
            <Link
              to={returnTo ? `/login?returnTo=${encodeURIComponent(returnTo)}` : '/login'}
              className="font-label text-on-lapis underline underline-offset-4 hover:text-sky-accent"
            >
              {t('auth.register.toLogin')}
            </Link>
          </p>
        </div>
      </form>
    </AuthShell>
  );
}

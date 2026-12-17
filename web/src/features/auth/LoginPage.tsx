import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { LogIn, Mail } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import { authRequest, homeFor, safeReturnTo, useMe } from '@/api/auth';
import { ApiError } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { useToken } from '@/lib/token';
import { AuthShell, Benefits, FormNotice, PasswordField, emailSchema, useErrorText } from './parts';

const schema = z.object({ email: emailSchema, password: z.string().min(1, 'auth.err.passwordRequired') });
type Values = z.infer<typeof schema>;

/** Текст сервера о блокировке после 5 попыток (ФТ-1.3). Отдельного кода у ответа нет — сравниваем начало. */
const LOCKED_PREFIX = 'Слишком много';

/** Вход Э-1.8 (ФФ-1.6): email и пароль, после входа — туда, откуда пришёл, или в свой кабинет. */
export function LoginPage() {
  const { t } = useTranslation();
  const err = useErrorText();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const returnTo = safeReturnTo(params.get('returnTo'));
  const signedIn = useToken((s) => Boolean(s.token));
  const me = useMe();

  useEffect(() => {
    document.title = `${t('auth.login.title')} — TravelAgency`;
  }, [t]);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), mode: 'onTouched', defaultValues: { email: params.get('email') ?? '', password: '' } });

  const login = useMutation({
    mutationFn: (v: Values) => authRequest('/auth/login', { email: v.email.trim(), password: v.password }),
    onSuccess: (result) => void navigate(returnTo ?? homeFor(result.user), { replace: true }),
  });

  // Уже вошёл (например, открыл /login из закладки) — сразу дальше.
  if (signedIn && !login.isPending && !login.isSuccess && me.data) {
    return <Navigate to={returnTo ?? homeFor(me.data)} replace />;
  }

  const e = login.error;
  const forgotHref = `/forgot-password?email=${encodeURIComponent(getValues('email') ?? '')}`;
  let notice = null;
  if (e instanceof ApiError && e.status === 401 && e.message.startsWith(LOCKED_PREFIX)) {
    notice = (
      <FormNotice>
        {t('auth.login.locked')}{' '}
        <Link to={forgotHref} className="font-label underline underline-offset-4 hover:text-sky-accent">
          {t('auth.login.restore')}
        </Link>
      </FormNotice>
    );
  } else if (e instanceof ApiError && e.status === 401) {
    notice = <FormNotice>{t('auth.login.invalid')}</FormNotice>;
  } else if (e instanceof ApiError && e.status === 403) {
    notice = <FormNotice>{t('auth.login.blocked')}</FormNotice>;
  } else if (e) {
    notice = <FormNotice>{t(e instanceof ApiError && e.isNetwork ? 'errors.network' : 'errors.generic')}</FormNotice>;
  }

  return (
    <AuthShell
      title={t('auth.login.title')}
      lead={returnTo?.startsWith('/book/') ? t('auth.login.leadBooking') : t('auth.login.lead')}
      aside={<Benefits items={[t('auth.benefit.bookings'), t('auth.benefit.pay'), t('auth.benefit.tourists')]} />}
    >
      <form noValidate onSubmit={handleSubmit((v) => login.mutate(v))} className="flex flex-col gap-4">
        <Field
          label={t('auth.email')}
          icon={<Mail strokeWidth={1.75} />}
          type="email"
          autoComplete="email"
          inputMode="email"
          error={err(errors.email?.message)}
          {...register('email')}
        />
        <PasswordField label={t('auth.password')} autoComplete="current-password" error={err(errors.password?.message)} {...register('password')} />
        <div className="flex justify-end">
          <Link to={forgotHref} className="flex min-h-[44px] items-center font-label text-label-md text-sky-light underline-offset-4 hover:text-sky-accent hover:underline">
            {t('auth.login.forgot')}
          </Link>
        </div>
        {notice}
        <Button type="submit" size="lg" icon={<LogIn strokeWidth={2} />} disabled={login.isPending} aria-busy={login.isPending || undefined}>
          {login.isPending ? t('auth.login.sending') : t('auth.login.submit')}
        </Button>
        <p className="font-body text-body-md text-sky-light">
          {t('auth.login.noAccount')}{' '}
          <Link
            to={returnTo ? `/register?returnTo=${encodeURIComponent(returnTo)}` : '/register'}
            className="font-label text-on-lapis underline underline-offset-4 hover:text-sky-accent"
          >
            {t('auth.login.toRegister')}
          </Link>
        </p>
        <p className="font-body text-body-sm text-sky-light">
          {t('auth.login.partner')}{' '}
          <Link to="/partners/join" className="underline underline-offset-4 hover:text-sky-accent">
            {t('auth.login.toPartner')}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

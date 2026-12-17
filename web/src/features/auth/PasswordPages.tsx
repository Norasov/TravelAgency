import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { KeyRound, Mail, Send } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { z } from 'zod';
import { ApiError, postData } from '@/api/client';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { AuthShell, FormNotice, PasswordField, ServerErrors, emailSchema, passwordSchema, useErrorText } from './parts';

const forgotSchema = z.object({ email: emailSchema });

/** «Забыли пароль» Э-1.11 (ФТ-1.6): ответ всегда одинаковый — по нему нельзя узнать, есть ли такой email. */
export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const err = useErrorText();
  const [params] = useSearchParams();

  useEffect(() => {
    document.title = `${t('auth.forgot.title')} — TravelAgency`;
  }, [t]);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<z.infer<typeof forgotSchema>>({ resolver: zodResolver(forgotSchema), mode: 'onTouched', defaultValues: { email: params.get('email') ?? '' } });

  const send = useMutation({ mutationFn: (email: string) => postData('/auth/forgot-password', { email: email.trim() }) });

  return (
    <AuthShell title={t('auth.forgot.title')} lead={t('auth.forgot.lead')}>
      {send.isSuccess ? (
        <div className="flex flex-col gap-5">
          <FormNotice tone="success">
            <p className="font-label text-label-lg">{t('auth.forgot.sentTitle')}</p>
            <p className="mt-1 text-sky-light">{t('auth.forgot.sent', { email: getValues('email').trim() })}</p>
          </FormNotice>
          <p className="font-body text-body-md text-sky-light">{t('auth.forgot.noLetter')}</p>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => send.reset()}>
              {t('auth.forgot.again')}
            </Button>
            <ButtonLink to="/login">{t('auth.toLogin')}</ButtonLink>
          </div>
        </div>
      ) : (
        <form noValidate onSubmit={handleSubmit((v) => send.mutate(v.email))} className="flex flex-col gap-4">
          <Field
            label={t('auth.email')}
            icon={<Mail strokeWidth={1.75} />}
            type="email"
            autoComplete="email"
            inputMode="email"
            error={err(errors.email?.message)}
            {...register('email')}
          />
          <ServerErrors error={send.error} />
          <Button type="submit" size="lg" icon={<Send strokeWidth={2} />} disabled={send.isPending} aria-busy={send.isPending || undefined}>
            {t('auth.forgot.submit')}
          </Button>
          <Link to="/login" className="flex min-h-[44px] items-center font-label text-label-md text-sky-light underline-offset-4 hover:text-sky-accent hover:underline">
            {t('auth.forgot.remembered')}
          </Link>
        </form>
      )}
    </AuthShell>
  );
}

/** Текст сервера про неверный или просроченный токен (ФТ-1.7). */
const INVALID_TOKEN = 'Неверный или просроченный';

const resetSchema = z
  .object({ password: passwordSchema, repeat: z.string() })
  .refine((v) => v.password === v.repeat, { path: ['repeat'], message: 'auth.err.repeat' });

/** Новый пароль по ссылке из письма Э-1.11 (ФТ-1.7). Email и токен — из адреса ссылки. */
export function ResetPasswordPage() {
  const { t } = useTranslation();
  const err = useErrorText();
  const [params] = useSearchParams();
  const email = params.get('email') ?? '';
  const token = params.get('token') ?? '';

  useEffect(() => {
    document.title = `${t('auth.reset.title')} — TravelAgency`;
  }, [t]);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema), mode: 'onTouched', defaultValues: { password: '', repeat: '' } });
  const password = useWatch({ control, name: 'password' });

  const send = useMutation({
    mutationFn: (newPassword: string) => postData('/auth/reset-password', { email, token, newPassword }),
  });

  const loginHref = `/login?email=${encodeURIComponent(email)}`;
  const forgotHref = `/forgot-password?email=${encodeURIComponent(email)}`;
  // Ссылка обрезана или токен устарел — попросить новую. Отдельного кода у ответа нет: сравниваем текст сервера.
  const badLink = !email || !token || (send.error instanceof ApiError && send.error.status === 400 && send.error.message.startsWith(INVALID_TOKEN));

  return (
    <AuthShell title={t('auth.reset.title')} lead={email ? t('auth.reset.lead', { email }) : undefined}>
      {send.isSuccess ? (
        <div className="flex flex-col gap-5">
          <FormNotice tone="success">{t('auth.reset.done')}</FormNotice>
          <ButtonLink to={loginHref} size="lg">
            {t('auth.toLogin')}
          </ButtonLink>
        </div>
      ) : badLink ? (
        <div className="flex flex-col gap-5">
          <FormNotice>{t('auth.reset.badLink')}</FormNotice>
          <ButtonLink to={forgotHref} size="lg">
            {t('auth.reset.newLink')}
          </ButtonLink>
        </div>
      ) : (
        <form noValidate onSubmit={handleSubmit((v) => send.mutate(v.password))} className="flex flex-col gap-4">
          {/* Скрытое поле с email — менеджер паролей сохранит новый пароль к нужному аккаунту. */}
          <input type="email" name="email" value={email} autoComplete="username" readOnly hidden />
          <PasswordField label={t('auth.newPassword')} autoComplete="new-password" hints={password} error={err(errors.password?.message)} {...register('password')} />
          <PasswordField label={t('auth.repeatPassword')} autoComplete="new-password" error={err(errors.repeat?.message)} {...register('repeat')} />
          <ServerErrors error={send.error} />
          <Button type="submit" size="lg" icon={<KeyRound strokeWidth={2} />} disabled={send.isPending} aria-busy={send.isPending || undefined}>
            {t('auth.reset.submit')}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Check, Circle, Eye, EyeOff, Info, KeyRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { ApiError } from '@/api/client';
import { FieldError, fieldShellClass, inputClass } from '@/components/ui/Field';
import { cn } from '@/lib/cn';

export const container = 'mx-auto w-full max-w-7xl px-6 xl:px-12';

/** Правила пароля из IdentityOptions backend (ФТ-1.3): не короче 8 символов и хотя бы одна цифра. */
export const PASSWORD_RULES = [
  { key: 'auth.rule.length', test: (v: string) => v.length >= 8 },
  { key: 'auth.rule.digit', test: (v: string) => /\d/.test(v) },
] as const;

export const passwordSchema = z
  .string()
  .min(1, 'auth.err.passwordRequired')
  .refine((v) => PASSWORD_RULES.every((r) => r.test(v)), 'auth.err.passwordWeak');

export const emailSchema = z.string().trim().min(1, 'auth.err.emailRequired').email('auth.err.emailInvalid');

/**
 * Первый экран входа и регистрации: слева — зачем это нужно, справа — форма на стеклянной панели.
 * Полоса lapis, как первый экран главной.
 */
export function AuthShell({ title, lead, aside, children, wide }: { title: string; lead?: string; aside?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <section className="bg-lapis py-14 text-on-lapis xl:py-20">
      <div className={cn(container, 'grid grid-cols-12 items-start gap-8 xl:gap-12')}>
        <div className={cn('flex min-w-0 flex-col gap-5', wide ? 'col-span-5 xl:col-span-4' : 'col-span-5 xl:col-span-6')}>
          <h1 className="font-headline text-headline-lg uppercase [overflow-wrap:anywhere] [hyphens:auto]">{title}</h1>
          {lead ? <p className="max-w-prose font-body text-body-lg text-sky-light">{lead}</p> : null}
          {aside}
        </div>
        <div className={cn('min-w-0', wide ? 'col-span-7 xl:col-span-8' : 'col-span-7 xl:col-span-6')}>
          <div className="rounded-pill border border-white/20 bg-white/10 p-6 backdrop-blur-xs xl:p-8">{children}</div>
        </div>
      </div>
    </section>
  );
}

/** Список «что даёт аккаунт» слева от формы. */
export function Benefits({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((text) => (
        <li key={text} className="flex items-start gap-3 font-body text-body-md text-ice-blue">
          <Check className="mt-0.5 size-5 shrink-0 text-sky-accent" strokeWidth={2} aria-hidden />
          <span className="text-on-lapis">{text}</span>
        </li>
      ))}
    </ul>
  );
}

interface PasswordFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  error?: string;
  /** Подсказка по правилам прямо во время ввода (ФФ-1.6). */
  hints?: string;
}

/** Пароль с кнопкой «Показать» и, при регистрации и сбросе, живыми подсказками «8 символов ✓, цифра ✓». */
export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(function PasswordField(
  { label, error, hints, className, id, ...rest },
  ref,
) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(false);
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  const hintsId = `${inputId}-hints`;
  const describedBy = [hints !== undefined ? hintsId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <div className={fieldShellClass(Boolean(error), 'pr-1.5')}>
        <KeyRound className="size-5 shrink-0 text-ice-blue" strokeWidth={1.75} aria-hidden />
        <label htmlFor={inputId} className="flex min-w-0 flex-1 flex-col justify-center">
          <span className="mb-1 font-label text-label-sm leading-none text-sky-light">{label}</span>
          <input
            ref={ref}
            id={inputId}
            type={shown ? 'text' : 'password'}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={inputClass}
            {...rest}
          />
        </label>
        <button
          type="button"
          onClick={() => setShown((v) => !v)}
          aria-pressed={shown}
          aria-controls={inputId}
          className="flex size-11 shrink-0 items-center justify-center rounded-field text-ice-blue hover:bg-white/10"
        >
          {shown ? <EyeOff className="size-5" strokeWidth={1.75} aria-hidden /> : <Eye className="size-5" strokeWidth={1.75} aria-hidden />}
          <span className="sr-only">{shown ? t('auth.hidePassword') : t('auth.showPassword')}</span>
        </button>
      </div>
      {hints !== undefined ? (
        <ul id={hintsId} className="mt-2 flex flex-wrap gap-x-5 gap-y-1" aria-live="polite">
          {PASSWORD_RULES.map((rule) => {
            const ok = rule.test(hints);
            return (
              <li key={rule.key} className={cn('flex items-center gap-1.5 font-body text-body-sm', ok ? 'text-on-lapis' : 'text-sky-light')}>
                {ok ? <Check className="size-4 text-sky-accent" strokeWidth={2.5} aria-hidden /> : <Circle className="size-3.5 text-ice-blue" strokeWidth={2} aria-hidden />}
                {t(rule.key)}
                <span className="sr-only">{ok ? t('auth.rule.ok') : t('auth.rule.notYet')}</span>
              </li>
            );
          })}
        </ul>
      ) : null}
      <FieldError id={errorId} message={error} />
    </div>
  );
});

/** Сообщение над кнопкой: что не получилось и что делать. */
export function FormNotice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'success' }) {
  return (
    <div
      role={tone === 'success' ? 'status' : 'alert'}
      className={cn(
        'flex items-start gap-3 rounded-field border p-4 font-body text-body-md',
        tone === 'success' ? 'border-sky-accent/60 bg-sky-accent/10' : 'border-ice-blue/60 border-dashed bg-white/5',
      )}
    >
      {tone === 'success' ? (
        <Check className="mt-0.5 size-5 shrink-0 text-sky-accent" strokeWidth={2} aria-hidden />
      ) : (
        <Info className="mt-0.5 size-5 shrink-0 text-ice-blue" strokeWidth={2} aria-hidden />
      )}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Ошибки сервера: общий текст и список от Identity (занятый email, слабый пароль). */
export function ServerErrors({ error }: { error: unknown }) {
  const { t } = useTranslation();
  if (!error) return null;
  if (!(error instanceof ApiError) || error.isNetwork || error.status >= 500) {
    return <FormNotice>{t(error instanceof ApiError && error.isNetwork ? 'errors.network' : 'errors.generic')}</FormNotice>;
  }
  return (
    <FormNotice>
      <p>{error.errors.length ? t('auth.err.checkFields') : error.message}</p>
      {error.errors.length ? (
        <ul className="mt-1 list-disc pl-5">
          {error.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      ) : null}
    </FormNotice>
  );
}

/** Перевод ключа ошибки zod в текст. */
export function useErrorText() {
  const { t } = useTranslation();
  return (message?: string) => (message ? t(message) : undefined);
}
